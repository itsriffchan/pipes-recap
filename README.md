# ___pipe recap

An independent, privacy-first year-in-review for people who watch YouTube through alternative clients such as NewPipe and PipePipe.

The project aims to turn a user's exported viewing history into a short, visual recap inspired by the storytelling of YouTube Recap. It is not affiliated with or endorsed by YouTube, NewPipe, or PipePipe, and it does not reproduce their branding.

> **Project status:** Static visual prototype. A browser demo is available using fictional sample data. Import formats have not been selected or verified; this is not a working history importer.

## Try the visual demo

Open [`index.html`](./index.html) directly in a modern browser. No installation, build step, server, or internet connection is needed.

The demo explores **___pipe recap**, an original visual identity with centered branding and two color themes. It opens in an inverted dark red theme with warm white buttons; use the **Dark mode** toggle in the header to compare with the warm white canvas and muted red accents. On narrow screens the toggle is a half-filled-circle icon. The choice lasts until refresh and does not use browser storage. It includes:

- A compact desktop workspace with file selection on the left and recap output on the right. Narrow screens stack the containers and allow scrolling.
- An empty output state: select **Load sample data** to reveal a fictional 2025 recap. **Clear** returns to the empty state.
- Four insights in place: Overview, Activity, Channels, and Repeats. Use the tabs or previous/next buttons. When a tab has focus, left/right arrow keys, Home, and End navigate the tabs.
- Metric explanations and a readable monthly data table.
- Editorial numerals, tactile buttons, and brief card/chart transitions that respect reduced-motion preferences. Channel bars compare each channel with the top channel; exact counts remain visible.
- **Save a card** opens a preview in the selected theme: choose which sample highlights to include, then deliberately save an SVG image locally. Escape closes the preview.

All counts and creator names are synthetic. Monthly counts sum to the displayed 2,847 recorded views. The period is a fictional complete 2025 calendar year, grouped in UTC; it does not describe anyone's actual viewing history. Figures are prepared display fixtures, not analytics calculated from history.

The demo makes no network requests, loads no external fonts or artwork, and uses no browser storage or telemetry. Choosing or dropping a file displays an unsupported-import notice and clears the recap; file contents and names are never read, displayed, or logged. It does not claim support for NewPipe or PipePipe exports. Watch time and inferred topics are omitted. Saving a card includes only the selected metrics and labels the image as fictional sample data.

## What it aims to do

- Read supported watch-history exports locally on the user's device.
- Create a card-based recap with transparent, understandable metrics.
- Show only insights supported by the imported data; missing information remains unknown.
- Let users choose what to share, with an explicit export action.
- Make clearing imported and generated data straightforward.

Potential insights include recorded views, top channels, repeat watches, and viewing activity over time. Watch time, topics, and other inferred metrics will only be shown when the source data can support them, with limitations clearly explained.

## Privacy by design

- No account sign-in or connection to YouTube is planned.
- Viewing history should remain on-device by default.
- No telemetry or third-party enrichment of viewing data.
- Sharing is opt-in; the app should preview selected recap content before export.
- Imported history and generated results should be removable by the user.

These are design commitments for the eventual importer, not a claim that a finished import application is available. See [DESIGN.md](./DESIGN.md) for detailed behavior and data-handling requirements.

## Planned experience

1. Select a supported history export.
2. Review detected format, coverage, and any import warnings.
3. Choose a year or date range supported by the available timestamps.
4. Explore a sequence of recap cards and metric explanations.
5. Optionally export selected cards.
6. Clear the imported data and recap when finished.

## Development

The static demo uses plain HTML, CSS, and JavaScript without dependencies. `demo-data.js` holds fictional presentation aggregates; `app.js` handles empty/sample states, renders insights, manages in-place navigation, and generates the opt-in SVG card. `styles.css` includes responsive layouts, visible keyboard focus, and reduced-motion support. The favicon and interface icons are original SVG artwork.

With Node.js installed, check JavaScript syntax with:

```sh
node --check app.js
node --check demo-data.js
```

There is no package manager, test runner, type checker, or lint configuration. For a manual browser check, inspect desktop and narrow layouts, load and clear sample data, select/drop a file and verify the limitation notice, tab through controls, navigate all four insights, inspect the monthly data table, open/close dialogs, and save a card after changing its selected highlights. Unchecking every highlight must disable saving. Expanded details and small/zoomed viewports may scroll naturally.

When contributing, read [AGENTS.md](./AGENTS.md) for project-specific implementation and validation guidance, and [GOALS.md](./GOALS.md) for the intended outcomes and scope.

## Documentation

- [DESIGN.md](./DESIGN.md) — product behavior, data model, metrics, privacy, and implementation approach.
- [GOALS.md](./GOALS.md) — outcomes, milestones, and initial-release acceptance criteria.
- [AGENTS.md](./AGENTS.md) — instructions for contributors and coding agents.
