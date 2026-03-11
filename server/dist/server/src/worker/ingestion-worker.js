import { unlink } from 'node:fs/promises';
import { parseWithKatha } from '../services/katha.js';
import { generateWithLlama } from '../services/llama.js';
import { loadPrompts } from '../services/prompts.js';
const SKIPPED_SECTION_TITLES = new Set(['COVER', 'TITLE PAGE', 'COPYRIGHT', 'CONTENTS']);
const GENERATED_CONTENT_KINDS = new Set(['heading', 'paragraph', 'list', 'quote']);
const isSkippedSectionTitle = (title) => {
    return typeof title === 'string' && SKIPPED_SECTION_TITLES.has(title.trim().toUpperCase());
};
const extractContentMap = (parsed) => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
    }
    const document = parsed;
    if (!document.content || typeof document.content !== 'object' || Array.isArray(document.content)) {
        return {};
    }
    if (!Array.isArray(document.toc)) {
        return {};
    }
    const contentEntries = document.content;
    const contentKeysInOrder = [];
    const seenContentKeys = new Set();
    const visitSections = (sections) => {
        for (const section of sections) {
            if (!section || typeof section !== 'object' || Array.isArray(section)) {
                continue;
            }
            const parsedSection = section;
            if (!isSkippedSectionTitle(parsedSection.title)) {
                const contentRef = parsedSection.content_ref;
                if (typeof contentRef === 'number' || typeof contentRef === 'string') {
                    const contentKey = String(contentRef);
                    if (!seenContentKeys.has(contentKey) && contentKey in contentEntries) {
                        contentKeysInOrder.push(contentKey);
                        seenContentKeys.add(contentKey);
                    }
                }
            }
            if (Array.isArray(parsedSection.children)) {
                visitSections(parsedSection.children);
            }
        }
    };
    visitSections(document.toc);
    const result = {};
    for (const contentKey of contentKeysInOrder) {
        const value = contentEntries[contentKey];
        if (typeof value === 'string') {
            result[contentKey] = value;
            continue;
        }
        if (Array.isArray(value)) {
            result[contentKey] = value.filter((entry) => Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry));
        }
    }
    return result;
};
const contentValueForGeneration = (value) => {
    if (typeof value === 'string') {
        return value;
    }
    return JSON.stringify(value, null, 2);
};
const parseGeneratedContent = (raw) => {
    const normalized = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    let parsed;
    try {
        parsed = JSON.parse(normalized);
    }
    catch {
        throw new Error('generated content is not valid JSON');
    }
    if (!Array.isArray(parsed)) {
        throw new Error('generated content must be a JSON array');
    }
    return parsed.map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            throw new Error(`generated content block ${index} must be an object`);
        }
        const block = entry;
        const kind = block.kind;
        if (typeof kind !== 'string' || !GENERATED_CONTENT_KINDS.has(kind)) {
            throw new Error(`generated content block ${index} has invalid kind`);
        }
        const content = block.content;
        if (content !== null && typeof content !== 'string') {
            throw new Error(`generated content block ${index} has invalid content`);
        }
        const items = block.items;
        if (!Array.isArray(items) || items.some((item) => typeof item !== 'string')) {
            throw new Error(`generated content block ${index} has invalid items`);
        }
        const normalizedItems = items;
        const rawLevel = block.level;
        const level = rawLevel === null ? null : typeof rawLevel === 'number' && Number.isInteger(rawLevel) && rawLevel >= 1 ? rawLevel : undefined;
        if (level === undefined) {
            throw new Error(`generated content block ${index} has invalid level`);
        }
        return {
            kind: kind,
            content,
            items: normalizedItems,
            level
        };
    });
};
export class IngestionWorker {
    store;
    queue = [];
    queued = new Set();
    running = false;
    constructor(store) {
        this.store = store;
    }
    async bootstrap() {
        const pending = await this.store.findByStatuses(['queued', 'processing']);
        for (const ingestion of pending) {
            this.enqueue(ingestion.id);
        }
    }
    enqueue(ingestionId) {
        if (this.queued.has(ingestionId)) {
            return;
        }
        this.queue.push(ingestionId);
        this.queued.add(ingestionId);
        this.pump();
    }
    pump() {
        if (this.running) {
            return;
        }
        this.running = true;
        void this.processLoop();
    }
    async processLoop() {
        while (this.queue.length > 0) {
            const ingestionId = this.queue.shift();
            if (!ingestionId) {
                continue;
            }
            this.queued.delete(ingestionId);
            await this.processSingle(ingestionId);
        }
        this.running = false;
    }
    async processSingle(ingestionId) {
        const ingestion = await this.store.getIngestion(ingestionId);
        if (!ingestion) {
            return;
        }
        try {
            await this.store.updateStatus(ingestionId, 'processing');
            const parsed = await parseWithKatha(ingestion.filePath);
            const parsedJson = JSON.stringify(parsed);
            await this.store.storeParsedDocument(ingestionId, parsedJson);
            const contentMap = extractContentMap(parsed);
            if (Object.keys(contentMap).length === 0) {
                throw new Error('parsed document content map is empty');
            }
            await this.deleteTempFile(ingestion);
            await this.store.updateStatus(ingestionId, 'parsed');
            const prompts = await loadPrompts();
            let abridgedReady = false;
            let bitesizeReady = false;
            for (const [contentKey, contentValue] of Object.entries(contentMap)) {
                const promptInput = contentValueForGeneration(contentValue);
                const abridged = parseGeneratedContent(await generateWithLlama(prompts.summary, promptInput));
                await this.store.storeGeneratedContentByKey(ingestionId, 'abridged', contentKey, JSON.stringify(abridged));
                if (!abridgedReady) {
                    await this.store.updateStatus(ingestionId, 'abridged_ready');
                    abridgedReady = true;
                }
                const bitesize = parseGeneratedContent(await generateWithLlama(prompts.bite, promptInput));
                await this.store.storeGeneratedContentByKey(ingestionId, 'bitesize', contentKey, JSON.stringify(bitesize));
                if (!bitesizeReady) {
                    await this.store.updateStatus(ingestionId, 'bitesize_ready');
                    bitesizeReady = true;
                }
            }
            await this.store.updateStatus(ingestionId, 'completed');
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'unknown ingestion failure';
            await this.store.updateStatus(ingestionId, 'failed', message);
            await this.deleteTempFile(ingestion);
        }
    }
    async deleteTempFile(ingestion) {
        try {
            await unlink(ingestion.filePath);
        }
        catch {
            // No-op when file is already removed.
        }
    }
}
