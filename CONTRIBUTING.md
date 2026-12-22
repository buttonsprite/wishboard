# Building Wishboard

To choose a template, open `assets/wishboard.html` or run the bundled commands in the README with Node.js 20+. No installation is required for these.

For development, use Node.js 22.13+ or 24, npm and Python 3.10+. Install Chromium for Playwright or set `CHROME_PATH` to a compatible executable. From the repository root run:

```sh
npm ci
npm run build
npm test
npm run test:ui
node tests/preview.mjs
node tests/choices.mjs
python3 scripts/release.py
npm run test:release
```

Use `npm run dev` for local iteration. The dev export uses the latest built HTML, so rebuild after changes. The browser tests use Playwright Core. Set `CHROME_PATH` if the locally installed Chromium cannot be found. The SQLite test requires the sqlite3 CLI. UI tests use synthetic data and do not need GitHub credentials.

## Structure

- `src/windows.js` checks calendar coverage. `src/insights.js` analyzes the saved metric. `src/Reading.jsx` displays that same analysis. `src/share.js` builds the static summary from aggregate values only.
- `src/series.js` publishes a successful local revision through current.json. Test append, replay, partial inputs and exports with `tests/agent.test.mjs` and `tests/reading.mjs`. Keep runs and test data out of distribution archives.
- `src/choices.js` builds the same-data comparison and resolves explicit style and format choices. Run `node tests/choices.mjs --assets` after any changes that affect demo previews. The same test also covers the weekly examples. `npm run build` produces `docs/weekly.html`, `docs/share.html` and `examples/weekly.md` from the built-in demo store. The build also generates all four themed sets under docs/demo from demoPreview. Keep the published links stable. Use only synthetic data for Pages and README screenshots.
- `src/TemplateGallery.jsx` is the public picker. `src/templates.js` validates the data-free handoff, binds fields, and supplies `docs/templates.json` to agents. Test all five layouts, the 36 themes, and clipboard round trips.
- `src/import.js`, `src/data.js` and `src/summaries.js` implement table parsing, aggregation and report text. Keep calculations consistent between the UI and CLI.
- `src/main.jsx`, `src/Dialogs.jsx`, `src/Explorer.jsx`, `src/viz.jsx`, `src/Palette.jsx` and `src/style.css` render the editor, choices and charts.
- `src/cli.js`, `src/report.js` and `src/github-source.js` implement the CLI. GitHub traffic is an optional, read-only source. Unit tests substitute local fixtures.
- `npm run build` regenerates the self-contained app, Pages entry, sample files, catalog, notices and CLI bundles. Run `node tests/preview.mjs --assets` only when updating the icon and README screenshots. Check that all screenshots use the demo store.
- `python3 scripts/release.py` writes the public packages to `release/`. The source archive and local skill export are outside the Git tree only when explicitly requested with `--local`. Publish only the files intended for a public release. Check the archive contents and checksums first.

Keep untrusted spreadsheets, credentials, personal paths, generated work reports, raw analytics and non-demo HTML outside version control. When changing a skill entry, exercise both a source-free first prompt and one with a file already attached. Check that the latter skips the source question.

## Platform checks

`npm run release` builds the single-file command and an offline npm tarball alongside the Skill archives. `npm run test:release` tests both from isolated folders without fetching dependencies. The WorkBuddy ZIP has its own frontmatter, scripts and four local images. If the official SkillHub CLI is installed, use `skillhub publish release/wishboard-workbuddy.zip --dry-run --json` to check the publish metadata.

`platforms/doubao/plugin` holds the source manifests. The packaging script adds the real icon, references and sample files. Keep the generated project separate from the developer workspace. Never commit credentials, platform resource IDs or pending review data. The two browser recordings are made from synthetic data using `node scripts/record-demo.mjs workbuddy` and `node scripts/record-demo.mjs doubao` with Playwright video support and FFmpeg available. Their output stays in work/v08/media.
