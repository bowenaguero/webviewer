import { describe, it, expect } from 'vitest';
import { chromiumTransition, describeTransition, firefoxTransition } from './transitions';

describe('chromiumTransition', () => {
  it('reads the core type from the low byte', () => {
    expect(chromiumTransition(0)).toBe('Link');
    expect(chromiumTransition(1)).toBe('Typed');
    expect(chromiumTransition(7)).toBe('Form');
    expect(chromiumTransition(8)).toBe('Reload');
  });

  it('ignores qualifier bits that are not redirects', () => {
    expect(chromiumTransition(0x10000000 | 0x20000000 | 1)).toBe('Typed');
  });

  it('reports client and server redirects whatever the core type', () => {
    expect(chromiumTransition(0x40000000)).toBe('Redirect');
    expect(chromiumTransition(2147483648 + 1)).toBe('Redirect');
    expect(chromiumTransition(-2147483648)).toBe('Redirect');
  });

  it('falls back to Other for unknown core types', () => {
    expect(chromiumTransition(99)).toBe('Other');
  });
});

describe('firefoxTransition', () => {
  it('maps visit types', () => {
    expect(firefoxTransition(1)).toBe('Link');
    expect(firefoxTransition(2)).toBe('Typed');
    expect(firefoxTransition(5)).toBe('Redirect');
    expect(firefoxTransition(6)).toBe('Redirect');
    expect(firefoxTransition(9)).toBe('Reload');
    expect(firefoxTransition(42)).toBe('Other');
  });
});

describe('describeTransition', () => {
  it('chooses the decoder by browser and skips missing values', () => {
    expect(describeTransition(9, 'Firefox')).toBe('Reload');
    expect(describeTransition(8, 'Chromium')).toBe('Reload');
    expect(describeTransition(null, 'Firefox')).toBe('');
  });
});
