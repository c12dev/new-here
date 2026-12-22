# New Here for Raycast

Standalone Raycast extension companion to the native **New Here** Mac app. Create Markdown notes, clipboard images, offline Word/Excel/PowerPoint files, text/code files, and custom templates directly in your active Finder folder (including iCloud Drive).

## Commands

| Command | Mode | Description |
| --- | --- | --- |
| **New File Here** | View | Searchable grouped list with Markdown first, Image from Clipboard second, live clipboard preview pane, destination switcher, custom file shorthand, and custom templates. |
| **New Markdown Here** | No-view | Immediately creates a `.md` file in the active Finder folder. Accepts an optional inline `filename` argument (supports nested paths and `{{date}}`/`{{time}}`/`{{datetime}}`). |
| **Save Clipboard Image Here** | No-view | Saves the current clipboard image as PNG (lossless) or JPEG (composited on white) in the active Finder folder. |
| **Save Clipboard as Markdown** | No-view | Saves copied text directly as a UTF-8 `.md` file in the active Finder folder. |

## Features

- **Exact New Here defaults:** Markdown first, Image from Clipboard second, offline OOXML `.docx`/`.xlsx`/`.pptx` generation, and atomic no-overwrite creation (`Name 2.ext`, `Name 3.ext`, …).
- **Works in iCloud Drive and local folders:** Targets the selected Finder folder (inside), selected file/package (beside), front Finder window, or your configured fallback folder.
- **Lossless clipboard images via bundled Swift helper:** `assets/clipboard-image.swift` compiles once into Raycast's support directory on first use to read raw PNG/TIFF/JPEG pasteboard data and copied image files without external dependencies.
- **Save Image + Copy Markdown Link:** Press `⇧⌘↵` (or enable the preference) to copy `![name](./name.png)` after saving a clipboard image.
- **Smart filename & path shorthand:** Type `notes/2026/standup` to auto-create subfolders, use `{{date}}` / `{{time}}` / `{{datetime}}` tokens, or type any filename with an extension (like `config.yaml` or `.env`) right in the search bar.
- **Custom Templates folder:** Point **Custom Templates Folder** in extension preferences to any local folder. Text templates expand `{{date}}`, `{{time}}`, `{{datetime}}`, `{{filename}}`, `{{fullname}}`, and `{{clipboard}}`; binary files are copied verbatim.

## Local Development

```sh
cd raycast
npm install
npm run dev
```

This imports the extension into Raycast in development mode. To verify tests, types, linting, and production bundling:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```
