const MOBILE = /iPhone|iPad|iPod|Android/i;

export type Os = 'Windows' | 'macOS' | 'Linux';

export function detectOs(userAgent = ''): Os | null {
  if (MOBILE.test(userAgent)) return null;
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Mac/i.test(userAgent)) return 'macOS';
  if (/Linux|X11|CrOS/i.test(userAgent)) return 'Linux';
  return null;
}
