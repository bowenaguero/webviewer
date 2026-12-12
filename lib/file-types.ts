interface FileKind {
  label: string;
  runs: boolean;
}

const KINDS: { label: string; runs?: boolean; exts: string[] }[] = [
  { label: 'Executable', runs: true, exts: ['exe', 'msi', 'scr', 'com', 'dll', 'app', 'apk', 'jar'] },
  { label: 'Script', runs: true, exts: ['bat', 'cmd', 'ps1', 'vbs', 'js', 'sh', 'py', 'wsf', 'hta'] },
  { label: 'Disk image', runs: true, exts: ['iso', 'img', 'dmg', 'vhd'] },
  { label: 'Shortcut', runs: true, exts: ['lnk', 'url'] },
  { label: 'Archive', exts: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz'] },
  { label: 'Document', exts: ['pdf', 'doc', 'docx', 'docm', 'rtf', 'txt', 'odt'] },
  { label: 'Spreadsheet', exts: ['xls', 'xlsx', 'xlsm', 'csv', 'ods'] },
  { label: 'Presentation', exts: ['ppt', 'pptx', 'pptm', 'odp'] },
  { label: 'Image', exts: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'] },
  { label: 'Media', exts: ['mp3', 'mp4', 'mov', 'avi', 'mkv', 'wav', 'webm'] },
];

const BY_EXTENSION = new Map<string, FileKind>(
  KINDS.flatMap((kind) => kind.exts.map((ext) => [ext, { label: kind.label, runs: Boolean(kind.runs) }])),
);

export function fileKind(ext?: string | null): FileKind | null {
  const key = String(ext || '').toLowerCase();
  if (!key) return null;
  return BY_EXTENSION.get(key) || { label: 'Other', runs: false };
}
