import { NextResponse } from "next/server";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { transcribeAudioBuffer } from "@/lib/speech/transcribe";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const language = (formData.get("language") as string | null) ?? "ru";

    if (!audioFile || !(audioFile instanceof Blob)) {
      return NextResponse.json(
        { error: "Не передан аудиофайл в поле audio" },
        { status: 400 }
      );
    }

    if (audioFile.size === 0) {
      return NextResponse.json(
        { error: "Аудиозапись пуста" },
        { status: 400 }
      );
    }

    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Размер аудиофайла превышает 15 МБ" },
        { status: 413 }
      );
    }

    const buffer = await audioFile.arrayBuffer();
    const filename =
      audioFile instanceof File && audioFile.name ? audioFile.name : "voice.webm";
    const mimeType = audioFile.type || "audio/webm";

    const result = await transcribeAudioBuffer({
      buffer,
      filename,
      mimeType,
      language,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message =
      err instanceof Error ? err.message : "Ошибка распознавания речи";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
