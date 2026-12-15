<div align="center">

<img src="public/backtrack-logo.svg" alt="Backtrack logo" width="72" height="72">

# Backtrack

**Open a browser history file and see what happened, and how the user got there.**

Backtrack is a browser history analyzer for incident response, forensics, and curiosity. It runs entirely in your browser. Your history file is never uploaded.

[**Open Backtrack**](https://backtrack.websec.tools) · [Try a sample](samples/README.md) · [Report an issue](https://github.com/bowenaguero/backtrack/issues)

<img src="docs/readme/desktop-2-viewer.png" alt="Backtrack viewer showing an activity timeline and a table of visits and downloads" width="900">

</div>

## Why Backtrack

Browser history lives in SQLite files that differ by browser, store time in different epochs, and hide the interesting part (what led to a download, which page redirected where) behind joins. Backtrack reads them for you, puts every browser on one timeline, and keeps it all on your machine.

- **Private by design.** Parsing happens in a Web Worker using WebAssembly ([sql.js](https://github.com/sql-js/sql.js)). There is no upload and no network call on the parse path. Data is stored only in your browser's IndexedDB, and you can wipe it at any time.
- **Fast on big files.** Rows stream out of SQLite in two passes and are indexed into typed arrays, so multi-year, multi-million-row histories search and filter quickly.
- **Built for investigation.** Pin rows, tag them, write notes, match indicators of compromise, and save the whole investigation to a file.

## Features

**See the whole picture**
- An **Overview** that opens with a new file: the top sites, when the browsing happened (by hour and weekday, in UTC or local time), the newest downloads, extensions and searches, and what is worth a look. Every line is a shortcut into the table. Press `o` to open it again.
- Visits, downloads, searches, typed URLs, bookmarks, and form entries on one time-sorted table.
- An **Activity over time** chart. Drag across it to show only that window.
- A **How we got here** view on every row that traces the redirect and link chain that led to the page or download, with the time between steps.
- Nearby history around a download, file type, saved path, and file hash.
- UTC or local time, compact or comfortable density, and a layout that works on a phone.

**Find things**
- Search across URLs and titles, or use `host:example.com`.
- Filter by date range, event type, notes, and pages seen only once.
- Command palette and keyboard shortcuts: `/` focuses search, `[` and `]` change pages, `Esc` clears filters.

**Hunt**
- **Match IOCs.** Paste domains, IPs, URLs, or file hashes (MD5, SHA-1, SHA-256), or import a STIX bundle, and highlight the rows that match.
- **Look up** a host, URL, or file hash in VirusTotal, URLScan, urlquery, Hybrid Analysis, Shodan, Browserling, or AbuseIPDB (IP hosts). Nothing is sent until you click, and each choice opens in a new tab.

<p align="center">
  <img src="docs/readme/desktop-3-expanded.png" alt="An expanded download row showing the chain of pages that led to it, the saved path, and the file hash" width="900">
</p>

**Add more evidence**
- After loading history, use **Add another file** to bring in saved logins, cookies, form history, and extension lists. Passwords and cookie values are never read. Backtrack shows the site, the name, and the dates.

**Keep your work**
- Pin rows, add tags, and write notes. They are keyed to the event, so they survive a re-import.
- Save an investigation as a small JSON file (notes, IOC list, filters), or as a `.wvi` file that also holds the history and reopens without the original file.
- Save sessions in your browser and reopen them from the start page or the Sessions page.
- Export results to CSV, JSON, XLSX or SQLite. Each row carries its timestamp warnings, pin, tags, note and the page chain that led to it. CSV export neutralizes spreadsheet formulas; XLSX cells are plain text.

## Supported files

| Browser | History file |
| --- | --- |
| Chrome, Edge, Brave, Opera, Vivaldi | `History` |
| Firefox | `places.sqlite` |
| Safari | `History.db` |

Extra artifacts, added after the history is loaded:

| Artifact | Chrome and Edge | Firefox |
| --- | --- | --- |
| Saved logins (names only) | `Login Data` | |
| Cookies (names only) | `Cookies` | `cookies.sqlite` |
| Form history | `Web Data` | `formhistory.sqlite` |
| Extensions | `Secure Preferences` | `extensions.json` |

Close the browser before copying a file, or the copy may be locked or incomplete. The in-app **Getting started** page (`/getting-started`) lists where each file lives on Windows, macOS, and Linux.

## Quick start

1. Close your browser and copy its history file (see above) somewhere easy.
2. Open [backtrack.websec.tools](https://backtrack.websec.tools) and drop the file on the page. No file handy? Choose **Load a sample** and pick a whole Chrome profile or a single history file.
3. Search, filter, expand rows, and pin or note what matters.

<table>
  <tr>
    <td><img src="docs/readme/mobile-1-landing.png" alt="Backtrack start page on a phone" width="260"></td>
    <td><img src="docs/readme/mobile-2-viewer.png" alt="Backtrack viewer on a phone" width="260"></td>
    <td><img src="docs/readme/mobile-3-expanded.png" alt="An expanded download on a phone" width="260"></td>
  </tr>
</table>

## Samples

[`samples/`](samples) holds synthetic history files for Chrome, Edge, Firefox, and Safari, plus matching artifact files. They are generated from a fixed story and contain nothing from a real profile. See [samples/README.md](samples/README.md).

## Development

Requires Node.js and npm.

```bash
git clone https://github.com/bowenaguero/backtrack.git
cd backtrack
npm install
npm run dev      # builds the workers, then starts http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run build` | Production build (builds the workers first) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test:run` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run generate:samples` | Regenerate the synthetic sample files |

For large-history benchmarking, see `scripts/generate-large-history.mjs` and `scripts/bench-large-history.mjs`.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router), React 19, TypeScript in `strict` mode
- [Tailwind CSS](https://tailwindcss.com) v4, [shadcn/ui](https://ui.shadcn.com), Radix, [cmdk](https://cmdk.paco.me), lucide-react
- [sql.js](https://github.com/sql-js/sql.js) (SQLite compiled to WebAssembly) in Web Workers
- [Dexie](https://dexie.org) on IndexedDB for history, the column index, annotations, and saved sessions
- Vitest and Playwright for tests

## Project layout

```
app/                  Pages: start page, viewer, sessions
components/           history viewer, file upload, sessions, UI primitives
lib/browser-parser/   SQL queries and normalization, shared by main thread and workers
lib/ioc/              IOC parsing, matching, and STIX import
workers/              Parser and query Web Workers
samples/              Synthetic history and artifact files
```

## Privacy

Backtrack parses files locally and makes no network request with your data. Hosted analytics only count page views. Lookup links open third-party sites in a new tab only when you click them, and what you send there is the host, URL, or hash you chose.
