// Display limits for text that can be arbitrarily long (data: URLs, pasted queries, odd file names).
// Full values stay in the data and in copy actions. Only what is drawn is clipped.

// Row cells show one line, so a few hundred characters is already more than fits.
export const CELL_CHARS = 400;
// Tooltips and title attributes.
export const TIP_CHARS = 600;
// Detail values show this much before offering "Show all".
export const DETAIL_CHARS = 2000;
// Longest search text the box accepts.
export const SEARCH_MAX_CHARS = 2000;

export function clip(text: string | null | undefined, max: number): string {
  const value = text == null ? '' : String(text);
  if (value.length <= max) return value;
  // Avoid cutting a surrogate pair in half.
  let end = max;
  const code = value.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return `${value.slice(0, end)}…`;
}
