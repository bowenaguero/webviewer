import { describe, it, expect } from 'vitest';
import {
  detectChromiumBrowser,
  detectChromiumBrowserFromDatabase,
} from './detect';

describe('detectChromiumBrowser', () => {
  it('labels Edge, Brave, Opera, Vivaldi, and Chrome from internal URLs', () => {
    expect(detectChromiumBrowser(['edge://settings', 'https://example.com'])).toBe(
      'Edge',
    );
    expect(detectChromiumBrowser(['brave://newtab'])).toBe('Brave');
    expect(detectChromiumBrowser(['opera://startpage'])).toBe('Opera');
    expect(detectChromiumBrowser(['vivaldi://history'])).toBe('Vivaldi');
    expect(detectChromiumBrowser(['chrome://newtab'])).toBe('Chrome');
  });

  it('does not treat extension URLs as Chrome', () => {
    expect(detectChromiumBrowser(['chrome-extension://abcdef/page.html'])).toBe(
      'Chromium',
    );
  });

  it('stays Chromium when the file has no internal URLs', () => {
    expect(
      detectChromiumBrowser(['https://github.com', 'https://example.com']),
    ).toBe('Chromium');
  });

  it('picks the scheme that appears most often', () => {
    expect(
      detectChromiumBrowser([
        'chrome://newtab',
        'edge://settings',
        'edge://newtab',
        'EDGE://flags',
      ]),
    ).toBe('Edge');
  });
});

describe('detectChromiumBrowserFromDatabase', () => {
  it('reads marker URLs and ignores missing tables', () => {
    const sqlDb = {
      exec(query: string) {
        if (query.includes('FROM urls')) {
          return [{ columns: ['url'], values: [['edge://settings']] }];
        }
        throw new Error('no such table: downloads');
      },
    };

    expect(detectChromiumBrowserFromDatabase(sqlDb)).toBe('Edge');
  });

  it('returns Chromium when neither table exists', () => {
    const sqlDb = {
      exec() {
        throw new Error('no such table');
      },
    };

    expect(detectChromiumBrowserFromDatabase(sqlDb)).toBe('Chromium');
  });
});
