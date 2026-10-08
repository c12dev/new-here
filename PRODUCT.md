# New Here

<!-- impeccable:product-schema 1 -->

## Platform
macOS: native Finder extension and companion app.

## Stack
Swift, AppKit, SwiftUI, and Apple's Finder Sync framework. Implementation inferred from the user's request for a Mac utility equivalent to Right Click App.

## Users and Purpose
Create new files directly in a Finder folder. Markdown is first; creating a new image from the clipboard is required.

## Capabilities and Constraints
The extension supplies Finder actions. The app handles naming, clipboard decoding, and saving. Existing files must never be overwritten. Clipboard contents are read only when a clipboard action is invoked.

## Reference
https://apps.apple.com/us/app/right-click-app/id1353770134?mt=12 (reviewed 2026-10-08). Native Finder interaction is the reference; its branding is not reused.

## Assumptions and Open Decisions
New Here is a working name. The user confirmed that filename prompting versus immediate creation must be configurable in settings. Prompting is the initial default. PNG is the default image format, with JPEG available. Additional file types are implementation suggestions. Distribution is through the private T2-Digital-Solutions/new-here repository and Apple TestFlight; the saved App Store price is Free. Public App Store review is separate. The optional Finder toolbar and configurable Control–Shift–N shortcut provide creation routes in iCloud folders, where Finder suppresses Finder Sync context menus. Optional Finder Automation reads the current folder; the folder picker remains available without that permission. System controls and appearance follow the reference app's native Mac workflow.
