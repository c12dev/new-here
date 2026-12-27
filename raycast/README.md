# New Here

**The only thing I miss from Windows — rebuilt for macOS and Raycast.**

Switching from Windows to Mac is great until you just want to create a new file in the folder you're already looking at. macOS still has no built-in "New File" action—especially for blank Markdown notes, Word/Excel/PowerPoint documents, or saving a screenshot straight from your clipboard.

**New Here** fixes that in one keystroke—and works everywhere, including **iCloud Drive** folders.

## Why New Here?

- **The Windows "New → File" workflow, minus the mouse:** Automatically targets your selected Finder folder (creates inside), selected file or package (creates beside), front Finder window (including iCloud Drive), or a configurable fallback folder.
- **Real Microsoft Office files, completely offline:** Generates valid `.docx`, `.xlsx`, and `.pptx` starter documents locally—no Microsoft Office installation or internet connection required.
- **Built for modern Mac workflows:** Markdown is #1 and **Image from Clipboard** is #2—preserving PNG bytes losslessly or compositing JPEG transparency onto white, with a live preview pane and one-keystroke `![name](./name.png)` Markdown link copying (`⇧⌘↵`).
- **Power-user extras Windows never had:**
  - Direct one-shot commands you can bind to hotkeys (**New Markdown Here**, **Save Clipboard Image Here**, **Save Clipboard as Markdown**).
  - Type `notes/2026/standup` to auto-create subfolders, use `{{date}}` / `{{time}}` / `{{datetime}}` tokens, or type any filename like `config.yaml` or `.env` right in the search bar.
  - Optional **Custom Templates** folder with `{{date}}`, `{{time}}`, `{{datetime}}`, `{{filename}}`, `{{fullname}}`, and `{{clipboard}}` variables for text files (and verbatim copy for binary templates).
- **Safe and private by default:** Never overwrites existing files (automatically numbers collisions as `Name 2.ext`) and keeps zero clipboard history.

## Commands

| Command | Mode | Description |
| --- | --- | --- |
| **New File Here** | View | Searchable grouped list (Notes & Clipboard, Microsoft Office, Text & Code, Custom Templates) with live clipboard preview, destination switcher, and quick custom file shorthand. |
| **New Markdown Here** | No-view | Immediately creates a `.md` file in the active Finder folder. Accepts an optional inline `filename` argument. |
| **Save Clipboard Image Here** | No-view | Saves the current clipboard image as PNG or JPEG in the active Finder folder. Accepts an optional inline `filename` argument. |
| **Save Clipboard as Markdown** | No-view | Saves copied text directly to a UTF-8 `.md` file in the active Finder folder. Accepts an optional inline `filename` argument. |

## Preferences

- **Ask for Filename:** Prompt with live validation and collision preview in *New File Here*, or create immediately with a numbered default name.
- **Clipboard Image Format:** `PNG` (lossless, preserves transparency) or `JPEG` (composited onto white).
- **After Creating a File:** Reveal in Finder, Open in Default App, Open in Preferred Editor, or Reveal & Copy Path.
- **Preferred Editor:** Optional app (e.g. VS Code, Cursor, Obsidian) for opening created files.
- **Fallback Folder:** Destination used when no Finder window or selection is active (defaults to `~/Desktop`).
- **Custom Templates Folder:** Optional folder of starter files shown under *Custom Templates*.
- **Copy Markdown Image Link:** Copy `![name](./name.ext)` to clipboard automatically after saving clipboard images.

## Local Development

```sh
cd raycast
npm install
npm run dev
```

Verify tests, types, linting, and production bundling:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```
