import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { getAiConfig } from "@/lib/env";

export async function transcribeAudioBuffer(params: {
  buffer: ArrayBuffer;
  filename: string;
  mimeType: string;
  language?: string;
}): Promise<{ text: string; provider: "groq" | "openai" }> {
  const cfg = getAiConfig();
  const useGroq = Boolean(cfg.groqApiKey);
  const useOpenAi = !useGroq && Boolean(cfg.openaiApiKey);

  if (!useGroq && !useOpenAi) {
    throw new AiConfigError(
      "Для серверного распознавания речи добавьте GROQ_API_KEY (бесплатный Whisper) или OPENAI_API_KEY в .env.local."
    );
  }

  const endpoint = useGroq
    ? "https://api.groq.com/openai/v1/audio/transcriptions"
    : "https://api.openai.com/v1/audio/transcriptions";
  const apiKey = useGroq ? cfg.groqApiKey : cfg.openaiApiKey;
  const model = useGroq ? "whisper-large-v3-turbo" : "whisper-1";

  const blob = new Blob([params.buffer], {
    type: params.mimeType || "audio/webm",
  });
  const form = new FormData();
  form.append("file", blob, params.filename || "voice.webm");
  form.append("model", model);
  if (params.language) {
    form.append("language", params.language);
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiProviderError(
      `Speech API вернул ${res.status}: ${errText.slice(0, 250)}`
    );
  }

  const data = (await res.json()) as { text?: string };
  return {
    text: (data.text ?? "").trim(),
    provider: useGroq ? "groq" : "openai",
  };
}
