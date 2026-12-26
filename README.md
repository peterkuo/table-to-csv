# Table to CSV

A simple, offline-ready static web tool for cleaning copied tables and exporting them to UTF-8 BOM CSV (opens cleanly in Windows Excel with zero garbled CJK characters), TSV, Markdown, or JSON.

> Status: `v001 · Beta` — local build and automated verification complete; pending GitHub repository creation & Pages deployment (expected at `https://peterkuo.github.io/table-to-csv/`). Explore other tools in the [Web Apps directory](https://peterkuo.github.io/webApps/).

## Features

- **Universal paste & auto-detection**: paste rich HTML tables (`text/html`, including nested wrapper tables, `colspan`/`rowspan`, and `<br>`), Excel/Google Sheets TSV, RFC 4180 CSV (`,` or `;`), Markdown pipe tables, ASCII/Unicode box tables, or space-aligned PDF/CLI tables.
- **Interactive preview & cleanup**:
  - Toggle column checkboxes directly in the preview header to exclude unwanted fields (with one-click restore).
  - Toggle **Header row**, **Trim spaces** (also cleans NBSP, zero-width chars, and inner line breaks), **Strip thousands `,`** (numeric/currency values only — preserves prose commas like `"Taipei, Taiwan"`), **Skip empty rows**, and **Transpose**.
  - **Clear** supports a 4.5-second **Undo** toast to restore text, options, transpose state, and excluded columns.
- **Exports**:
  - **CSV (UTF-8 BOM)** (`\uFEFF` + RFC 4180 CRLF quoting for Windows Excel compatibility).
  - **Copy TSV** & **Download TSV** for instant pasting into Excel or Google Sheets.
  - **Markdown** (GFM pipe table with escaped pipes and numeric right alignment).
  - **JSON** (array of objects with deduplicated keys when header row is enabled, or array of arrays otherwise).
- **100% local & private**: pasted tables stay in memory only — never written to browser storage and never uploaded anywhere.

## Languages

Beta `v001` provides full **English (`en`)** and **Traditional Chinese (`zh-TW`)** UI translations, with English fallback for tool-specific strings in the other 16 locales. All 18 locales are already provided for shared help/install/update chrome and in `tools/directory-names.json`.

## Page views

Once deployed on the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/table-to-csv/`. The request uses a fixed title and a random cache buster, excluding URL parameters, fragments, pasted data, and user actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy and updates only via **? → Check for updates and install**. Both modes work offline using their last complete cached copy.

Press **Ctrl+S**, **⌘S**, or **? → Download offline HTML** to save a standalone fixed-version HTML file that works completely offline even via `file://`.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview opens at [http://127.0.0.1:4173/](http://127.0.0.1:4173/). All 18 public directory names are filled in `tools/directory-names.json`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
