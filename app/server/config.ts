import 'dotenv/config'
import path from 'node:path'
import { z } from 'zod'

const serverRoot = process.cwd()
const defaultSummaryPromptFile = path.join(serverRoot, 'prompts', 'summaryai.md')
const defaultBitePromptFile = path.join(serverRoot, 'prompts', 'biteai.md')

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  KATHA_CLI_PATH: z.string().min(1).default('/Volumes/Projects/katha/target/debug/katha'),
  UPLOAD_DIR: z.string().min(1).default(path.resolve(serverRoot, 'uploads')),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(50 * 1024 * 1024),
  ARANGO_URL: z.string().url().default('http://127.0.0.1:8529'),
  ARANGO_DB_NAME: z.string().min(1).default('purposeai'),
  ARANGO_USERNAME: z.string().min(1).default('root'),
  ARANGO_PASSWORD: z.string().default(''),
  LLAMA_BASE_URL: z.string().url().default('http://127.0.0.1:9000'),
  LLAMA_MODEL: z.string().min(1).default('local-model'),
  LLAMA_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
  OPEN_AI_KEY: z.string().min(1).optional(),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_MODEL: z.string().min(1).default('openai/gpt-4o-mini'),
  OPENROUTER_SITE_URL: z.string().url().optional(),
  OPENROUTER_APP_NAME: z.string().min(1).optional(),
  SUMMARY_PROMPT_FILE: z.string().min(1).default(defaultSummaryPromptFile),
  BITE_PROMPT_FILE: z.string().min(1).default(defaultBitePromptFile),
})

export const config = envSchema.parse(process.env)
