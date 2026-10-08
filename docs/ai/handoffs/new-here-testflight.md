# New Here TestFlight

Status: repository and relocation complete; Apple distribution unfinished (2026-10-08).

Checkout: `/Users/taheny/vault/work/new-here`, branch `main`. Implementation commit `3ffb838da3701841f5c7d677616157d6ee069918`, pushed to private `git@github.com:T2-Digital-Solutions/new-here.git`; follow-up documentation commit records this state. No unrelated edits. Generated apps/ZIPs in ignored `dist/`; logs and earlier demos in ignored `work/`. Previous Codex outputs/work moved, installed personal app retained.

T2 Apple team: `8HN43DU2A9` (T2 Digital Solutions LLC), Xcode account has Admin/CIP access. Archive `dist/NewHere.xcarchive`, version 1.0.0 (1), Store scheme automatic signing, universal arm64/x86_64, strict signature verified. Six XCTest core checks and private-pasteboard PNG/TIFF/JPEG checks passed. Store folder permission UI/bookmark persistence still unverified at runtime; do this before distribution.

Upload via `./scripts/testflight.sh upload` failed: app record `com.t2digital.newhere` absent on App Store Connect. No uploaded/processed build and no Free price set. Existing Chrome session is Core Twelve/Crown Imports, not T2. Separate in-app browser tab opened for T2 sign-in (hello account); user asked to complete login. Xcode GUI hung while opening archive and was closed; CLI signing/archive works. No secrets saved.

Next: complete T2 App Store Connect access, create macOS New Here record (English US, SKU new-here-macos, bundle com.t2digital.newhere), set Free price, validate sandbox runtime, upload and verify processing. See docs/RELEASE.md and docs/VALIDATION.md. User authorized upload/free app; no public review submission or tester invitations done.
