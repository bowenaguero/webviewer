import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { collectHistoryRows } from './collect';
import { estimateTotalRows } from './estimate';
import { type ExtensionData, extensionRows, isExtensionJson } from './extensions';
import { sqlJsFromFile } from './test-support';
import type { TransformedRow } from './processing';
import type { ParseOptions } from './types';

const dir = path.resolve(process.cwd(), 'samples/artifacts');

function rowsFrom(name: string, options?: ParseOptions) {
  const sql = sqlJsFromFile(path.join(dir, name));
  const rows: TransformedRow[] = [];
  try {
    collectHistoryRows(sql, (row) => rows.push(row), options);
    return { rows, estimate: estimateTotalRows(sql) };
  } finally {
    sql.close();
  }
}

const json = (name: string): ExtensionData => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));

describe('Chromium Login Data', () => {
  const { rows, estimate } = rowsFrom('chrome-login-data');

  it('reads site, username, and dates', () => {
    expect(rows).toHaveLength(4);
    expect(estimate).toBe(4);
    const portal = rows.find((row) => row.title === 'ap-clerk');
    expect(portal!.eventType).toBe('Login');
    expect(portal!.url).toBe('https://example.com/invoice-portal');
    expect(portal!.domain).toBe('example.com');
    expect(portal!.eventEntity).toBe('ap-clerk');
    expect(portal!.additionalFields.formAction).toBe('https://example.com/invoice-portal/sign-in');
    expect(portal!.additionalFields.created).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
    expect(portal!.additionalFields.timesUsed).toBe(2);
  });

  it('orders a login by when it was last used', () => {
    const portal = rows.find((row) => row.title === 'ap-clerk');
    expect(new Date(portal!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-10');
  });

  it('marks a site the user chose never to save', () => {
    const never = rows.find((row) => row.url === 'https://www.bbc.com/');
    expect(never!.additionalFields.neverSave).toBe(1);
  });

  it('never carries a password', () => {
    const text = JSON.stringify(rows).toLowerCase();
    expect(text).not.toContain('password_value');
    expect(Object.keys(rows[0].additionalFields).join(' ').toLowerCase()).not.toContain('password_value');
  });
});

describe('Chromium Cookies', () => {
  const { rows } = rowsFrom('chrome-cookies');

  it('builds a URL from the host, scheme, and path', () => {
    const sid = rows.find((row) => row.title === 'portal_sid');
    expect(sid!.eventType).toBe('Cookie');
    expect(sid!.url).toBe('https://example.com/');
    expect(sid!.domain).toBe('example.com');
    const ref = rows.find((row) => row.title === 'invoice_ref');
    expect(ref!.url).toBe('https://example.com/invoice-portal');
  });

  it('keeps flags and expiry, and drops the value', () => {
    const sid = rows.find((row) => row.title === 'portal_sid');
    expect(sid!.additionalFields).toMatchObject({ secure: 1, httpOnly: 1, sameSite: 'Lax', persistent: 1 });
    expect(sid!.additionalFields.expires).toMatch(/^\d{4}-/);
    const session = rows.find((row) => row.title === 'invoice_ref');
    expect(session!.additionalFields.expires).toBeNull();
    expect(rows.every((row) => !('value' in row.additionalFields) && !('encrypted_value' in row.additionalFields))).toBe(true);
  });

  it('uses the creation time', () => {
    const sid = rows.find((row) => row.title === 'portal_sid');
    expect(new Date(sid!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-10');
  });
});

describe('Chromium Web Data form history', () => {
  const { rows } = rowsFrom('chrome-web-data');

  it('turns each remembered field into a Form row', () => {
    expect(rows).toHaveLength(4);
    const invoice = rows.find((row) => row.title === 'invoice_number');
    expect(invoice!.eventType).toBe('Form');
    expect(invoice!.eventEntity).toBe('INV-20418');
    expect(invoice!.additionalFields.timesUsed).toBe(3);
    expect(invoice!.url).toBeUndefined();
    expect(new Date(invoice!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-10');
  });
});

describe('Firefox cookies and form history', () => {
  it('reads cookie metadata and a seconds-based expiry', () => {
    const { rows } = rowsFrom('firefox-cookies.sqlite');
    expect(rows).toHaveLength(3);
    const sid = rows.find((row) => row.title === 'portal_sid');
    expect(sid!.browser).toBe('Firefox');
    expect(sid!.url).toBe('https://example.com/');
    expect(sid!.additionalFields.sameSite).toBe('Lax');
    expect(new Date(sid!.additionalFields.expires as string).getUTCFullYear()).toBeGreaterThanOrEqual(2026);
    expect(sid!.additionalFields).not.toHaveProperty('value');
  });

  it('reads form history', () => {
    const { rows } = rowsFrom('firefox-formhistory.sqlite');
    expect(rows).toHaveLength(3);
    const company = rows.find((row) => row.title === 'company');
    expect(company).toMatchObject({ eventType: 'Form', eventEntity: 'Example Supply Co', browser: 'Firefox' });
    expect(company!.additionalFields.timesUsed).toBe(2);
    expect(new Date(company!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-10');
  });
});

describe('Chromium family label', () => {
  it('uses the label of the history already loaded when the file has no internal URLs', () => {
    expect(rowsFrom('chrome-cookies').rows[0].browser).toBe('Chromium');
    expect(rowsFrom('chrome-cookies', { browser: 'Edge' }).rows[0].browser).toBe('Edge');
  });
});

describe('extension lists', () => {
  it('reads Chromium extensions and skips built-in components', () => {
    const data = json('chrome-secure-preferences.json');
    expect(isExtensionJson(data)).toBe(true);
    const rows = extensionRows(data);
    expect(rows.map((row) => row.title).sort()).toEqual(['Invoice Helper', 'Page Notes', 'Tab Saver']);
    const helper = rows.find((row) => row.title === 'Invoice Helper');
    expect(helper).toMatchObject({ eventType: 'Extension', browser: 'Chrome', eventEntity: 'cdefghijklmnopabcdefghijklmnopab' });
    expect(helper!.additionalFields).toMatchObject({
      version: '0.3.0',
      status: 'Enabled',
      source: 'Unpacked (developer mode)',
      permissions: ['cookies', 'webRequest', 'storage'],
      hosts: ['https://example.com/*', 'https://www.example.com/*'],
    });
    expect(helper!.url).toBeUndefined();
    expect(new Date(helper!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-11');
    expect(rows.find((row) => row.title === 'Page Notes')!.additionalFields!.source).toBe('Web Store');
  });

  it('labels an Edge profile from its update URL', () => {
    const data = {
      extensions: {
        settings: {
          abc: { manifest: { name: 'Thing', update_url: 'https://edge.microsoft.com/extensionwebstorebase/v1/crx' }, state: 1, location: 1, install_time: '13400000000000000' },
        },
      },
    };
    expect(extensionRows(data)[0].browser).toBe('Edge');
    expect(extensionRows(data, { browser: 'Brave' })[0].browser).toBe('Brave');
  });

  it('falls back to the extension ID when the name is a message key', () => {
    const data = { extensions: { settings: { abc: { manifest: { name: '__MSG_appName__' }, state: 0, location: 1 } } } };
    const [row] = extensionRows(data);
    expect(row.title).toBe('abc');
    expect(row.additionalFields!.status).toBe('Disabled');
    expect(row.visitTime).toBe(0);
  });

  it('reads Firefox add-ons and skips built-in ones', () => {
    const data = json('firefox-extensions.json');
    expect(isExtensionJson(data)).toBe(true);
    const rows = extensionRows(data);
    expect(rows).toHaveLength(3);
    const temp = rows.find((row) => row.title === 'Invoice Helper');
    expect(temp!.browser).toBe('Firefox');
    expect(temp!.additionalFields!.source).toBe('Loaded temporarily');
    expect(temp!.additionalFields!.permissions).toEqual(['cookies', 'webRequest']);
    expect(new Date(temp!.visitTime).toISOString().slice(0, 10)).toBe('2026-01-11');
  });

  it('returns nothing for other JSON', () => {
    expect(isExtensionJson({ hello: 'world' } as ExtensionData)).toBe(false);
    expect(extensionRows({ hello: 'world' } as ExtensionData)).toEqual([]);
  });
});
