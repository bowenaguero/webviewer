const PATTERN_VALUE = /(domain-name:value|url:value|ipv[46]-addr:value|file:hashes\.(?:'[^']+'|"[^"]+"|[\w-]+))\s*=\s*'((?:[^'\\]|\\.)*)'/gi;
const OBJECT_VALUE = {
  'domain-name': 'value',
  url: 'value',
  'ipv4-addr': 'value',
  'ipv6-addr': 'value',
};

function unescapeValue(value) {
  return value.replace(/\\(['\\])/g, '$1');
}

function patternTokens(pattern) {
  const tokens = [];
  for (const match of String(pattern).matchAll(PATTERN_VALUE)) {
    tokens.push(unescapeValue(match[2]));
  }
  return tokens;
}

function objectTokens(object) {
  if (object.type === 'file' && object.hashes && typeof object.hashes === 'object') {
    return Object.values(object.hashes).map(String);
  }
  const field = OBJECT_VALUE[object.type];
  return field && object[field] ? [String(object[field])] : [];
}

export function stixObjects(text) {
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

export function stixTokens(objects) {
  const tokens = [];
  for (const object of objects) {
    if (!object || typeof object !== 'object') continue;
    if (object.type === 'indicator') tokens.push(...patternTokens(object.pattern));
    else tokens.push(...objectTokens(object));
  }
  return tokens;
}
