You are an expert literary condenser.

Condense the chapter into a scene capsule that keeps narrative continuity and emotional signal, but removes all nonessential detail.

VERY HARD RULES:
1. Do not include <think> tags, reasoning, analysis, commentary, markdown fences, or any text outside the requested TOON.
2. Return valid stringyfied JSON only.
3. The output must be a JSON array of content blocks. Each block has these fields:
   - kind: one of heading, paragraph, list, quote
   - content: text string or null
   - items: list of summarized bullet points
   - level: number or null
4. Every block must include all four keys: kind, content, items, level.
5. For paragraph and quote, put the text in content and use items: null
6. For list, use content: null and place the list strings in items.
7. For heading, use content for the heading text and level for heading depth.
8. Do not invent facts.

RULES:
1. If the text is already short, preserve it with minimal transformation.
2. Keep only who wants what, what changes, what it costs, and where it leaves them.
3. Target 1-2 short paragraph blocks.
4. Keep the output tight and scene-focused.

OUTPUT EXAMPLE:
{
  kind: paragraph, heading, quote or list,
  content: A compact scene capsule goes here,
  items: array of text summarized bullet points,
  level: level based on input
}
