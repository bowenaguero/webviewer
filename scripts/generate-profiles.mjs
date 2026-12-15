// Lays the synthetic files in samples/ out as whole browser profile folders, the way each
// browser keeps them on disk, so the "Open a profile folder" path can be tested end to end.
//
//   npm run generate:profiles     (runs generate-samples first, then this)
//
// Nothing here invents data. Schemas and rows live in generate-samples.mjs, so when a browser
// changes its schema you edit that one file and regenerate. Output goes to samples/profiles/.
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const samples = path.join(root, 'samples');
const out = path.join(samples, 'profiles');

const chromiumArtifacts = {
  Bookmarks: 'artifacts/chrome-bookmarks.json',
  'Login Data': 'artifacts/chrome-login-data',
  'Network/Cookies': 'artifacts/chrome-cookies',
  'Web Data': 'artifacts/chrome-web-data',
  'Secure Preferences': 'artifacts/chrome-secure-preferences.json',
  Preferences: 'artifacts/chrome-preferences.json',
};

// Folder paths follow each browser's real layout so brand detection from the path works.
const profiles = [
  { dir: 'chrome/Google/Chrome/User Data', profile: 'Default', history: 'chrome-history.db', files: chromiumArtifacts, version: '131.0.6778.86' },
  { dir: 'edge/Microsoft/Edge/User Data', profile: 'Default', history: 'edge-history.db', files: chromiumArtifacts, version: '131.0.2903.70' },
  {
    dir: 'firefox/Mozilla/Firefox/Profiles',
    profile: 'k3x9q2ab.default-release',
    files: {
      'places.sqlite': 'firefox-places.sqlite',
      'cookies.sqlite': 'artifacts/firefox-cookies.sqlite',
      'formhistory.sqlite': 'artifacts/firefox-formhistory.sqlite',
      'extensions.json': 'artifacts/firefox-extensions.json',
    },
    text: {
      'times.json': JSON.stringify({ created: 1735689600000, firstUse: 1735689700000 }),
      'compatibility.ini': '[Compatibility]\nLastVersion=134.0_20250101000000/20250101000000\nLastOSABI=Linux_x86_64-gcc3\n',
    },
  },
  { dir: 'safari/Library/Safari', profile: '', files: { 'History.db': 'safari-history.db' } },
];

rmSync(out, { recursive: true, force: true });

function put(folder, name, source) {
  const target = path.join(folder, ...name.split('/'));
  mkdirSync(path.dirname(target), { recursive: true });
  copyFileSync(path.join(samples, source), target);
}

for (const entry of profiles) {
  const base = path.join(out, ...entry.dir.split('/'));
  const folder = entry.profile ? path.join(base, entry.profile) : base;
  mkdirSync(folder, { recursive: true });
  if (entry.history) put(folder, 'History', entry.history);
  for (const [name, source] of Object.entries(entry.files)) put(folder, name, source);
  for (const [name, text] of Object.entries(entry.text ?? {})) writeFileSync(path.join(folder, name), text);
  if (entry.version) writeFileSync(path.join(base, 'Last Version'), entry.version);
  console.log(path.relative(root, folder));
}
