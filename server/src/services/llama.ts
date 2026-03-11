import { config } from "../config.js";

export const generateWithLlama = async (
  basePrompt: string,
  parsedDocument: string,
): Promise<string> => {
  const url = new URL("/v1/chat/completions", config.LLAMA_BASE_URL).toString();
  const payload = {
    model: config.LLAMA_MODEL,
    temperature: config.LLAMA_TEMPERATURE,
    messages: [
      {
        role: "system",
        content: basePrompt,
      },
      {
        role: "user",
        content: parsedDocument,
      },
    ],
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`llama.cpp request failed: ${response.status}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("llama.cpp returned empty content");
  }

  return text;
};
