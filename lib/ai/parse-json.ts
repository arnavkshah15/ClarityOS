/**
 * Robust JSON extraction for Gemini responses.
 * The model occasionally wraps JSON in markdown fences (```json ... ```).
 * Always strip fences before JSON.parse to prevent production parse failures.
 */

/**
 * Strips common markdown code-fence wrappers from model output.
 * Handles:
 * - ```json\n{...}\n```
 * - ```\n{...}\n```
 * - Leading/trailing whitespace
 */
export function stripMarkdownFences(raw: string): string {
  let text = raw.trim();

  // Full fence block at start/end
  const fenceRegex = /^```(?:json|JSON)?\s*\n?([\s\S]*?)\n?```\s*$/;
  const fullMatch = text.match(fenceRegex);
  if (fullMatch?.[1]) {
    return fullMatch[1].trim();
  }

  // Partial: leading fence without clean closing
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json|JSON)?\s*\n?/, '');
    text = text.replace(/\n?```\s*$/, '');
  }

  return text.trim();
}

/**
 * Attempts to extract the first balanced JSON object/array from a string.
 * Useful when the model prepends brief prose despite instructions.
 */
export function extractJsonSubstring(text: string): string {
  const cleaned = stripMarkdownFences(text);

  // Fast path: already pure JSON
  if (
    (cleaned.startsWith('{') && cleaned.endsWith('}')) ||
    (cleaned.startsWith('[') && cleaned.endsWith(']'))
  ) {
    return cleaned;
  }

  const objectStart = cleaned.indexOf('{');
  const arrayStart = cleaned.indexOf('[');

  let start = -1;
  let openChar = '';
  let closeChar = '';

  if (objectStart === -1 && arrayStart === -1) {
    return cleaned;
  }

  if (objectStart === -1 || (arrayStart !== -1 && arrayStart < objectStart)) {
    start = arrayStart;
    openChar = '[';
    closeChar = ']';
  } else {
    start = objectStart;
    openChar = '{';
    closeChar = '}';
  }

  // Balance braces/brackets while ignoring those inside JSON strings
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i]!;
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return cleaned.slice(start, i + 1);
      }
    }
  }

  return cleaned.slice(start);
}

/**
 * Parse AI text into a typed object. Throws a descriptive Error on failure.
 */
export function parseAiJson<T>(raw: string): T {
  if (!raw || !raw.trim()) {
    throw new Error('Empty AI response');
  }

  const candidate = extractJsonSubstring(raw);

  try {
    return JSON.parse(candidate) as T;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown parse error';
    throw new Error(`Failed to parse AI JSON: ${message}`);
  }
}
