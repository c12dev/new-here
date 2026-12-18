---
name: New Here
description: Native macOS file creation in Finder.
---

# Design System: New Here

## Overview

The interface follows macOS utility and Finder conventions. Menus, dialogs, input, and preferences use system controls. The companion app is a useful creation workspace even before Finder integration is enabled. The system appearance and user accent color determine rendering.

## Colors

Use SwiftUI's primary and secondary foreground styles, system window surfaces, and Color.accentColor for file-type symbols. Do not force an application-wide light or dark appearance. The app icon is an authored blue field with the white SF Symbol doc.badge.plus; its generating source is scripts/make-icon.swift.

## Typography

Use the system UI font. The app title is 26 points and semibold; category labels use the headline style, supporting explanations use body or caption, and extension suffixes use monospaced caption. File content is not drawn in the workspace; clipboard images can have a preview in the naming dialog.

## Layout

The resizable window opens with a 780-by-780-point content area and a minimum content size of 680 by 640. Keep app identity and the Finder setup/status action above a native segmented section picker. Each section scrolls, with 24-point content padding and 22-point separation between functional groups. Window size is saved by the system.

- **Create:** visible destination first, latest creation when available, then search and grouped file actions. An adaptive grid uses a minimum 200-point column width; cards pair a symbol, extension, title, and short description. Groups are Notes & Clipboard, Microsoft Office, and Text & Code, preserving the required action order.
- **Finder & Shortcuts:** extension setup, shortcut recording/status, toolbar and iCloud guidance, then optional Finder Automation access.
- **Settings:** filename prompting, automatic opening, clipboard format, and concise local-file/privacy explanations.

The footer shows no-overwrite behavior and the configured shortcut; during a request it shows progress and the content is disabled. Long folder/file paths truncate in the middle while keeping their surrounding context. The selected destination is visible and reusable for direct creation only during the current session.

## Elevation & Depth

Use native window and dialog depth. Dividers separate persistent navigation from scrolling content and the footer. A system control surface and subtle separator border define the destination panel; native bordered buttons define creation actions. No custom shadows are added to the utility surface.

## Shapes

Use native button, checkbox, and picker shapes. The app icon uses a rounded square drawn by AppKit; no photo assets are required.

## Components

Finder's New Here submenu begins with Markdown and Image from Clipboard. Native choosers preserve the same order, separate Office and Text & Code actions, and display file extensions. Filename dialogs provide Create and Cancel, focus and select the filename, show the extension separately, and optionally show a clipboard image preview. Inline feedback previews the final available filename, explains collision numbering, and keeps invalid input editable with Create disabled.

Search supports names, extensions, and familiar terms such as spreadsheet or slides. Command–F focuses it; Return creates only when exactly one action matches. An empty result offers examples and Clear Search. The latest successful creation shows its filename and destination with Reveal and Open actions. Opening failures explicitly say the file was saved and offer Show in Finder. Standard Command–N, Command–W, and Command–Comma commands open the chooser, close the window, and show Settings.

Accessibility labels name each file-creation action, search control, filename field, and validation feedback. Icons are SF Symbols and do not substitute for action text; decorative symbols are hidden from accessibility. Native controls provide keyboard focus and interaction states. Error dialogs name the failure and provide a recovery description. Actual accessibility and appearance verification belongs in [Validation](docs/VALIDATION.md).

## Do's and Don'ts

- Keep Markdown first and clipboard image creation second in both native action lists.
- Use system text and control styles so appearance follows macOS preferences.
- Keep clipboard reads tied to an explicit creation action.
- Explain toolbar, shortcut, Services, and folder-picker routes for iCloud-backed folders.
- Show the recorded shortcut and registration status. Support Escape/cancel/reset, keep Command–Shift–N with Finder, and explain that New Here must stay running.
- Keep Finder Automation optional and distinct from permission to save into a folder.
- Preserve existing files and explain numbered names.
- Keep destination choice and the latest result separate from persistent Store folder-access grants. Do not imply a persistent recent-file history.
- Keep creation, setup, and preferences distinct so the primary action stays easy to find.
