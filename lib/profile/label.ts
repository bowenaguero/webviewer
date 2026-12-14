import { type DetectedProfile, describeProfile } from './detect';

export function profileLabel(profile: DetectedProfile) {
  const { family } = describeProfile(profile);
  return profile.name === 'Selected files' ? `Selected ${family} files` : `${profile.name} (${family})`;
}

export function profileSummaryLine(profile: DetectedProfile) {
  const { files, hasHistory } = describeProfile(profile);
  const count = `${files} ${files === 1 ? 'file' : 'files'}`;
  return hasHistory ? count : `${count}, no history`;
}
