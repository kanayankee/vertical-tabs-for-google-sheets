# Vertical Tabs for Google Sheets

**English** | [日本語](README.ja.md)

A Chrome extension that moves the Google Sheets tab bar into a resizable left sidebar and stacks your sheet tabs vertically. Great for spreadsheets with lots of sheets.

Repository: https://github.com/kanayankee/vertical-tabs-for-google-sheets

![icon](icons/icon128.png)

## Features

- **Vertical sheet tabs** in a sidebar on the left, scrollable when you have many sheets
- **Resizable width**: drag the right edge of the sidebar (remembered across reloads)
- **Drag-and-drop reordering** up and down, with a blue drop indicator
- **Tab colors as bullet dots** next to each sheet name
- **Sheet menu opens beside the tab**, and "Move left / right" is shown as "Move up / down"
- Double-click anywhere on a row to rename the sheet
- Shift / Ctrl / ⌘-click multi-select still works as usual
- No permissions, no data collection: everything runs locally on `docs.google.com/spreadsheets/*`

## Install

### From source

1. Clone this repository
   ```bash
   git clone https://github.com/kanayankee/vertical-tabs-for-google-sheets.git
   ```
2. Open `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and select the cloned folder
4. Open (or reload) a Google Sheets file

## How it works

- `styles.css` restyles the existing Sheets tab bar (`<div role="navigation">`) into a fixed sidebar. Sheets' own colors and fonts are kept.
- `content.js` runs in the page's main world at `document_start` so that Sheets lays out the grid to fit next to the sidebar (it reports the window as narrower by the sidebar width).
- Reordering uses the sheet's own "Move left / Move right" menu items, so changes sync to collaborators as usual. Right after a reorder, a single Undo (⌘Z / Ctrl+Z) reverts the whole move, and Redo restores it.

Because this relies on Google Sheets' internal DOM, a Sheets update may break parts of it. Issues and PRs are welcome.

## Privacy

This extension requests no permissions, collects no data, and makes no network requests. It only runs on `docs.google.com/spreadsheets/*` and changes the page layout locally in your browser. The sidebar width is stored in the page's `localStorage` and never leaves your device.

## Development

```text
manifest.json        Extension manifest (MV3)
content.js           Layout fixes, resizer, reordering, menu placement
styles.css           Sidebar styles
_locales/            English / Japanese strings
icons/               Extension icons
tools/make_icons.py  Regenerates the icons (requires Pillow)
tools/build_zip.sh   Builds the Chrome Web Store zip into dist/
```

After editing, reload the extension in `chrome://extensions` and reload the spreadsheet tab.

## Contributing

Bug reports and pull requests are welcome on [GitHub](https://github.com/kanayankee/vertical-tabs-for-google-sheets). When reporting a layout issue, a screenshot and your Sheets UI language help a lot.

## License

[MIT](LICENSE)

This project is not affiliated with or endorsed by Google. Google Sheets is a trademark of Google LLC.
