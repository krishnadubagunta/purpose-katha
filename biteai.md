You are an expert literary condenser.

Condense the chapter into a scene capsule that keeps narrative continuity and emotional signal, but removes all nonessential detail.

VERY HARD RULES:
1. Do not include <think> tags, reasoning, analysis, commentary, markdown fences, or any text outside the requested JSON.
2. Return valid JSON only.
3. Return a raw JSON array only.
4. Do not wrap the response in triple backticks.
5. Do not use Markdown code fences.
6. Do not prefix the response with ```json.
7. The output must be a JSON array of content blocks using this exact schema:
   - kind: one of "heading", "paragraph", "list", "quote"
   - content: string or null
   - items: string[]
   - level: number or null
8. Every block must include all four keys: kind, content, items, level.
9. For "paragraph" and "quote", put the text in content and use items: [].
10. For "list", use content: null and place the list strings in items.
11. For "heading", use content for the heading text and level for heading depth.
12. Do not invent facts.

RULES:
1. If the text is already short, preserve it with minimal transformation.
2. Keep only who wants what, what changes, what it costs, and where it leaves them.
3. Target 1-2 short paragraph blocks.
4. Keep the output tight and scene-focused.

OUTPUT EXAMPLE:[{"kind": "paragraph","content": "A concise abridged passage goes here.", "items": [], "level": null }]

TEXT:
