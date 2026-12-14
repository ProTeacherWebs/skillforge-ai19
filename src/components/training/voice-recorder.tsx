"use client";

import * as React from "react";
import { Mic, MicOff, Square } from "lucide-react";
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
  const [supported, setSupported] = React.useState(true);
  const [recording, setRecording] = React.useState(false);
  const [interimText, setInterimText] = React.useState("");
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const recognitionRef = React.useRef<BrowserSpeechRecognition | null>(null);
  const onCommitRef = React.useRef(onTranscriptCommit);
  onCommitRef.current = onTranscriptCommit;

  React.useEffect(() => {
    const w = window as WindowWithSpeech;
    const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    setSupported(Boolean(ctor));
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  React.useEffect(() => {
    if (!recording) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const stopRecording = React.useCallback(() => {
    recognitionRef.current?.stop();
    setRecording(false);
    setInterimText("");
  }, []);

  const startRecording = React.useCallback(() => {
    setErrorMsg(null);
    const w = window as WindowWithSpeech;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!Ctor) {
      setSupported(false);
      setErrorMsg(
        "Браузер не поддерживает Web Speech API. Используйте Chrome/Edge или введите текст вручную (серверный Whisper подключится на Шаге 6)."
      );
      return;
    }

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
          setErrorMsg(`Ошибка распознавания речи: ${event.error}`);
        }
        setRecording(false);
        setInterimText("");
      };

      recognition.onend = () => {
        setRecording(false);
        setInterimText("");
      };

      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
    } catch {
      setErrorMsg("Не удалось запустить микрофон. Проверьте разрешения браузера.");
      setRecording(false);
    }
  }, []);

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={recording ? stopRecording : startRecording}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
            recording
              ? "border-danger bg-danger-soft text-danger"
              : "border-border-default bg-surface text-ink-primary hover:bg-subtle"
          )}
        >
          {recording ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Остановить запись</span>
              <span className="font-mono">{mm}:{ss}</span>
            </>
          ) : supported ? (
            <>
              <Mic className="h-3.5 w-3.5 text-accent" />
              <span>Голосовой ответ (ru-RU)</span>
            </>
          ) : (
            <>
              <MicOff className="h-3.5 w-3.5 text-ink-tertiary" />
              <span>Голос недоступен</span>
            </>
          )}
        </button>

        {recording ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-danger">
            <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
            <span>Идёт распознавание речи…</span>
          </span>
        ) : null}
      </div>

      {interimText ? (
        <div className="rounded-lg border border-dashed border-accent/40 bg-accent-soft px-3 py-2 text-xs text-ink-primary">
          <span className="font-semibold text-accent">Распознаётся: </span>
          {interimText}
        </div>
      ) : null}

      {errorMsg ? (
        <p className="text-xs text-danger">{errorMsg}</p>
      ) : null}
    </div>
  );
}
