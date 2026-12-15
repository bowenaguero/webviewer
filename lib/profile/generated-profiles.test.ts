import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { detectProfiles, describeProfile, type ProfileEntry } from './detect';

const root = path.join(process.cwd(), 'samples', 'profiles');

function walk(dir: string, out: ProfileEntry[] = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push({ path: path.relative(path.dirname(root), full).split(path.sep).join('/'), file: new File([readFileSync(full)], name) });
  }
  return out;
}

describe('generated sample profiles', () => {
  it('are found as one profile per browser, each with history', () => {
    const profiles = detectProfiles(walk(root));
    const labels = profiles.map((profile) => describeProfile(profile).family).sort();
    expect(labels).toEqual(['Chrome', 'Edge', 'Firefox', 'Safari']);
    for (const profile of profiles) expect(describeProfile(profile).hasHistory).toBe(true);
  });
});
