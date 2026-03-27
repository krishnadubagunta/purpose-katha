import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const serverRoot = process.cwd();
const defaultSummaryPromptFile = path.join(
  serverRoot,
  "prompts",
  "summaryai.md",
);
const defaultBitePromptFile = path.join(serverRoot, "prompts", "biteai.md");
const defaultVendorKathaPath = path.join(serverRoot, "vendor", "katha");

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  KATHA_CLI_PATH: z.string().min(1).default(defaultVendorKathaPath),
  UPLOAD_DIR: z.string().min(1).default(path.resolve(serverRoot, "uploads")),
  MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(50 * 1024 * 1024),
  ARANGO_URL: z.string().url().default("http://127.0.0.1:8529"),
  ARANGO_DB_NAME: z.string().min(1).default("purpose"),
  ARANGO_USERNAME: z.string().min(1).default("root"),
  ARANGO_PASSWORD: z.string().default(""),
  LLAMA_BASE_URL: z.string().url().default("http://127.0.0.1:1234"),
  LLAMA_MODEL: z.string().min(1).default("deepseek/deepseek-r1-0528-qwen3-8b"),
  LLAMA_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
  OPEN_AI_KEY: z.string().min(1).optional(),
  OPENROUTER_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
  OPENROUTER_MODEL: z.string().min(1).default("openai/gpt-4o-mini"),
  OPENROUTER_SITE_URL: z.string().url().optional(),
  OPENROUTER_APP_NAME: z.string().min(1).optional(),
  SUMMARY_PROMPT_FILE: z.string().min(1).default(defaultSummaryPromptFile),
  BITE_PROMPT_FILE: z.string().min(1).default(defaultBitePromptFile),
  BASE_PATH: z.string().default(""),
  CONSUL_URL: z.string().url().optional(),
  SERVICE_NAME: z.string().min(1).default("katha"),
  SERVICE_HOST: z.string().min(1).default("katha"),
});

export const config = envSchema.parse(process.env);
