"use client";

import * as React from "react";
import { AudioLines, Loader2, Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface VoiceRecorderProps {
  onTranscriptCommit: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

export function VoiceRecorder({
  onTranscriptCommit,
  disabled = false,
  className,
}: VoiceRecorderProps) {
  const [speechSupported, setSpeechSupported] = React.useState(false);
  const [recordingMode, setRecordingMode] = React.useState<
    null | "webspeech" | "whisper"
  >(null);
  const [transcribing, setTranscribing] = React.useState(false);
  const [interimText, setInterimText] = React.useState("");
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const recognitionRef = React.useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const streamRef = React.useRef<MediaStream | null>(null);
  const onCommitRef = React.useRef(onTranscriptCommit);
  onCommitRef.current = onTranscriptCommit;

  React.useEffect(() => {
    const w = window as WindowWithSpeech;
    const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    setSpeechSupported(Boolean(ctor));
    return () => {
      recognitionRef.current?.abort();
      mediaRecorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  React.useEffect(() => {
    if (!recordingMode) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recordingMode]);

  const stopAll = React.useCallback(() => {
    if (recordingMode === "webspeech") {
      recognitionRef.current?.stop();
      setRecordingMode(null);
      setInterimText("");
    } else if (recordingMode === "whisper") {
      mediaRecorderRef.current?.stop();
    }
  }, [recordingMode]);

  const startWebSpeech = React.useCallback(() => {
    setErrorMsg(null);
    const w = window as WindowWithSpeech;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const recognition = new Ctor();
      recognition.lang = "ru-RU";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? "";
          if (res.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          onCommitRef.current(finalChunk.trim());
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed") {
          setErrorMsg("Доступ к микрофону запрещён в настройках браузера.");
        } else if (event.error !== "aborted") {
          setErrorMsg(`Ошибка Web Speech API: ${event.error}`);
        }
        setRecordingMode(null);
        setInterimText("");
      };

      recognition.onend = () => {
        setRecordingMode(null);
        setInterimText("");
      };

      recognitionRef.current = recognition;
      recognition.start();
      setRecordingMode("webspeech");
    } catch {
      setErrorMsg("Не удалось запустить Web Speech API.");
      setRecordingMode(null);
    }
  }, []);

  const startWhisperRecording = React.useCallback(async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Браузер не поддерживает запись с микрофона.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        setRecordingMode(null);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        chunksRef.current = [];
        if (blob.size === 0) return;

        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "answer.webm");
          form.append("language", "ru");
          const res = await fetch("/api/speech/transcribe", {
            method: "POST",
            body: form,
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) {
            setErrorMsg(data.error ?? "Не удалось распознать аудио на сервере.");
            return;
          }
          if (data.text) {
            onCommitRef.current(data.text);
          } else {
            setErrorMsg("Речь не обнаружена в записи.");
          }
        } catch {
          setErrorMsg("Ошибка сети при отправке аудио на транскрибацию.");
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingMode("whisper");
    } catch {
      setErrorMsg("Не удалось получить доступ к микрофону.");
      setRecordingMode(null);
    }
  }, []);

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {recordingMode ? (
          <button
            type="button"
            disabled={disabled}
            onClick={stopAll}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-danger bg-danger-soft px-3 text-xs font-medium text-danger cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Остановить запись</span>
            <span className="font-mono">
              {mm}:{ss}
            </span>
          </button>
        ) : (
          <>
            {speechSupported ? (
              <button
                type="button"
                disabled={disabled || transcribing}
                onClick={startWebSpeech}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mic className="h-3.5 w-3.5 text-accent" />
                <span>Диктовка (ru-RU)</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={disabled || transcribing}
              onClick={() => void startWhisperRecording()}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
            >
              {transcribing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
              ) : (
                <AudioLines className="h-3.5 w-3.5 text-interview" />
              )}
              <span>
                {transcribing
                  ? "Распознавание Whisper…"
                  : "Запись аудио (Whisper STT)"}
              </span>
            </button>
          </>
        )}

        {recordingMode ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-danger">
            <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
            <span>
              {recordingMode === "webspeech"
                ? "Распознавание речи в реальном времени…"
                : "Запись аудио для серверной транскрибации…"}
            </span>
          </span>
        ) : null}
      </div>

      {interimText ? (
        <div className="rounded-lg border border-dashed border-accent/40 bg-accent-soft px-3 py-2 text-xs text-ink-primary">
          <span className="font-semibold text-accent">Распознаётся: </span>
          {interimText}
        </div>
      ) : null}

      {errorMsg ? <p className="text-xs text-danger">{errorMsg}</p> : null}
    </div>
  );
}
