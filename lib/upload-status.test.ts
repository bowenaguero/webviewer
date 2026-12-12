import { describe, expect, it } from 'vitest';
import { getUploadStatus } from './upload-status';

const idleSave = { active: false, saved: 0, total: 0, error: null };

const base = {
  parsing: false,
  showingFile: false,
  summary: null,
  summaryStored: false,
  save: idleSave,
  hasData: false,
  isLoading: false,
  savedSummary: undefined,
};

const statusOf = (overrides: Partial<Parameters<typeof getUploadStatus>[0]>) => getUploadStatus({ ...base, ...overrides });

describe('getUploadStatus', () => {
  it('is idle with nothing stored', () => {
    expect(statusOf({ savedSummary: null })).toEqual({ status: 'idle', locked: false });
  });

  it('is parsing while the worker runs', () => {
    expect(statusOf({ parsing: true })).toEqual({ status: 'parsing', locked: true });
  });

  it('is saving while writes are pending after the summary arrives', () => {
    const result = statusOf({
      showingFile: true,
      summary: { total: 10 },
      save: { active: true, saved: 2, total: 10, error: null },
    });
    expect(result).toEqual({ status: 'saving', locked: true });
  });

  it('stays saving until the summary row is stored', () => {
    const result = statusOf({
      showingFile: true,
      summary: { total: 10 },
      save: { active: false, saved: 10, total: 10, error: null },
    });
    expect(result).toEqual({ status: 'saving', locked: true });
  });

  it('is saved once the summary is stored', () => {
    const result = statusOf({
      showingFile: true,
      summary: { total: 10 },
      summaryStored: true,
      hasData: true,
      save: { active: false, saved: 10, total: 10, error: null },
    });
    expect(result).toEqual({ status: 'saved', locked: false });
  });

  it('reports a failed save and locks the dropzone', () => {
    const result = statusOf({
      showingFile: true,
      summary: { total: 10 },
      save: { active: false, saved: 4, total: 10, error: 'save-failed' },
    });
    expect(result).toEqual({ status: 'save-failed', locked: true });
  });

  it('flags rows without a stored summary after a reload', () => {
    expect(statusOf({ hasData: true, savedSummary: null })).toEqual({
      status: 'unfinished',
      locked: false,
    });
  });

  it('waits for the stored summary query before calling it unfinished', () => {
    expect(statusOf({ hasData: true, savedSummary: undefined }).status).toBe('idle');
  });

  it('restores a saved history after a reload', () => {
    const result = statusOf({ hasData: true, savedSummary: { total: 10 }, showingFile: true });
    expect(result).toEqual({ status: 'saved', locked: false });
  });
});
