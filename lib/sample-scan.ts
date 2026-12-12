interface SensitiveHit {
  name: string;
  match: string;
}

const PATTERNS = [
  {
    name: 'email',
    re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  },
  {
    name: 'ipv4',
    re: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/,
  },
  {
    name: 'bearer',
    re: /bearer\s+[A-Za-z0-9._~+/-]+=*/i,
  },
  {
    name: 'jwt',
    re: /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/,
  },
  {
    name: 'aws-key',
    re: /AKIA[0-9A-Z]{16}/,
  },
  {
    name: 'secret-assignment',
    re: /(api[_-]?key|secret|token|password|session)\s*[:=]\s*\S+/i,
  },
];

export function findSensitiveText(text: unknown) {
  const hits: SensitiveHit[] = [];
  for (const pattern of PATTERNS) {
    const match = String(text).match(pattern.re);
    if (match) hits.push({ name: pattern.name, match: match[0] });
  }
  return hits;
}

export function assertCleanSampleText(text: string) {
  const hits = findSensitiveText(text);
  if (hits.length > 0) {
    const detail = hits.map((hit) => `${hit.name}: ${hit.match}`).join('; ');
    throw new Error(`Sample text failed the sensitive-data scan: ${detail}`);
  }
}
