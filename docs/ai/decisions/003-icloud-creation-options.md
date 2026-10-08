# Optional toolbar, shortcut, and current Finder folder

Status: accepted, 2026-10-08. Extends decisions 001 and 002.

Keep Finder Sync context menus in supported local folders. Finder suppresses those menus in the tested iCloud folders, so provide an optional toolbar button and configurable registered keyboard shortcut, default Control–Shift–N. Finder owns toolbar customization. The app detects shortcut conflicts and keeps Command–Shift–N reserved for Finder New Folder. It stays running after closing settings.

Toolbar menus must work when Finder Sync targetedURL is nil. A strict toolbar URL carries only the chosen action; the host resolves its destination. The shortcut presents the same Markdown-first action list. Both use optional read-only Finder Automation to obtain the front window folder before activating the app. With this preference off, permission unavailable, or no usable window, use the system folder picker. Never silently substitute Desktop.

Current-folder discovery supplies no sandbox write grant. Continue using user-selected read/write and app-scoped bookmarks. Finder lacks a public scripting access group for the front-window folder query, so the Store host uses the Finder-only temporary Apple Events exception and usage description. Explain the exception during App Review. Clipboard reads remain tied to a requested clipboard action.

Sources: App/FinderFolder.swift, App/GlobalShortcut.swift, App/AppDelegate.swift, FinderExtension/FinderSync.swift, App/AppStore.entitlements; [Apple Finder Sync guide](https://developer.apple.com/library/archive/documentation/General/Conceptual/ExtensibilityPG/Finder.html), [sandbox exception reference](https://developer.apple.com/library/archive/documentation/Miscellaneous/Reference/EntitlementKeyReference/Chapters/AppSandboxTemporaryExceptionEntitlements.html), [App Review sandbox information](https://developer.apple.com/help/app-store-connect/reference/app-uploads/app-sandbox-information/). Runtime and TestFlight evidence belong in docs/VALIDATION.md.
