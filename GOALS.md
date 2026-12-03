# Project goals

## Vision

Give people who use alternative YouTube clients a fun, trustworthy way to reflect on their year of watching, without requiring them to hand over their history to a service.

The experience may take inspiration from the narrative pacing and celebratory feel of YouTube Recap, while using original branding, visuals, copy, and analytics.

## User outcomes

Users should be able to:

- Import a supported viewing-history export without signing in or connecting an account.
- Understand which app and export their recap was generated from, what date range it covers, and where the data may be incomplete.
- Discover a small set of useful, personally relevant viewing patterns.
- Understand how each displayed metric was calculated.
- Choose which recap cards to export or share.
- Remove their imported data and generated recap.

## Product goals

### 1. Support reliable file-based imports

- Start with one alternative-client export format that can be verified.
- Document the tested app/version, export path, and known limitations.
- Provide clear errors and warnings for malformed or incomplete files.
- Normalize source records without inventing missing values; preserve whether they represent dated events or cumulative history counts.

### 2. Make analytics honest and testable

- Implement metrics as deterministic functions over normalized records, distinguishing retained-history counts from annual event totals.
- Define each metric and its assumptions in user-facing language.
- Omit metrics that the source data cannot support.
- Test empty, partial, repeated, malformed, and date/time boundary cases.

### 3. Deliver a polished recap

- Present insights in a short, navigable sequence of original story cards.
- Use clear visual hierarchy, concise explanations, and accessible charts.
- Support keyboard navigation, readable contrast, and reduced motion.
- Allow users to skip cards and inspect calculation details.

### 4. Protect sensitive viewing history

- Keep import, analysis, and recap generation on-device by default.
- Avoid telemetry, account credentials, network enrichment, and cloud storage for viewing data.
- Require an explicit action to export or share and let users select content.
- Provide an obvious way to clear app-managed data.

## Initial release acceptance criteria

The first release is ready when:

- At least one real export format has been verified and documented.
- Valid, partial, and malformed synthetic fixtures cover its importer.
- Import and recap generation work offline.
- The recap identifies its source and data coverage, and reports meaningful import warnings.
- Unsupported or uncertain metrics are omitted or explicitly qualified, never represented as exact facts.
- Metric calculations have focused tests and definitions.
- Users can navigate the experience accessibly, preview selected export content, and clear stored data.
- No viewing history or viewing-derived values are sent to a remote service.

## Out of scope

- Recreating YouTube's proprietary recommendation or personalization systems.
- Scraping account pages, bypassing access controls, or depending on undocumented APIs.
- Guessing watch time, timestamps, categories, or viewing events.
- Uploading history, adding telemetry, or implementing cloud sync without explicit product approval.
- Copying YouTube, NewPipe, or PipePipe logos, artwork, or exact visual designs.
- Supporting every alternative client before each format can be verified.

## Milestones

1. Choose the initial target platform and verify one export format.
2. Implement import validation, normalization, and actionable warnings.
3. Add and test a small set of well-supported metrics.
4. Build the recap card flow and metric explanations.
5. Add accessible, user-selected local export and data clearing.
6. Expand format support only as exports are verified and documented.

See [DESIGN.md](./DESIGN.md) for the detailed product and technical direction.
