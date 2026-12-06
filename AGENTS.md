<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Webviewer

Browser-history viewer. Parsing stays in the browser. Do not add a network call on the parse path.

## Stack

Next.js 16.5 App Router, JavaScript, React 19, Tailwind v4, shadcn/ui and lucide-react, cmdk, Dexie on IndexedDB, sql.js inside `public/historyParser.worker.js`. Tests are Vitest (`lib/`, `workers/`) and Playwright (`e2e/`). CI on a pull request runs `npm run lint`, `npm run test:run`, and `npm run build`. Production is Vercel (`viewer.websec.tools`).

```bash
npm run lint
npm run test:run
npm run test:e2e
npm run build
```

## Design

Dark UI, Geist Sans for text and Geist Mono for times, URLs, and paths. The result count leads. Search matches are a gold mark. Actions are an icon plus a specific label. Icon-only is limited to close, the row menu, pagination, and copy on an already labeled field, and those need a tooltip and an accessible name. Close is an X at the top-right of every sheet and dialog. Red marks a destructive action; a filled red button is only the confirm step. Mobile detail and filters are modal bottom sheets, and a sheet does not open another menu. Honor `prefers-reduced-motion`.

## Skills

Shared skills are in `.agents/skills/`. Impeccable's single copy is `.cursor/skills/impeccable`, because `npx impeccable install --providers=cursor` and its hooks use that path. Do not also keep a copy under `.agents/skills/impeccable`. `skills-lock.json` pins both sets. Cursor loads `.agents/skills/` and `.cursor/skills/`.

Do not run `npx impeccable login`. Critiques and audits stay in the repo. The design hook in `.cursor/hooks.json` only scans local edits. It does not upload project data.

- New UI: `frontend-design`, then build.
- After the first pass: Impeccable critique and polish, from the local skill.
- Before shipping UI: `web-design-guidelines`.
- Every PR: `code-review-and-quality` and `security-and-hardening`.
- Commits and pull requests: `git-workflow-and-versioning`.

Do not add Taste Skill, emil-design-eng, or a second accessibility skill unless a task asks for them. Impeccable's audit and `web-design-guidelines` already cover accessibility.
