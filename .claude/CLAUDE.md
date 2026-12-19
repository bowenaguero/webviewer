# Backtrack - Browser History Analyzer

## Overview

Client-side browser history analysis tool. All data processing happens in-browser using WebAssembly - user data never leaves their browser.

**Live:** https://backtrack.websec.tools (old viewer.websec.tools stays as an alias)

## Tech Stack

- **Language:** TypeScript (`strict`)
- **Framework:** Next.js 16 with App Router
- **UI:** shadcn/ui + Radix primitives + Tailwind CSS v4
- **Fonts:** Geist Sans / Geist Mono
- **SQLite Parsing:** sql.js (WebAssembly) via Web Worker
- **Local Storage:** Dexie (IndexedDB wrapper)
- **Icons:** lucide-react, react-icons

## Project Structure

```
app/                    # Next.js App Router pages
components/
  analytics/            # Vercel Analytics
  bottombar/            # Footer
  event/                # Event type icons
  fileupload/           # File upload (with local config)
  history/              # Main feature (context + table + toolbar)
  guide/                # Getting started page (/getting-started): section nav + content
  topbar/               # Header/navigation
  ui/                   # shadcn/ui primitives
config/                 # Feature-level configuration
hooks/                  # Custom React hooks (consolidated)
lib/                    # Utilities, constants, shared logic
  browser-parser/       # SQL queries + processing (single source of truth)
  constants/            # Semantic constant grouping
workers/                # Web Worker source code
public/                 # Static assets, compiled worker
```

## Key Files

- `components/guide/` / `app/getting-started/` - The Getting started page. `nav.ts` lists the sections once (side menu, phone strip, page order); `Sections.tsx` holds the content. The `?` key and the Command palette open it
- `components/history/table/HistoryTable.tsx` - Main data table with two-line rows (title + details)
- `components/history/context/HistoryContext.tsx` - Global state for history data, filters, pagination
- `components/history/toolbar/ToolBar.tsx` - Search, filter, date picker, sort controls
- `lib/browser-parser/queries.ts` - SQL queries for different browser formats
- `lib/browser-parser/processing.ts` - Data normalization
- `lib/filters.ts` - Client-side filtering
- `lib/history-index.ts` - Column index built during import (time-sorted typed arrays plus deduplicated text entries)
- `lib/browser-parser/extensions.ts` - Chromium `Secure Preferences` and Firefox `extensions.json` rows
- `lib/artifacts.ts` / `lib/send-to.ts` - detail fields for Login, Cookie, Form, Extension rows; Send to providers
- `lib/extension-risk.ts` - Extension risk flags from the permission and site lists on an Extension row (Hindsight lists permissions but has no rules, so these follow Chrome's permission warnings). High: every-site access, debugger, proxy, webRequestBlocking, nativeMessaging, management; Review: cookies, history, tabs and similar; four or more Review reasons become High. `ExtensionRiskBadge` in the list, `ExtensionRiskBanner` in the expanded row. Computed on render, nothing stored
- `lib/annotations.ts` / `lib/annotations-store.ts` - Pins, tags and notes, keyed by event type + time + target so they survive re-imports; findings report. Dexie `annotations` table
- `lib/investigation.ts` / `lib/investigation-io.ts` / `lib/session-file.ts` - Save and open an investigation: a small JSON file (notes, IOC list, filters), or a `.wvi` file that also holds the history as gzipped NDJSON (about 60 bytes per event) and restores without the original file. More menu: Investigation; the start page accepts both
- `lib/saved-sessions.ts` / `components/sessions/` / `app/sessions/` - Sessions saved in the browser (IndexedDB `sessions` table, gzip blob, `navigator.storage.persist()` and a quota check). Toolbar Sessions pop-out (5 recents), start-page recents, `/sessions` page (search, rename, download, delete). Start over keeps them
- `lib/session-compare.ts` / `lib/session-compare-io.ts` / `components/compare/` / `app/compare/` - Compare two saved sessions (`/compare?a=&b=`). Streams each session into a small profile (sites, pages without query, downloads, extensions, search terms, time range), then splits each into in both / only A / only B. Reached from the Sessions page and the Command palette
- `lib/browser-parser/queries.ts` also reads Chromium `visit_source` (This device, Synced, Extension, Imported), visit duration, and the page's visit and typed counts; `lib/artifacts.ts` `visitFields` shows the counts in row detail (visit and typed counts, time on page, under More), and `visitSourceTag` tags a row that was not made on this device (Synced, Extension, Imported), and `VisitSourceBanner` explains the tag in the expanded row. A file without `visit_source` falls back to `CHROMIUM_VISITS_BASIC`
- `lib/visit-source.ts` - Visit source kinds (This device, Synced, Extension, Imported), labels, and the one-byte `source` index column. The `src` view param (`?src=synced,imported`) filters on it. Filters menu section Visit source (shown only when the file has a non-device source), filter chip, count badge, and the query worker `sources` summary mode
- `lib/time-sanity.ts` - Timestamp checks: no timestamp (0 or all ones), future, before the browser existed, odd format, site time in a Google URL ahead of the visit (from Hindsight's Time Discrepancy Finder), clock stepped back, before its referrer, download finished before it started. One flag byte per row in the index (`flags` column), computed when the index is built; row badge, Timestamp warnings filter, and the Timestamp warnings button read it
- `lib/overview.ts` / `components/history/overview/` / `hooks/useOverview.ts` - The Overview sheet (toolbar button, `o` key, Command palette): a TLDR of the whole file. The query worker `overview` mode reads the column index once (top apex hosts, hourly activity, newest downloads, extensions and searches) and `readHabits` folds hours into the chosen time zone. It opens once per new file (`backtrack.overview.seen` / `.auto` in localStorage); every row in it clears the filters and applies one
- `lib/look-first.ts` - The "Look at first" list at the top of the Overview: findings ranked High then Review, each with a `Jump` that clears the filters and shows the rows behind it. Sources: IOC matches, risky extensions (read from the Extension rows in the worker, using `lib/extension-risk.ts`), downloads (program named like a document, program from a bare IP, program over plain HTTP, any program), timestamp warnings by kind (`format` and `server` rank High), and visits from another device. Computed on open, nothing stored
- `lib/profiles.ts` / `lib/profile-store.ts` / `components/history/toolbar/ProfileStrip.tsx` / `components/sessions/` - Several profiles in one view (one incident, many people). A profile is a saved session: tick two or more in the Sessions menu or on `/sessions` and press Open together, or press Add to view on one while a history is open (`restoreSessions` in `lib/investigation-io.ts`; notes join, indicators are combined). Each row has a one-byte `profile` index column read from the stored row's `profile` field (code 0 is the first profile and untagged; removed profiles keep their code); `summary.profiles` holds names, counts and the source `sessionId`. A thin color bar on the left of each row (full name in the expanded row) and a chip strip under the toolbar (click to show only that profile, × to remove, Add profile) appear with two or more; the `prof` view param filters. Visit chains and exports are scoped to the row's profile. A combined view saves and reopens as one session. Compare still takes two sessions. "Add another file" is hidden with two or more profiles
- `lib/history-index-query.ts` - Filters, paging, and summaries over the column index
- `workers/history-query/index.ts` - Query worker. Loads the stored index once, reads only the visible rows by id

## Supported Browsers

- Chrome (`History` file)
- Added after history through Add another file: `Login Data`, `Cookies`, `Web Data`, `cookies.sqlite`, `formhistory.sqlite`, extension lists. Passwords and cookie values are never selected.
- Firefox (`places.sqlite`)
- Edge (`History` file)

## Build Philosophy

**Core Principles:** Simplicity, Clarity, Maintainability, Modularity

### Directory Organization

**Feature-based grouping** - Related code lives together:
- `components/history/` contains context, table, and toolbar for the history feature
- Each feature folder has its own barrel export (index.ts)

**Semantic separation** - Code grouped by purpose:
- `lib/` - Shared utilities and business logic
- `config/` - Feature-level configuration
- `hooks/` - All custom React hooks in one place
- `workers/` - Web Worker source code

### Import Patterns

**Barrel exports** - Clean, discoverable imports:
```javascript
import { HistoryTable, ToolBar } from '@/components/history';
import { useHistoryWorker, useStatsBounds } from '@/hooks';
import { combinedFilter } from '@/lib';
```

**Explicit named exports** - Better tree-shaking, no `export *`:
```javascript
// Good
export { ComponentA } from './ComponentA';
export { ComponentB } from './ComponentB';

// Avoid
export * from './ComponentA';
```

**Absolute paths** for cross-feature imports (`@/`), relative for siblings.

### Single Source of Truth

**Shared logic lives in one place:**
- `lib/browser-parser/` - SQL queries and processing used by both main thread and worker
- `lib/constants/` - All constants, semantically grouped (browser, ui, external)
- `config/` - Feature configuration (table, filters)

**No duplication** - Worker imports from lib/, doesn't duplicate code.

### Performance Patterns

**Split contexts** - Minimize re-renders:
- Separate contexts for data, filters, pagination
- Components subscribe only to what they need

**Memoization** - Expensive computations:
- `useMemo` for derived state
- `useDeferredValue` for search input
- `useTransition` for non-urgent updates

**Streaming** - Large data:
- Worker streams results in chunks
- Progress updates during processing

### Configuration Hierarchy

1. **lib/constants/** - Core behavioral constants (epoch offsets, limits)
2. **config/** - Feature configuration (table layout, filter fields)
3. **Component-local config** - UI-specific (collocated with component)

## Design Patterns

### Table UX
- Dense rows with `py-1.5 px-3` padding, `text-xs` font
- Two-line rows: Title on line 1, event details on line 2 (when present)
- Fixed column widths: actions 3%, time 15%, type 5%, url 40%, title 37%
- Type column is icon-only with tooltip
- All content has tooltips for overflow

### Toolbar Buttons
- `variant="ghost"` with conditional styling
- Icon-only when inactive, icon + text + X when active
- Border/text color: `border-gray-800 text-gray-500` (inactive), `border-gray-300 text-gray-300` (active)

### Event Types
- Visit, Download, Form, Bookmark, Search, Typed (and more per browser). Search is a visit to a results page (read from the URL, or Chromium keyword rows) and is labeled at import; older saved sessions keep Visit and Keyword
- Each has an icon in `EventIcon.tsx`

## Commands

```bash
npm run dev          # Development server (builds worker first)
npm run build        # Production build (builds worker first)
npm run build:worker # Build web worker only
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run test:run     # Unit tests
npm run test:e2e     # E2E tests (Playwright)
node scripts/generate-large-history.mjs --rows 3000000 --years 4 --out tmp/history-3m.db
node scripts/bench-large-history.mjs --file tmp/history-3m.db --url http://localhost:3000
```

## Large Histories

- The parser streams rows from SQLite in two passes and never holds the full file in memory. It waits for the page to save each chunk before sending more.
- Rows are stored in the `history` table with only the `url`, `visitTime`, and `visitId` indexes. The `index` table holds the typed-array columns that search, filters, and the timeline scan.
- A query never calls `getAll()` on `history`. Text, `host:` clauses, and IOC matches run once per distinct text entry, then rows are matched by lookup.
- IndexedDB `count()` is linear on millions of rows, so freshness is checked with the import stamp stored on the summary.
- `e2e/fixtures/large/chrome-500k-2y.db.gz` is a 500k-visit, two-year Chrome file for manual and benchmark runs. Regenerate bigger ones with the generator above.

## External Integrations

Row detail puts lookups beside the value they check: a Look up menu on Host, a direct link on URL (Browserling) and File hash (Hybrid Analysis). ActionsMenu also lists them:
- VirusTotal, URLScan, Browserling, urlquery, Hybrid Analysis, Shodan
- AbuseIPDB (IP hosts only)
