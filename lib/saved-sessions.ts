import db from './db';
import { ESTIMATED_BYTES_PER_ROW } from './session-file';

export interface SavedSession {
  id: string;
  name: string;
  savedAt: number;
  rows: number;
  notes: number;
  iocs: number;
  bytes: number;
  fileName: string | null;
  blob: Blob;
}

export type SavedSessionInfo = Omit<SavedSession, 'blob'>;

export const DEFAULT_NAME_CHARS = 80;
const HEADROOM_BYTES = 50 * 1024 * 1024;

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function defaultSessionName(fileName: string | null | undefined, now = new Date()) {
  const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(now);
  return `${fileName || 'Investigation'} · ${day}`;
}

export async function saveSessionBlob(input: {
  name: string;
  blob: Blob;
  rows: number;
  notes: number;
  iocs: number;
  fileName: string | null;
}) {
  const session: SavedSession = {
    id: newId(),
    name: input.name.trim().slice(0, DEFAULT_NAME_CHARS) || defaultSessionName(input.fileName),
    savedAt: Date.now(),
    rows: input.rows,
    notes: input.notes,
    iocs: input.iocs,
    bytes: input.blob.size,
    fileName: input.fileName,
    blob: input.blob,
  };
  await db.sessions.put(session);
  return toInfo(session);
}

function toInfo(session: SavedSession): SavedSessionInfo {
  const info: Partial<SavedSession> = { ...session };
  delete info.blob;
  return info as SavedSessionInfo;
}

export async function listSavedSessions(): Promise<SavedSessionInfo[]> {
  const all = await db.sessions.orderBy('savedAt').reverse().toArray();
  return all.map(toInfo);
}

export async function getSavedBlob(id: string) {
  return (await db.sessions.get(id))?.blob ?? null;
}

export async function deleteSavedSession(id: string) {
  await db.sessions.delete(id);
}

export interface StorageRoom {
  known: boolean;
  free: number;
  quota: number;
}

export async function storageRoom(): Promise<StorageRoom> {
  try {
    const { usage = 0, quota = 0 } = (await navigator.storage?.estimate?.()) ?? {};
    return { known: quota > 0, free: Math.max(quota - usage, 0), quota };
  } catch {
    return { known: false, free: 0, quota: 0 };
  }
}

export function estimateSessionBytes(rows: number) {
  return rows * ESTIMATED_BYTES_PER_ROW;
}

export function hasRoomFor(room: StorageRoom, bytes: number) {
  return !room.known || room.free >= bytes + HEADROOM_BYTES;
}

// Asks the browser not to evict saved sessions when disk runs low. Chromium decides
// quietly, Firefox may ask the person, and Safari already protects installed apps.
export async function keepSessionsSafe() {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function renameSavedSession(id: string, name: string) {
  const clean = name.trim().slice(0, DEFAULT_NAME_CHARS);
  if (clean) await db.sessions.update(id, { name: clean });
}

export function sessionFileSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'investigation';
}

// "Today 11:31 AM", "Yesterday", or "Dec 9", so a list reads at a glance.
export function savedWhen(timestamp: number, now = new Date()) {
  const date = new Date(timestamp);
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' }).format(date);
  return day;
}

export function compactCount(value: number) {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}
