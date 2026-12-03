# Design: `___pipe recap`

## Summary

The site name is `___pipe recap`: exactly three leading underscores, lowercase, and a space before `recap`. Use this literal name for the centered wordmark, page title, and exported cards. The static demo and documentation use this name.

Build a private viewing recap for people who watch YouTube through alternative clients such as NewPipe and PipePipe. The initial formats summarize retained NewPipe and PipePipe history. A true annual recap requires separately dated playback events, which neither verified format preserves for every play.

Center the project logo/name above a two-column layout: a local file-import container on the left and recap output on the right. Use a soft red-and-white theme, with personality coming from typography, spacing, and restrained visual details. The browser implementation reads NewPipe schema 9 or PipePipe schema 901/902 ZIP/databases locally, presents an import review, and generates supported insights in place. The sample action uses synthetic normalized records and the same analytics. The previous scrolling overview and fabricated annual aggregates are removed.

This is an independent project. It is not affiliated with or endorsed by YouTube, NewPipe, or PipePipe, and it must not imply that its analytics come from YouTube unless the user imported data from an official YouTube export.

## Product principles

1. **User-owned data:** Process history locally by default. Never upload a user's history unless a future feature explicitly requires it and obtains informed consent.
2. **Honest analytics:** Show where data came from, which dates it covers, and what is missing. Do not present estimates as exact facts.
3. **Useful insights:** Make each statistic understandable and personal through clear labels and compact visuals. Keep the main task prominent and remove promotional filler.
4. **Accessible and calm:** Keep text readable, respect reduced-motion preferences, and provide keyboard and screen-reader access.
5. **Format resilience:** Support documented export formats through small, independently testable importers. Do not depend on private APIs or scrape account data.

## Goals

- Import a user's watch-history export from supported alternative YouTube apps.
- Offer a compact recap in the same workspace as the file importer, using navigable cards when needed to keep the output manageable. Label its scope honestly; retained-history totals are not annual totals.
- Present transparent metrics such as total watched items, most-watched channels, recurring topics inferred from metadata, and activity over time.
- Let users select a year or date range when the source data supports it.
- Allow users to export or share recap cards without exposing their full history.

## Non-goals

- Reproducing YouTube's proprietary recommendation, ranking, or personalization systems.
- Signing into YouTube, retrieving private account data, or bypassing app/API restrictions.
- Claiming watch duration when the imported history does not contain reliable duration or playback data.
- Sending viewing history to a server for analytics, advertising, or model training.
- Copying YouTube branding, artwork, or exact Recap layouts. Use original names and visual assets.

## User experience

### Page layout

- **Centered header:** Place the original project logo and `___pipe recap` wordmark at the horizontal center of the page. Any secondary controls must not shift the branding off-center. Keep the header small, without a separate marketing navigation bar.
- **Left: import container.** Provide one obvious file-selection action and an optional drag-and-drop area backed by the same accessible file input. Include a short local-processing explanation and verified format guidance. After selection, use this same container for validation results, source/coverage information, period selection, and replace/clear actions.
- **Right: output container.** Before a valid import, show only a quiet placeholder explaining that the recap will appear here. Populate it after successful validation and period selection. Do not show invented results while waiting for a file. For a static preview, use explicitly labeled dummy data.
- **One workspace:** Keep import and output on one page. The primary desktop experience should fit within a typical browser viewport, with the output appearing in place after import rather than below a landing page. Use compact summaries, disclosure controls for detail, and in-place navigation between recap cards instead of stacking every insight vertically.
- **Responsive behavior:** On narrow screens, stack import above output and allow natural vertical scrolling. Small windows, zoom, long warnings, and expanded details may also require scrolling. Do not clip content or force a fixed-height layout to satisfy the desktop fit goal.
- **Essential information:** Keep actionable errors, coverage gaps, privacy information, and metric definitions available. Minimalism should reduce decoration and repetition without hiding information needed to interpret the recap.

### Main flow

1. **Start:** Show centered branding, the file-import container on the left, and the empty output container on the right. Explain local processing and verified input formats concisely beside the file action.
2. **Import:** Let the user choose a local file, identify its format, validate it, and show a concise preview in the import container. The user-facing idea of an "upload" means reading the file on-device, not transferring it to a server. Keep validation errors beside the file action and leave output empty when no valid result is available.
3. **Review scope:** Show source format, usable video/play totals, retained last-seen date range in UTC, and warnings. Both supported formats have cumulative counts covering retained history. A year selector affects only the last-seen chart; it does not filter cumulative play counts. Offer true annual/date-range filtering only for a future source with event timestamps.
4. **Generate recap:** Calculate supported metrics and reveal the recap in the right-hand output container, on the same page. Use a compact first summary and navigate further insights in place.
5. **Explore and share:** Let the user navigate insights, inspect metric definitions, optionally hide sensitive cards, and preview/export selected cards. A separate full-screen story is not required for the core experience.
6. **Clear data:** Provide a straightforward way to remove imported data and generated results, returning the workspace to its initial empty state.

### Recap card sequence

When several insights are available, present them as a short sequence inside the output container. Show one card at a time with compact previous/next controls and a position indicator; do not require scrolling through a long stack of cards. Use direct descriptive headings rather than quotes or promotional slogans. For example:

1. History overview: retained recorded plays, unique video URLs, and known channel groups.
2. Last seen: videos grouped by their latest retained access month, with a UTC year selector. This is not a monthly watch-activity chart. Omit if no dates are usable.
3. Top channel groups: ranked by retained recorded plays. Omit if every channel identity is unknown.
4. Repeat watches: count of videos with more than one retained play, and up to three such videos ranked by their count.
5. Your discovery mix: category or topic distribution only when metadata supports it; label any classification as inferred.
6. Your late-night / peak-time patterns: only when local timestamps and timezone handling are reliable.
7. A compact summary with user-selected highlights and an export/share action.

Cards must be omitted rather than fabricated when the imported data cannot support them. The user should be able to skip cards and understand how each metric is calculated. Keep explanations in accessible disclosures or a focused detail view so the default output remains concise.

## Data sources and import

### Initial source strategy

Begin with file-based imports, not account connections. Prioritize export formats that users can obtain through the supported apps and document each tested app/version and export path in the product's help text.

### Implemented importer: NewPipe schema 9

The initial adapter is source-verified against **NewPipe v0.29.2**, with valid, partial, and malformed synthetic fixtures. An actual Android-exported backup has not yet been tested; compatibility claims remain experimental. Export path: **Settings → Backup and restore → Export database**.

- Accept a standard single-part ZIP containing one root-level `newpipe.db`, or an extracted SQLite database with `PRAGMA user_version = 9` and the required history/stream columns. Ignore settings files entirely, including legacy serialized settings. [Export implementation](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/settings/export/ImportExportManager.kt), [backup filenames](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/settings/export/BackupFileLocator.kt).
- Read `stream_history` joined to `streams`. Required fields are stream identifiers, service ID, URL, title/uploader columns, access date, and repeat count; absent `uploader_url` falls back to name grouping with a warning. [Schema 9](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/schemas/org.schabi.newpipe.database.AppDatabase/9.json).
- Include YouTube (`service_id = 0`) only. Report excluded non-YouTube rows. [Service registry](https://github.com/TeamNewPipe/NewPipeExtractor/blob/master/extractor/src/main/java/org/schabi/newpipe/extractor/ServiceList.java).
- Treat `repeat_count` as a retained play count, not a count of extra replays. NewPipe increments it while replacing the latest access date; marking a video watched can create a zero-play row. Exclude zero-play rows from playback metrics and report them. [History recording](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/local/history/HistoryRecordManager.kt).
- Aggregate retained rows per video URL by summing positive play counts and taking the latest known access date. This matches NewPipe's sum/latest statistics approach; it does not reconstruct earlier play times. [Statistics query](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/database/history/dao/StreamHistoryDAO.kt).
- Timestamps are UTC epoch milliseconds, not seconds or guessed device-local times. Invalid/missing dates remain unknown; if any row for a video has an unknown date, omit that video's last-seen point rather than claiming an older known date is latest. [Timestamp converters](https://github.com/TeamNewPipe/NewPipe/blob/v0.29.2/app/src/main/java/org/schabi/newpipe/database/Converters.kt).
- Limits: 32 MiB selected file, 64 MiB expanded database, 100,000 history rows, and 1,000 ZIP entries. Validate ZIP structure, compression, expanded size and CRC; check SQLite integrity and schema before normalization. Refuse oversize imports rather than silently truncate them. SQLite work is synchronous and may briefly pause the UI on large imports.
- Unsupported: schema versions outside the explicit NewPipe/PipePipe profiles, PipePipe X, subscriptions/settings-only JSON, encrypted database entries, ZIP64/split archives, nested/duplicate database entries, and nonempty database WAL files packaged alongside a database. Direct `.db` input must be a complete/checkpointed copy; a missing external journal cannot be detected from the database alone.

### Implemented compatibility profiles: PipePipe schemas 901 and 902

The shared reader also supports **PipePipe schemas 901 and 902**, source-verified against the definitions shipped with **PipePipe v5.6.2**. That release pins PipePipeClient commit `bd446b967f91cc71d32bf66ddc1f436666144735`; its active database version is 902, and its source tree also retains the 901 schema. These profiles have synthetic valid, partial, malformed, and empty fixture coverage. Actual Android-exported backup compatibility is still unverified. Older/other schema numbers and PipePipe X are not implicitly supported.

- PipePipe's full ZIP uses the same root `newpipe.db` plus `newpipe.settings` and `preferences.json`. Use **Export database** in PipePipe's backup settings, not its settings-only/subscriptions export. Only the database entry is decompressed. [PipePipe export implementation](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/settings/ContentSettingsManager.kt), [backup controls](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/settings/BackupSettingsFragment.java).
- Detect the format from `PRAGMA user_version` and validate required tables/columns. PipePipe profiles additionally require the `streams.is_paid` column present in the source definitions; its value is not used in recap metrics. Show `PipePipe schema 901` or `PipePipe schema 902` in review. Filenames and schema numbers alone are not authenticated proof of app origin. [Schema 901](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/schemas/org.schabi.newpipe.database.AppDatabase/901.json), [schema 902](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/schemas/org.schabi.newpipe.database.AppDatabase/902.json).
- The required history columns and cumulative-play semantics match the NewPipe adapter. PipePipe replaces the latest access timestamp and increments the count; its statistics query sums retained rows. Reuse normalization, UTC last-seen handling, analytics, import limits, and selected-only export. Do not reinterpret its date-filtered statistics query as evidence of per-play timestamps. [History updates](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/local/history/HistoryRecordManager.java), [statistics query](https://github.com/InfinityLoop1308/PipePipeClient/blob/bd446b967f91cc71d32bf66ddc1f436666144735/app/src/main/java/org/schabi/newpipe/database/history/dao/StreamHistoryDAO.java).
- Keep YouTube service ID 0 only. Bilibili (5), Niconico (6), and plugin/other services are excluded and counted in the import notes. This is backup compatibility for YouTube recaps, not support for every service available in PipePipe. [Released extractor service registry](https://github.com/InfinityLoop1308/PipePipeExtractor/blob/60fbf00ea3e4bad4570b1788195008f73d46d0e6/extractor/src/main/java/org/schabi/newpipe/extractor/ServiceList.java).
- No extra dependencies, settings deserialization, network calls, persistence, or external conversion step are introduced. Both clients share the same bounded ZIP/SQLite reader in `src/import-newpipe.js`.

Adapters must preserve whether data represents individual events or cumulative records. The current normalized model is:

```text
HistoryItem
- id: source service ID + retained video URL
- title: optional
- channelKey: optional uploader URL, otherwise normalized uploader name
- channelName: optional display name
- plays: positive safe integer, accumulated across retained rows
- lastSeen: optional UTC epoch-millisecond timestamp

ImportResult
- items: normalized HistoryItem records
- source, schemaVersion, sample: source/fixture labels
- rowCount: input history row count
- warnings: fixed messages with numeric counts, never raw record snippets
```

Deduplicate identical rows only when the source `(stream_id, access_date)` key is valid and identical; conflicting counts at the same key reject the import. Different retained dates are separate count-bearing rows. Reject missing identifiers/URLs and missing, negative, fractional, or unsafe counts with row warnings. Never expand cumulative counts into invented events. Unknown metadata does not erase known play counts. Unknown channels remain separate from named groups.

Preserve unknown fields only when needed for forward-compatible parsing, and do not retain raw input longer than needed to generate the recap unless the user chooses to save it. A missing field is unknown, not zero.

### Import requirements

- Validate file size, encoding, structure, and required fields before analysis.
- Report malformed records and skipped rows in a useful summary; do not silently discard the whole import.
- Keep parsing deterministic and offline.
- Normalize timestamps carefully. Preserve timezone/offset information when present; never guess a timezone without telling the user.
- Deduplicate only when there is a reliable key. Avoid merging two legitimate repeat watches based only on title and approximate time.
- Keep importer fixtures representative but free of real personal viewing histories.
- Do not fetch video pages or enrich records from third-party services as part of import.

## Metrics and definitions

Metrics should have written definitions close to their implementation and be tested against hand-verifiable fixtures.

- **Recorded plays (NewPipe/PipePipe):** Sum of positive safe-integer counts from valid retained YouTube rows, after reliable-key deduplication. This is neither an annual total nor proof of completed views. Skipped rows are reported; counts describe usable retained records only.
- **Unique videos (NewPipe/PipePipe):** Count of distinct retained YouTube video URLs with positive play counts. Never match by title or count cached playlist-only streams as watched.
- **Channel groups:** Group by uploader URL where available; otherwise by NFKC-normalized, control-stripped, trimmed, case-insensitive uploader name. Display names may be shortened without shortening the grouping key. Name-based groups may overlap; disclose the fallback. Unknown channel identities do not contribute to the group count, but their plays remain in the overall total and are disclosed separately.
- **Top channel groups:** Sum retained recorded plays within each known group, ranked descending with deterministic name/key tie breaks. Show up to five groups. Bar lengths are relative to the top group, not shares of total plays.
- **Repeat-watch videos:** Number of distinct video URLs whose summed retained count exceeds one. Repeated titles are not evidence of the same video. The top repeat list shows up to three titles with their retained counts.
- **Last-seen chart:** Count each eligible video once in the UTC month/year of its latest retained access date. A year selector filters this chart only. Zero bars mean no latest records for that month, not zero watching. Omit the chart when dates are unavailable; do not treat the earliest/latest retained dates as complete coverage.
- **Viewing time:** Show only when reliable per-event playback duration is supplied. Do not multiply video length by view count or infer watch time from history rows.
- **Activity patterns:** Use only valid timestamps and disclose timezone assumptions. Incomplete history can distort peak-time results.
- **Topics/categories:** Mark as inferred and identify the method. Prefer metadata-based grouping before adding any classifier.

Every card should be traceable to its underlying records and provide a short "How this is calculated" explanation.

## Architecture

Keep the first implementation small and separable:

- **Import profiles (`src/import-newpipe.js`):** Read ZIP/SQLite, detect NewPipe 9 or PipePipe 901/902, and validate source structure without retaining unrelated settings or raw database data.
- **Normalization (`src/normalize.js`):** Produce cumulative history items and counted warnings, preserving unknown metadata and date uncertainty.
- **Analytics (`src/analytics.js`):** Pure functions over normalized history items. Return retained-history totals, stable rankings, repeats, and UTC last-seen distributions. Use a separate event-based model if an event-complete source is added later.
- **Recap presentation:** Render metric results within the output container, with in-place card navigation as needed; cards should not parse source files or perform hidden calculations.
- **Export (`src/export-card.js`):** Render a user-previewed SVG containing only selected aggregate counts, an honest retained-history scope, and a sample label when applicable. Never include titles, channel names, source URLs, or individual dates in this initial export.

The app remains a static HTML/CSS/JavaScript site that opens directly from disk. Pinned, locally vendored sql.js (embedded WebAssembly) and fflate read SQLite/ZIP without runtime downloads; licenses and SHA-256 hashes are included. No backend or browser persistence is used. A generation token prevents pending file reads from restoring cleared/replaced data. Closing a SQLite database frees its virtual file; raw bytes and normalized rows are not persisted. Clearing removes import state, rendered details, and pending download object URLs. This is app-state deletion, not a claim of forensic memory erasure, and cannot delete files the user already saved.

Prefer local persistence only if needed for a resumable experience. If added, document the storage location, retention behavior, and clear-data path. Do not add a backend, account system, telemetry, or cloud sync without revisiting this design and obtaining explicit user approval.

## Privacy and safety

- Never log titles, channel names, video IDs, timestamps, or raw imported records.
- Avoid sending analytics events that contain viewing-derived values.
- Keep data in the browser/app process and on the user's device by default.
- Request only the file access needed for import; do not ask for broad account credentials.
- Make share/export opt-in and preview the output before saving or sharing.
- Provide deletion of imported and generated data.
- Consider that viewing history may reveal sensitive interests. Make sharing controls prominent and do not automatically publish anything.

## Visual direction

### Color and surfaces

Use a reddish-white theme: warm off-white for the page, white containers, and a muted warm red for primary actions, selected states, and chart emphasis. Aim for the familiarity of a video-oriented product with a softer red than YouTube's saturated brand red. Keep original branding and avoid YouTube logos, exact branded gradients, or copied card artwork.

Starting palette for implementation:

| Role | Color | Use |
| --- | --- | --- |
| Page | `#FAF7F5` | Warm off-white background |
| Surface | `#FFFFFF` | Import and output containers |
| Accent | `#B64E4E` | Muted red buttons and selected/chart states |
| Accent tint | `#F4E3E0` | Subtle emphasis and empty-state details |
| Main text | `#302727` | Headings, metrics, and body text |

These are starting values, not a substitute for checking contrast in the implemented controls, charts, and text. Avoid using pale red for essential text. Distinguish errors with explicit messages and accessible labels, not color alone.

### Inverted red theme preview

The static demo also offers a dark red theme: a muted wine-red page (`#862F38`), slightly lighter red containers (`#923B44`), deeper red recap surfaces, warm white text, and warm white buttons with dark red labels. Apply the palette consistently to charts, empty states, errors, dialogs, and the selected-only SVG export.

For this design preview, open in the red theme and provide a keyboard-accessible **Dark mode** toggle in the header to compare with the light design. Keep the logo/name centered regardless of the toggle. Theme changes preserve loaded sample data, the selected insight, and export selections. Keep the choice in memory only; refreshing returns to the red preview. Print uses light colors for readability. This is a visual demo option, not a change to import or data-retention behavior.

### Minimalism with personality

- Use clear type hierarchy, generous but purposeful spacing, modest corner rounding, subtle borders, and simple charts. Let a few strong numbers and the centered wordmark carry the personality.
- Add playfulness through editorial serif numerals, tactile button shadows, gently angled file/card icons, and a warm paper-like recap surface. Keep these details within the existing controls and containers.
- Use brief, one-shot insight entrances and staggered chart/list reveals after navigation. Keep displayed totals exact throughout; do not animate them through invented intermediate values. Disable these animations and interactive movement when reduced motion is requested. Avoid looping or automatic card changes.
- Keep copy functional: file selection, source/coverage, period, metric labels, explanations, errors, and export actions. Remove quotes, motivational slogans, redundant introductory text, and repeated privacy messaging.
- Remove decorative status dots, stickers, floating ornaments, large hero artwork, and extra promotional sections. If processing feedback is necessary, use a meaningful text status announced accessibly.
- Keep the palette cohesive across the workspace and recap cards, rather than assigning each card a different decorative color theme.
- Keep the independent-project disclosure concise and available without adding a large footer section.
- Motion is optional, restrained, and must respect reduced-motion preferences. Preserve semantic controls, visible focus, keyboard navigation, and readable contrast.

## Quality and acceptance criteria

- A supported sample export imports offline and reports its source and coverage.
- The logo/name is centered independently of secondary controls.
- The desktop layout places file import on the left and recap output on the right, with results appearing in place after a valid import.
- The default desktop workspace avoids a long scrolling landing page; narrow screens, zoom, and expanded content remain usable through natural scrolling.
- The interface uses the soft red-and-white palette and concise functional copy, without decorative status dots, quotes, or promotional sections.
- Invalid files produce actionable errors without crashing or producing a misleading recap.
- Metrics are deterministic and covered by focused tests for empty, partial, duplicated, and timezone-sensitive data.
- Unsupported metrics are omitted with an explanation, not rendered as zero.
- Users can navigate the recap without a pointer and can export only after an explicit action.
- Clearing data removes both imported input and generated results from app-managed storage.
- Documentation lists supported formats and known limitations.

## Delivery order

1. Align the static demo with the centered branding, two-column workspace, and soft red-and-white palette, using clearly labeled synthetic data. Establish a small, realistic normalized-event fixture for subsequent implementation.
2. Implement one documented importer and validation/warning flow.
3. Add pure analytics for views, top channels, and time-based activity.
4. Build in-place recap card navigation and metric explanations within the output container.
5. Add local export/share, privacy controls, and accessibility checks.
6. Add additional importers only when their formats and real-world fixtures can be verified.

## Open decisions

- Which actual NewPipe/PipePipe exports should be used for compatibility checks, and which older schema should be added next?
- Is a native desktop or mobile app needed beyond the current browser-based prototype?
- Should imports be discarded after generating a recap, or should users be able to save them locally?
- Which export/share formats are needed for the first release?
