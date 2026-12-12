const PATTERN_VALUE = /(domain-name:value|url:value|ipv[46]-addr:value|file:hashes\.(?:'[^']+'|"[^"]+"|[\w-]+))\s*=\s*'((?:[^'\\]|\\.)*)'/gi;
type StixObject = { type?: string; pattern?: string; hashes?: unknown } & Record<string, unknown>;

const OBJECT_VALUE: Record<string, string> = {
  'domain-name': 'value',
  url: 'value',
  'ipv4-addr': 'value',
  'ipv6-addr': 'value',
};

function unescapeValue(value: string) {
  return value.replace(/\\(['\\])/g, '$1');
}

function patternTokens(pattern: unknown) {
  const tokens: string[] = [];
  for (const match of String(pattern).matchAll(PATTERN_VALUE)) {
    tokens.push(unescapeValue(match[2]));
  }
  return tokens;
}

function objectTokens(object: StixObject) {
  if (object.type === 'file' && object.hashes && typeof object.hashes === 'object') {
    return Object.values(object.hashes as Record<string, unknown>).map(String);
  }
  const field = OBJECT_VALUE[object.type ?? ''];
  return field && object[field] ? [String(object[field])] : [];
}

export function stixObjects(text: string): StixObject[] | null {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.objects)) return parsed.objects;
  return parsed && typeof parsed === 'object' && parsed.type ? [parsed] : null;
}

export function stixTokens(objects: StixObject[]) {
  const tokens: string[] = [];
  for (const object of objects) {
    if (!object || typeof object !== 'object') continue;
    if (object.type === 'indicator') tokens.push(...patternTokens(object.pattern));
    else tokens.push(...objectTokens(object));
  }
  return tokens;
}
