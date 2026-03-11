import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';
const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),
    KATHA_CLI_PATH: z.string().min(1).default('/Volumes/Projects/katha/target/debug/katha'),
    UPLOAD_DIR: z.string().min(1).default(path.resolve(process.cwd(), 'uploads')),
    MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(50 * 1024 * 1024),
    FALKOR_REDIS_URL: z.string().url().default('redis://127.0.0.1:6379'),
    FALKOR_GRAPH_NAME: z.string().min(1).default('purposeai'),
    LLAMA_BASE_URL: z.string().url().default('http://127.0.0.1:9000'),
    LLAMA_MODEL: z.string().min(1).default('local-model'),
    LLAMA_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
    SUMMARY_PROMPT_FILE: z.string().min(1).default('/Volumes/Projects/purposeai/prompts/summaryai.md'),
    BITE_PROMPT_FILE: z.string().min(1).default('/Volumes/Projects/purposeai/prompts/biteai.md')
});
export const config = envSchema.parse(process.env);
