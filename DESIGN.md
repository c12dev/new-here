---
name: New Here
description: Native macOS file creation in Finder.
---

# Design System: New Here

## Overview

The interface follows macOS utility and Finder conventions. The working reference is a native Finder extension, so menus, dialogs, input, and settings use system controls. The system appearance and user accent color determine rendering.

## Colors

Use SwiftUI's primary and secondary foreground styles, system window surfaces, and Color.accentColor for file-type symbols. Do not force an application-wide light or dark appearance. The app icon is an authored blue field with the white SF Symbol doc.badge.plus; its generating source is scripts/make-icon.swift.

## Typography

Use the system UI font. The app title is 28 points and semibold; menu-section labels use the headline style, supporting explanations use body, and extension suffixes use monospaced caption. File content is not drawn in the settings interface.

## Layout

The settings surface is 580 points wide, with 28-point padding and 22-point separation between functional groups. Keep app identity and extension status above two native tabs: Create for the ordered file menu and file behavior, Finder & Shortcuts for toolbar setup, keyboard recording, and optional current-folder access. Menu rows use a 20-point symbol column and a trailing file suffix. The window is 730 points high; the integration tab scrolls to keep the permission controls accessible.

## Elevation & Depth

Use native window and dialog depth. Dividers separate the extension setup, creation actions, and settings. No custom shadows are added to the utility surface.

## Shapes

Use native button, checkbox, and picker shapes. The app icon uses a rounded square drawn by AppKit; no photo assets are required.

## Components

Finder's New Here submenu begins with Markdown and Image from Clipboard. Finder Services presents a native popup with the same ordering. Filename dialogs provide Create and Cancel, focus the filename field, and optionally show a clipboard image preview. The settings window provides direct creation buttons and standard checkboxes for prompting and automatic opening.

Accessibility labels name each file-creation action and the filename field. Icons are SF Symbols and do not substitute for action text. Error dialogs name the failure and provide a recovery description.

## Do's and Don'ts

- Keep Markdown first and clipboard image creation second in both native action lists.
- Use system text and control styles so appearance follows macOS preferences.
- Keep clipboard reads tied to an explicit creation action.
- Explain toolbar, shortcut, Services, and folder-picker routes for iCloud-backed folders.
- Show the recorded shortcut and registration status. Support Escape/cancel/reset, keep Command–Shift–N with Finder, and explain that New Here must stay running.
- Keep Finder Automation optional and distinct from permission to save into a folder.
- Preserve existing files and explain numbered names.
