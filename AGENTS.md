# Agent instructions

## Project intent

This project creates an independent, privacy-first annual viewing recap for users of alternative YouTube clients such as NewPipe and PipePipe. Consult [DESIGN.md](./DESIGN.md) before changing product behavior, data handling, analytics, or the recap experience.

## Working principles

- Make focused changes that support the product goals in `DESIGN.md`; do not add unrelated features or dependencies.
- Inspect existing code and follow its established structure, naming, formatting, and test conventions before editing.
- Keep import parsing, normalization, analytics, and presentation separate. Prefer deterministic, testable analytics functions.
- Treat missing, incomplete, or uncertain history as unknown. Do not invent watch time, timestamps, categories, or viewing events.
- Keep imported history on-device. Do not add telemetry, network calls, account sign-in, cloud storage, or third-party enrichment for viewing data without explicit product approval.
- Never log or include real viewing history, titles, channel names, video IDs, timestamps, or credentials in fixtures, screenshots, test output, or documentation.
- Use synthetic data for tests and examples. Keep supported format claims tied to verified exports and document limitations.
- Use original project branding and artwork; do not present this as an official YouTube, NewPipe, or PipePipe product.
- Make sharing/export a deliberate user action and avoid exposing more history than the user selected.
- Preserve accessibility: semantic controls, keyboard navigation, readable contrast, and reduced-motion support for animated experiences.

## Implementation and validation

- Before adding an importer, verify the expected export structure and add small synthetic fixtures for valid, partial, and malformed input.
- Test boundary cases for metrics, including empty data, repeated events, missing fields, date boundaries, and timezone handling where relevant.
- When a metric changes, update its definition in `DESIGN.md` or the related user-facing help text.
- Run the narrowest relevant tests, type checks, and lint checks available in the repository. Report checks that could not be run.
- Do not silently swallow parse or storage errors. Return actionable errors or warnings using the project's established error-handling pattern.
- Avoid broad refactors and unrelated formatting changes.

## Before finishing

- Summarize the behavior changed and any assumptions.
- List the validation commands run and their outcomes.
- Call out unsupported formats, privacy implications, or known limitations introduced by the change.
