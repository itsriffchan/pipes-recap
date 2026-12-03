# ___pipe recap

An independent, privacy-first viewing recap for alternative video clients. Not affiliated with or endorsed by YouTube, NewPipe, or PipePipe.

> **Status: early implementation.** Local NewPipe schema 9 and PipePipe schema 901/902 import, analytics, review, and selected-card export are implemented. Formats are verified against released source definitions and synthetic fixtures, **not yet actual Android-exported backups**. This is not a finished annual recap product.

## Run locally

Open [index.html](./index.html) in a modern browser with WebAssembly enabled. No install, build step, server, account, or internet connection is required. All runtime libraries are included locally.

1. Choose/drop a NewPipe or PipePipe ZIP backup, or its extracted `newpipe.db`. Use **Export database** in your app's backup settings (NewPipe: **Settings → Backup and restore**). Settings-only and subscriptions exports do not contain history.
2. Review the source, usable video/play counts, retained last-seen dates, and import notes.
3. Select **Generate recap** to explore Overview, Last seen, Channels, and Repeats. Cards without usable dates or channel identities are omitted.
4. Optionally select **Save a card**, choose the aggregate totals to include, review the preview, and save an SVG locally.
5. Use **Clear data** to remove imported/generated state, or **Choose another file** to replace it.

**Load sample data** follows the same review/analytics flow using fictional normalized records. It produces 12 retained plays, five unique video URLs, three channel groups, and three repeat-watch videos.

The compact workspace keeps import on the left and output on the right; narrow/zoomed screens scroll naturally. The default dark red theme has warm white buttons. The **Dark mode** toggle switches to light mode without losing the recap or selections. Theme choice lasts until refresh. Keyboard tabs support left/right arrows, Home, and End; dialogs close with Escape. Motion respects reduced-motion preferences.

## Supported data and honest limits

- **Supported profiles:** NewPipe SQLite **schema 9** (source-verified against **v0.29.2**) and PipePipe **schemas 901/902** (definitions shipped with **v5.6.2**, pinned client commit `bd446b967f91cc71d32bf66ddc1f436666144735`). PipePipe v5.6.2 actively uses schema 902; the 901 definition is retained in that source tree. Review detects and labels the schema from database metadata and validates required tables/columns, including `is_paid` for PipePipe. This is format compatibility, not authenticated app-origin detection.
- **Inputs:** original single-part ZIP with one root `newpipe.db`, or a complete/checkpointed extracted database. Settings files are ignored, including legacy Java-serialized settings. Only YouTube service ID 0 is included; other services are counted in exclusion notes.
- **Limits:** 32 MiB input, 64 MiB expanded database, 100,000 history rows, 1,000 ZIP entries. Oversize inputs fail instead of silently truncating data. Processing runs on the main browser thread and can briefly pause on large files.
- **Unsupported:** other/older schema versions, PipePipe X, subscriptions/settings JSON, Google Takeout, encrypted database entries, ZIP64/split archives, nested/duplicate database entries, and live WAL files packaged with the database. A standalone `.db` cannot reveal whether an external journal was omitted: export through the source app rather than copying its live database. Bilibili, Niconico, and other non-YouTube services are excluded with counted notes.

Both verified formats update a video's latest access date while accumulating play counts. They do not retain a timestamp for every play. Consequently:

| Insight | Meaning |
| --- | --- |
| Recorded plays | Sum of valid positive retained counts, including repeats; **not an annual total** or proof of completed viewing |
| Unique videos | Distinct retained YouTube URLs with positive counts |
| Channel groups | Uploader URL, or normalized uploader name when URL is missing; names can overlap |
| Top channel groups | Known groups ranked by retained plays; unknown-channel plays remain in the overall total |
| Repeat-watch videos | Distinct video URLs with more than one retained play |
| Last seen | One point per video at its latest retained UTC date; **not views per month** |

The Last seen year selector changes that chart only. Monthly zeros and earliest/latest retained dates do not establish viewing gaps or complete coverage. Unknown dates remain unknown. Zero-play marked-as-watched rows and malformed rows are excluded with notes. Watch hours, completion rates, topics/personality labels, and annual viewing totals are not inferred.

## Privacy

File contents are read only after selection/drop, in memory on your device. No telemetry, network enrichment, remote fonts, accounts, browser storage, or backend. The page's content security policy blocks network connections. Imported text is escaped; filenames, raw records, and dependency errors are never logged or shown in diagnostics.

Raw database bytes, settings, search history, subscriptions, thumbnails, and playlists are not retained for the recap. The SQLite handle is closed after reading the required history fields. **Clear data** clears app-managed import/recap state and object URLs and invalidates pending reads. Browser memory reclamation is not guaranteed forensic erasure. Saved files remain under your control.

SVG export contains only checked aggregate counts and scope/sample labels. It excludes video/channel names, URLs, and individual dates. Saving requires an explicit action after preview; nothing is published.

## Development and validation

Node.js 24 was used for development. Install the pinned development/test dependencies with:

```sh
npm ci --ignore-scripts
npm test
npm run check
```

- `npm test`: Node tests using synthetic valid, partial, and malformed fixtures for both clients; SQLite/ZIP validation, schema detection, limits, deduplication, retained count definitions, UTC boundaries, unknown data, deterministic rankings, safe export, and DOM integration.
- DOM tests load the actual browser scripts, including embedded SQLite WebAssembly, with network access blocked. They cover file → review → generation → clear, sample flow, stale asynchronous reads, escaping, omitted cards, year selection, and theme/selected-only exports. They do **not** replace a browser rendering/accessibility audit.
- `npm run check`: JavaScript syntax, local assets, unique HTML IDs, vendor hashes, and application network/logging/storage checks. There is no separate TypeScript or lint configuration.
- `npm run vendor`: reproduce checked-in runtime libraries/licenses and hashes from the lockfile-installed packages. Runtime dependencies: sql.js 1.17.0 (embedded WASM) and fflate 0.8.3. linkedom is development-only. No library is downloaded when the site runs.

No real viewing history belongs in fixtures, logs, screenshots, or commits. A real-export compatibility check and visual browser verification remain outstanding. See [AGENTS.md](./AGENTS.md), [DESIGN.md](./DESIGN.md), and [GOALS.md](./GOALS.md).

## Format references

Implementation references use NewPipe v0.29.2: [export structure](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/settings/export/ImportExportManager.kt), [database schema](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/schemas/org.schabi.newpipe.database.AppDatabase/9.json), [history updates](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/local/history/HistoryRecordManager.kt), [statistics query](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/database/history/dao/StreamHistoryDAO.kt), and [timestamp conversion](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/database/Converters.kt).

PipePipe profiles use the client commit pinned by [v5.6.2](https://github.com/InfinityLoop1308/PipePipe/releases/tag/v5.6.2): [export structure](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/settings/ContentSettingsManager.kt), [schema 901](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/schemas/org.schabi.newpipe.database.AppDatabase/901.json), [schema 902](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/schemas/org.schabi.newpipe.database.AppDatabase/902.json), and [history recording](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/local/history/HistoryRecordManager.java).
