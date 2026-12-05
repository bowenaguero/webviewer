#!/usr/bin/env node

/**
 * Build script for web worker
 * Bundles workers/history-parser/index.js to public/historyParser.worker.js
 */

import { build } from 'esbuild';
import { chmodSync, copyFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

function vendorSqlJs() {
  const dist = join(rootDir, 'node_modules/sql.js/dist');
  const jsOut = join(rootDir, 'public/sql-wasm.js');
  const wasmOut = join(rootDir, 'public/sql-wasm.wasm');
  copyFileSync(join(dist, 'sql-wasm.js'), jsOut);
  copyFileSync(join(dist, 'sql-wasm.wasm'), wasmOut);
  chmodSync(jsOut, 0o644);
  chmodSync(wasmOut, 0o644);
}

async function buildWorker() {
  try {
    vendorSqlJs();

    const result = await build({
      entryPoints: {
        historyParser: join(rootDir, 'workers/history-parser/index.js'),
        historyQuery: join(rootDir, 'workers/history-query/index.js'),
      },
      bundle: true,
      outdir: join(rootDir, 'public'),
      entryNames: '[name].worker',
      format: 'iife',
      target: ['es2020'],
      minify: process.env.NODE_ENV === 'production',
      sourcemap: process.env.NODE_ENV !== 'production',
      define: {
        'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
      },
      metafile: true,
    });

    // Log build info
    const script = Object.entries(result.metafile.outputs).find(([file]) =>
      file.endsWith('historyParser.worker.js'),
    );
    const outputSize = script ? script[1].bytes : 0;
    console.log(`✓ Worker built successfully (${(outputSize / 1024).toFixed(2)} KB)`);

    if (process.env.NODE_ENV !== 'production') {
      console.log('  Source map generated');
    }
  } catch (error) {
    console.error('✗ Worker build failed:', error.message);
    process.exit(1);
  }
}

buildWorker();
