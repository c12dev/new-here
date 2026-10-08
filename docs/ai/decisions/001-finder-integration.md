# Finder Sync with a companion app and Services fallback

Status: accepted for the personal Mac build, 2026-10-08.

The user requested a Right Click App equivalent, with Markdown first, clipboard image creation, and a setting to control filename prompting.

Use a lightweight Finder Sync extension for local context menus. A native companion app handles clipboard access, optional naming, image encoding, and exclusive file creation. Use NSMenuItem tags to identify actions; do not depend on representedObject surviving Finder's menu transport. Capture each menu's destination and action in the extension and pass a percent-encoded URL to the app. The app accepts only known actions and absolute local directory paths.

Finder Sync menus were visible in a local temporary folder but suppressed in the iCloud-backed Documents test folder. Provide a native Finder Service that receives one selected folder or file and presents the same ordered actions. This avoids requiring Finder automation permission. Selecting a folder creates inside it; selecting a file creates beside it. Empty-space cloud menus remain unavailable, so the companion window also supplies a folder picker.

The extension is sandboxed. The companion app is a locally signed, non-sandboxed personal build and relies on normal macOS file permissions. Existing files are never overwritten; conflicting names are numbered. The extension has no clipboard history, remote service, badge work, or background file scanning.

Sources: App/AppDelegate.swift, FinderExtension/FinderSync.swift, Sources/NewHereCore/FileCreation.swift, docs/VALIDATION.md, and [Apple's Finder Sync guide](https://developer.apple.com/library/archive/documentation/General/Conceptual/ExtensibilityPG/Finder.html).
