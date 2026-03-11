import { readFile } from 'node:fs/promises';
import { config } from '../config.js';
let loadedPrompts = null;
const fallbackSummaryPrompt = `You are an expert literary summarizer. Return only markdown prose summary.`;
const fallbackBitePrompt = `You are an expert literary condenser. Return only markdown prose capsule.`;
export const loadPrompts = async () => {
    if (loadedPrompts) {
        return loadedPrompts;
    }
    const [summaryResult, biteResult] = await Promise.allSettled([
        readFile(config.SUMMARY_PROMPT_FILE, 'utf8'),
        readFile(config.BITE_PROMPT_FILE, 'utf8')
    ]);
    loadedPrompts = {
        summary: summaryResult.status === 'fulfilled' && summaryResult.value.trim().length > 0
            ? summaryResult.value
            : fallbackSummaryPrompt,
        bite: biteResult.status === 'fulfilled' && biteResult.value.trim().length > 0
            ? biteResult.value
            : fallbackBitePrompt
    };
    return loadedPrompts;
};
