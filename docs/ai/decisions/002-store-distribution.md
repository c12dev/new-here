# Separate personal and Store configurations

Status: accepted, 2026-10-08. Extends decision 001 for the requested TestFlight distribution.

Keep the existing locally signed personal build and add a `NewHereStore` scheme with a Store configuration, automatic signing for T2 Digital Solutions LLC (`8HN43DU2A9`), and an app sandbox entitlement. Apple requires sandboxing for Mac App Store distribution. A Finder extension sends a path through a custom URL; that path supplies no implicit file-access grant. The Store companion therefore obtains access through a native folder picker and remembers only user-selected folders with security-scoped bookmarks. Grants to parent folders cover descendants. It starts and stops access around each creation request. Cancellation creates nothing.

This retains the Markdown-first menu, clipboard images, filename preference, and no-overwrite behavior. The personal build keeps its existing access behavior and signing. No broad file-system exception is used. The original no-Automation decision is superseded by decision 003 for the user-requested optional current-Finder-folder feature. The release guide describes the first-use access prompt and remaining App Store Connect requirements.

Sources: App/FolderAccess.swift, App/AppStore.entitlements, scripts/generate-project.py, docs/RELEASE.md, and Apple's App Sandbox documentation linked there. Upload and processing status must be verified separately from the local archive.
