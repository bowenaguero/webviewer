# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Incident responders examining a browser history export. They are looking for what was visited, downloaded, or searched, and they need the answer to stay readable while they pivot.

## Product Purpose

Webviewer reads a browser history file in the browser and shows the visits so a responder can search, filter, and pivot. Success is a first page and a search that stay fast, and a parse that never leaves the machine.

## Positioning

The file is parsed locally with sql.js in a worker and stored in IndexedDB. A neighboring viewer that uploads the history to a server cannot make this claim.

## Operating Context

The responder drops a History, places.sqlite, or History.db file on the upload page, then works in the viewer. Search, filters, and the result count stay in the URL. Parsing does not make a network request.

## Capabilities and Constraints

- Routes: the upload page and the viewer.
- The result count leads. Matches are a gold mark.
- Buttons carry an icon and a specific label. Icon-only controls are close, the row menu, pagination, and copy on a labeled field, each with a tooltip and an accessible name.
- Close is an X at the top-right of every sheet and dialog.
- Red marks a destructive action. A filled red button is only the confirm step.
- On a phone, row detail and filters are modal bottom sheets. A sheet does not open another menu.
- Motion respects prefers-reduced-motion.
- Stack already in the repo: Next.js 16.5 App Router (JavaScript), React 19, Tailwind v4, shadcn/ui, lucide-react, cmdk, Dexie, Vitest, Playwright, Vercel.

## Brand Commitments

The name is Viewer. The interface is dark, set in Geist Sans, with Geist Mono for times, URLs, and paths. The owner made the rules in Capabilities and Constraints binding. No logo file, palette spec, or marketing voice was supplied beyond that.

## Evidence on Hand

Synthetic history databases live in `samples/`. Do not invent customers, quotes, or case studies.

## Product Principles

- The parse stays on the machine.
- The count and the match come before chrome.
- A control says what it does.
- Destructive actions stay quiet until the confirm step.
- The interface stays fast and plain enough to read during an investigation.
