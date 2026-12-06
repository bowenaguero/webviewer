import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';

const eslintConfig = [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'public/historyParser.worker.js',
      'public/sql-wasm.js',
      '.agents/**',
      '.cursor/skills/**',
    ],
  },
  ...nextCoreWebVitals,
  prettier,
];

export default eslintConfig;
