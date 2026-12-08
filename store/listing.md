# Chrome Web Store listing

Text to paste into the Chrome Web Store Developer Dashboard.

## Store listing tab

**Name** (from manifest): Vertical Tabs for Google Sheets

**Summary** (from manifest, max 132 chars):
Stack your Google Sheets tabs vertically in a resizable sidebar. Drag to reorder, see tab colors at a glance.

**Category:** Workflow & Planning

**Language:** English (Japanese also available via `_locales/ja`)

**Description:**

```
Working with a spreadsheet that has dozens of sheets? Stop scrolling sideways through a tiny tab bar.

Vertical Tabs for Google Sheets moves your sheet tabs into a clean sidebar on the left, stacked one per line — so you can see every sheet name at once and jump to it in one click.

FEATURES
• Vertical sheet tabs — every sheet listed top to bottom, with smooth scrolling for large files
• Resizable sidebar — drag the edge to the width you like; it's remembered next time
• Drag-and-drop reordering — move sheets up and down with a clear drop indicator
• Tab colors at a glance — each sheet's color shown as a dot next to its name
• Smarter sheet menu — opens right beside the tab, with "Move up / Move down"
• Rename faster — double-click anywhere on a row
• Works the way Sheets does — multi-select with Shift / Ctrl / ⌘, undo, and real-time collaboration all behave as usual
• Keeps the native look — uses Google Sheets' own colors and fonts

PRIVACY
No permissions requested. No data collected. No network requests.
The extension only runs on docs.google.com/spreadsheets and changes how the page is laid out — nothing ever leaves your browser.

OPEN SOURCE
Free and MIT licensed. Source code, issues and feature requests:
https://github.com/kanayankee/vertical-tabs-for-google-sheets

Not affiliated with or endorsed by Google. Google Sheets is a trademark of Google LLC.
```

## Privacy practices tab

**Single purpose:**

```
Displays the Google Sheets sheet-tab bar as a vertical, resizable sidebar on the left side of the spreadsheet, so users can see, switch between and reorder many sheets more easily.
```

**Permission justification:** none — the extension requests no permissions. It only uses a content script on `https://docs.google.com/spreadsheets/*`.

**Host permission justification** (if asked for the content script match):

```
The content script runs only on Google Sheets pages to restyle the existing sheet-tab bar into a vertical sidebar. It does not read or transmit spreadsheet data.
```

**Remote code:** No, I am not using remote code.

**Data usage:** check none of the data types. Certify all three statements
(no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL** (if required):
https://github.com/kanayankee/vertical-tabs-for-google-sheets#privacy

## Screenshots (1280×800, English UI)

1. A spreadsheet with many sheets, sidebar showing colored dots — caption: "All your sheets, top to bottom"
2. Dragging a sheet with the blue drop line — "Drag to reorder"
3. Sheet menu open beside a tab with "Move up / Move down" — "Menu right where you need it"
4. Sidebar resized wider with long sheet names — "Resize to fit your sheet names"
