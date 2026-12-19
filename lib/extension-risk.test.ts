import { describe, it, expect } from 'vitest';
import { assessExtension, extensionRisk, isBroadHost } from './extension-risk';

const ext = (permissions: string[], hosts: string[] = []) =>
  ({ eventType: 'Extension', additionalFields: { permissions, hosts } }) as never;

describe('extension risk', () => {
  it('flags access to every site as high', () => {
    for (const host of ['<all_urls>', '*://*/*', 'https://*/*', 'http://*/*']) {
      expect(isBroadHost(host)).toBe(true);
      expect(assessExtension([], [host])?.level).toBe('high');
    }
  });
  it('does not flag a single site', () => {
    expect(isBroadHost('https://*.example.com/*')).toBe(false);
    expect(assessExtension(['storage'], ['https://example.com/*'])).toBeNull();
  });
  it('flags debugger and proxy as high, cookies as review', () => {
    expect(assessExtension(['debugger'], [])?.level).toBe('high');
    expect(assessExtension(['proxy'], [])?.level).toBe('high');
    expect(assessExtension(['cookies'], [])?.level).toBe('medium');
  });
  it('escalates several sensitive permissions together', () => {
    expect(extensionRisk(ext(['cookies', 'history', 'tabs', 'downloads']))?.level).toBe('high');
    expect(extensionRisk(ext(['cookies', 'tabs']))?.level).toBe('medium');
  });
  it('ignores other rows and quiet extensions', () => {
    expect(extensionRisk({ eventType: 'Visit' } as never)).toBeNull();
    expect(extensionRisk(ext(['storage', 'activeTab']))).toBeNull();
  });
});
