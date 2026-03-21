import OpenAI from "openai";
import { config } from "../config.js";

let openRouterClient: OpenAI | null = null;

const getOpenRouterClient = (): OpenAI => {
  if (!config.OPEN_AI_KEY) {
    throw new Error("OPEN_AI_KEY is required for OpenRouter requests");
  }

  if (!openRouterClient) {
    openRouterClient = new OpenAI({
      apiKey: config.OPEN_AI_KEY,
      baseURL: config.OPENROUTER_BASE_URL,
      defaultHeaders: {
        ...(config.OPENROUTER_SITE_URL
          ? { "HTTP-Referer": config.OPENROUTER_SITE_URL }
          : {}),
        ...(config.OPENROUTER_APP_NAME
          ? { "X-Title": config.OPENROUTER_APP_NAME }
          : {}),
      },
    });
  }

  return openRouterClient;
};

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

export const generateWithOpenRouter = async (
  basePrompt: string,
  parsedDocument: string,
): Promise<string> => {
  const client = getOpenRouterClient();
  const response = await client.chat.completions.create({
    model: config.OPENROUTER_MODEL,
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
  });

  const text = response.choices[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("OpenRouter returned empty content");
  }

  return text;
};
