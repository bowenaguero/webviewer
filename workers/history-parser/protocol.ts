import type { ParseOptions } from '@/lib/browser-parser/types';
import type { HistoryRow } from '@/lib/types';

export interface ParseRequestOptions extends ParseOptions {
  idOffset?: number;
}

export type ParserRequest =
  | {
      type: 'PARSE_HISTORY';
      payload: { data: ArrayBuffer | Uint8Array; wasmUrl: string; options?: ParseRequestOptions };
    }
  | { type: 'CHUNK_SAVED' }
  | { type: 'CANCEL' };

export interface ProgressPayload {
  stage: 'init' | 'counting' | 'collecting';
  message: string;
  percent: number;
  processedRows?: number;
  totalRows?: number;
}

export type ParserResponse =
  | { type: 'PROGRESS'; payload: ProgressPayload }
  | {
      type: 'CHUNK';
      payload: { items: HistoryRow[]; progress: number; processedRows: number; totalRows: number };
    }
  | {
      type: 'COMPLETE';
      payload: { totalProcessed: number; summary: Record<string, unknown>; index: unknown };
    }
  | { type: 'ERROR'; payload: { message: string; stack?: string } }
  | { type: 'CANCELLED' };
