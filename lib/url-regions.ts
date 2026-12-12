export type TextRegion = { start: number; end: number; className: string };

const URL_PATTERN = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]*)/i;

export const URL_TONES = {
  scheme: 'text-gray-500',
  host: 'font-medium text-gray-50',
  rest: 'text-gray-400',
};

/** Splits a URL into scheme, host and the rest so the host can carry the eye. Returns null for anything else. */
export function urlRegions(text: string): TextRegion[] | null {
  const found = URL_PATTERN.exec(text);
  if (!found) return null;
  const schemeEnd = found[1].length;
  const hostEnd = schemeEnd + found[2].length;
  const regions: TextRegion[] = [
    { start: 0, end: schemeEnd, className: URL_TONES.scheme },
    { start: schemeEnd, end: hostEnd, className: URL_TONES.host },
  ];
  if (hostEnd < text.length) regions.push({ start: hostEnd, end: text.length, className: URL_TONES.rest });
  return regions;
}
