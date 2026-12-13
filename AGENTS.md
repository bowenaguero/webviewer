<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Backtrack

Browser-history viewer. Parsing stays in the browser. Do not add a network call on the parse path.

## Stack

Next.js 16.5 App Router, TypeScript (`strict`), React 19, Tailwind v4, shadcn/ui and lucide-react, cmdk, Dexie on IndexedDB, sql.js inside `public/historyParser.worker.js`. Tests are Vitest (`lib/`, `workers/`) and Playwright (`e2e/`). CI on a pull request runs `npm run lint`, `npm run typecheck`, `npm run test:run`, and `npm run build`. Production is Vercel (`backtrack.websec.tools`, `viewer.websec.tools` kept as an alias).

```bash
npm run lint
npm run test:run
npm run test:e2e
npm run build
```

## Design

Dark UI, Geist Sans for text and Geist Mono for times, URLs, and paths. The result count leads. Search matches are a gold mark. Actions are an icon plus a specific label. Icon-only is limited to close, the row menu, pagination, and copy on an already labeled field, and those need a tooltip and an accessible name. Close is an X at the top-right of every sheet and dialog. Red marks a destructive action; a filled red button is only the confirm step. Mobile detail and filters are modal bottom sheets, and a sheet does not open another menu. Honor `prefers-reduced-motion`.
