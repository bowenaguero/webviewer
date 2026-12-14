import type { ParseOptions } from '@/lib/browser-parser/types';
import type { ProfileInfo } from '@/lib/profile/info';
import type { HistoryRow } from '@/lib/types';

export interface ParseRequestOptions extends ParseOptions {
  idOffset?: number;
}

export interface ProfileSourceRequest {
  /** Path inside the profile, shown in the file list. */
  name: string;
  /** What the file holds, such as "Saved logins". */
  label: string;
  file: Blob;
}

export interface ProfileFileResult {
  name: string;
  size: number;
  kind: string;
  browser: string | null;
  total: number;
  note?: string;
}

export type ParserRequest =
  | {
      type: 'PARSE_HISTORY';
      payload: { data: ArrayBuffer | Uint8Array; wasmUrl: string; options?: ParseRequestOptions };
    }
  | {
      type: 'PARSE_PROFILE';
      payload: { sources: ProfileSourceRequest[]; wasmUrl: string; options?: ParseRequestOptions };
    }
  | { type: 'CHUNK_SAVED' }
  | { type: 'CANCEL' };

export interface ProgressPayload {
  stage: 'init' | 'counting' | 'collecting';
  /** The profile file being read, when several are. */
  file?: string;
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
      payload: {
        totalProcessed: number;
        summary: Record<string, unknown>;
        index: unknown;
        files?: ProfileFileResult[];
        profile?: ProfileInfo;
      };
    }
  | { type: 'ERROR'; payload: { message: string; stack?: string } }
  | { type: 'CANCELLED' };
