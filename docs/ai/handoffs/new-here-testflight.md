# New Here TestFlight

Status: completed implementation, upload, and internal distribution of iCloud creation options on 2026-10-08; physical shortcut activation remains unverified.

Checkout /Users/taheny/vault/work/new-here, branch main, implementation base 1052a79334a3f19e0104a98b54e1da4f5a007e4c. Changes add optional toolbar fallback, configurable Control–Shift–N chooser, optional read-only Finder Automation, native settings tabs, strict toolbar URL decoding, tests, and docs. Remote git@github.com:T2-Digital-Solutions/new-here.git. Artifacts/logs ignored in dist/ and work/.

T2 team 8HN43DU2A9; macOS app 6820515669, bundle com.t2digital.newhere. Version 1.0.0 (2) uploaded successfully, processed, assigned to Internal Testing, status Testing; build ID d4325582-9cef-4ba2-964c-9480d3586f0f. Group bf339c17-c641-45c5-adc7-0178708c1716 has two existing testers and two builds. What to Test saved. Screenshot dist/release-evidence/testflight-build2-internal.png. Previous external build 1 review unchanged; Apple blocks another build of this version until it is approved. Free price previously verified; no public submission.

Build 2 installed via TestFlight in /Applications/New Here.app; archive extension registration removed. Installed extension enabled; iCloud toolbar menu and Markdown save verified. Local right-click menu retained and verified. User granted Finder Automation; current iCloud folder and remembered write grant worked after relaunch. Settings left enabled, default Control–Shift–N restored; app running. Two owned test Markdown files remain in Desktop.

Seven core tests, private clipboard checks, shortcut registration/conflict/release/event callback checks, universal archive and installed strict signature verification pass. Physical-key global activation is pending a user test; CUA sends keys directly and cannot establish it. Other providers/Intel/older macOS untested. See docs/VALIDATION.md and docs/RELEASE.md. Next: verify physical shortcut response, then await existing external review before submitting build 2 externally. No credentials or personal contacts in repo.
