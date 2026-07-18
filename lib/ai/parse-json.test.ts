import {
  extractJsonSubstring,
  parseAiJson,
  stripMarkdownFences,
} from '@/lib/ai/parse-json';

describe('stripMarkdownFences', () => {
  it('returns plain JSON unchanged', () => {
    expect(stripMarkdownFences('{"a":1}')).toBe('{"a":1}');
  });

  it('strips ```json fences', () => {
    const raw = '```json\n{"a":1}\n```';
    expect(stripMarkdownFences(raw)).toBe('{"a":1}');
  });

  it('strips bare ``` fences', () => {
    const raw = '```\n{"a":1}\n```';
    expect(stripMarkdownFences(raw)).toBe('{"a":1}');
  });

  it('strips leading fence when closing is partial path', () => {
    const raw = '```JSON\n{"ok":true}\n```';
    expect(stripMarkdownFences(raw)).toBe('{"ok":true}');
  });

  it('trims whitespace', () => {
    expect(stripMarkdownFences('  {"x":2}  ')).toBe('{"x":2}');
  });
});

describe('extractJsonSubstring', () => {
  it('extracts object from prose prefix', () => {
    const raw = 'Sure! Here you go: {"hello":"world"} thanks';
    expect(extractJsonSubstring(raw)).toBe('{"hello":"world"}');
  });

  it('extracts arrays', () => {
    expect(extractJsonSubstring('prefix [1,2] tail')).toBe('[1,2]');
  });

  it('handles nested braces inside strings', () => {
    const raw = 'Say {"msg":"use {braces} carefully"} end';
    expect(extractJsonSubstring(raw)).toBe(
      '{"msg":"use {braces} carefully"}'
    );
  });

  it('handles escaped quotes in strings', () => {
    const raw = '{"q":"say \\"hi\\""}';
    expect(extractJsonSubstring(raw)).toBe(raw);
  });

  it('prefers array when it appears first', () => {
    expect(extractJsonSubstring('[1] then {"a":1}')).toBe('[1]');
  });

  it('returns cleaned text when no braces found', () => {
    expect(extractJsonSubstring('no json here')).toBe('no json here');
  });

  it('strips fences then extracts', () => {
    const raw = '```json\n{"a":1}\n```';
    expect(extractJsonSubstring(raw)).toBe('{"a":1}');
  });
});

describe('parseAiJson', () => {
  it('parses clean JSON', () => {
    expect(parseAiJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
  });

  it('parses fenced JSON', () => {
    expect(parseAiJson<{ b: string }>('```json\n{"b":"x"}\n```')).toEqual({
      b: 'x',
    });
  });

  it('throws on empty', () => {
    expect(() => parseAiJson('')).toThrow('Empty AI response');
    expect(() => parseAiJson('   ')).toThrow('Empty AI response');
  });

  it('throws on invalid JSON', () => {
    expect(() => parseAiJson('{not json')).toThrow(/Failed to parse AI JSON/);
  });

  it('handles incomplete fence stripping path', () => {
    // Leading fence without matching full-block regex still strips
    expect(stripMarkdownFences('```json\n{"a":1}')).toBe('{"a":1}');
  });

  it('extracts when only object exists mid-string with trailing prose', () => {
    const raw = 'note {"a":{"b":1}} done';
    expect(extractJsonSubstring(raw)).toBe('{"a":{"b":1}}');
  });

  it('returns slice from start when depth never closes', () => {
    const raw = 'prefix {"open": true';
    expect(extractJsonSubstring(raw)).toBe('{"open": true');
  });

  it('handles escape sequences inside strings during extract', () => {
    const raw = String.raw`{"path":"C:\\Users\\a","q":"\"hi\""}`;
    expect(JSON.parse(extractJsonSubstring(raw))).toEqual({
      path: 'C:\\Users\\a',
      q: '"hi"',
    });
  });

  it('toggles inString on quotes and skips escaped content', () => {
    // Prose + JSON with escaped backslash then quote inside string
    const raw = 'xx {"msg":"end\\\\"} yy';
    expect(extractJsonSubstring(raw)).toBe('{"msg":"end\\\\"}');
  });
});
