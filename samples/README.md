# Sample history files

Every file in this folder is synthetic. The rows were written by [`scripts/generate-samples.mjs`](../scripts/generate-samples.mjs) from a fixed story. They are not copies of anyone's browser profile.

The story covers about three weeks, ending 20 January 2026. It includes ordinary reference sites, a lookalike invoice page on `example.com`, a downloaded archive, and two searches. Profile paths use the placeholder account `analyst`.

| File | Browser the parser reports | What it contains |
| --- | --- | --- |
| [chrome-history.db](chrome-history.db) | Chrome | Visits, downloads, `downloads_url_chains`, `keyword_search_terms`, and `content_annotations` |
| [edge-history.db](edge-history.db) | Edge | The same Chromium tables, with `edge://` pages so the file is labeled Edge |
| [firefox-places.sqlite](firefox-places.sqlite) | Firefox | Places, visits, bookmarks, an autofill entry, origins, and download annotations |
| [safari-history.db](safari-history.db) | Safari | `history_items` and `history_visits` |

The **Load a sample** menu offers a whole Chrome profile (the history plus the files in `artifacts/`, laid out like a profile folder) and each history file below. The other files can be dropped on the upload box, or downloaded from the links above.

Regenerate them with:

```bash
node scripts/generate-samples.mjs
```

The script refuses to write a file that contains an email address, an IP address, or a token-shaped secret. `lib/sample-scan.test.js` checks the committed files the same way.

## Whole profiles

`samples/profiles/` holds whole profile folders laid out the way each browser keeps them on disk (Chrome, Edge, Firefox, Safari), for testing the folder upload. Drop one on the upload box.

```bash
npm run generate:profiles
```

This runs the sample generator first and then copies its files into the folder layouts, so a browser schema change is made once in `scripts/generate-samples.mjs` and regenerated. Layouts live in `scripts/generate-profiles.mjs`.
