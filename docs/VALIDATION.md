# Validation

Verified 2026-10-08 on an Apple Silicon Mac running macOS 27.2, using Xcode 27.0 and Swift 6.4. These results describe this local personal build.

## Build and automated checks

- Release build succeeded with Intel and Apple Silicon architectures for both the app and embedded Finder extension. `lipo -archs` reported `x86_64 arm64` for each executable.
- The installed app passed `codesign --verify --deep --strict`.
- Six XCTest tests passed with zero failures: required menu ordering, extension handling and invalid filenames, refusal to overwrite an existing file, numbered names and missing destinations, URL round trips and malformed requests, and clipboard-text/JSON content.
- The independent AppKit clipboard harness passed: PNG data preserved byte-for-byte, original 128×96 pixel dimensions, JPEG transparent pixels composited onto white, TIFF conversion, and empty clipboard rejection. It uses a private named pasteboard and does not modify the user's clipboard.

Run `scripts/test.sh` to repeat the automated checks. The script selects SwiftPM's native build system; Xcode 27's default SwiftPM build failed while signing its generated test bundle in the iCloud-backed workspace because of extended Finder metadata. This alternative build system completed the same tests successfully. Swift 6.4 warns that the native build-system option is deprecated.

## User-visible checks

- Launched the native settings window and verified the action order and the filename, automatic-opening, and PNG/JPEG controls.
- Enabled the extension and verified that macOS registered the installed extension from `/Applications/New Here.app`.
- Verified a single New Here menu in a local Finder folder. Markdown was first and Image from Clipboard second.
- Invoked Markdown from the installed Finder context menu, entered a filename, clicked Create, and observed the saved zero-byte `.md` file in the destination folder.
- Verified an existing `Untitled.md` led to the suggested name `Untitled 2`.
- Verified Finder suppressed the extension menu in the iCloud-backed Documents test folder.
- Invoked `Services → New Here…` on a file in that iCloud-backed folder. The picker defaulted to Markdown. Entered a name, created the file, and verified the resulting `.md` file in that folder.
- Verified file creation from a direct companion-app URL request and selection of the new file in Finder.

## Corrections established by checks

Use a single monitored root for the extension; overlapping startup-volume roots produced duplicate context-menu entries in testing. Finder's menu transport must not depend on `representedObject`; the implementation uses menu tags and stored requests.

A 24-bit RGB AppKit bitmap could not create the graphics context needed for JPEG compositing. The final implementation uses Core Graphics to composite onto an opaque white bitmap, and the controlled image test passes.

Cloud-backed build directories accumulated extended Finder metadata that caused strict code-sign verification failures. The final app was copied without those attributes into Applications and verified there. The app ZIP also excludes extended attributes. Build caches are not part of the source archive.

## Limits

The full image-saving flow has not been exercised with the user's general clipboard; the decoder and encoder were tested on the private pasteboard, while native naming and saving were tested with Markdown. Clipboard text remains unchanged by the tests.

Intel runtime behavior, macOS 13–26, external drives, other cloud providers, folder/package permissions, and the optional opening of a created file in its default application have not been exhaustively exercised. The native interface follows system appearance; dark appearance was not separately captured. The app is ad-hoc signed for local use and is not notarized for public distribution.

## Relocation and TestFlight preparation — 2026-10-08

- Source, prior app bundles, ZIP snapshots, development logs, and Finder demos moved to `~/vault/work/new-here`; the previous outputs directory is empty. The installed personal app remains in Applications and its strict signature still verifies.
- Initialized Git on `main`, created the private `T2-Digital-Solutions/new-here` repository, and verified the pushed branch matches the local commit.
- The Store configuration archived successfully for Intel and Apple Silicon, signed by developer team `8HN43DU2A9`. Strict deep signature verification passed. The host archive has sandbox, user-selected read/write, and app-scoped bookmark entitlements.
- The personal configuration also rebuilt successfully as a universal locally signed app at `dist/personal/New Here.app`, with strict signature verification passing.
- Six core XCTest cases and the PNG/TIFF/JPEG private-pasteboard checks passed from the relocated checkout. The new folder authorization code compiles in the signed Store archive; picker cancellation, retained bookmark access after relaunch, and TestFlight installation still need runtime verification.
- The actual upload attempt failed with Apple's message: `App record with bundle identifier "com.t2digital.newhere" not found on App Store Connect.` No build was uploaded or processed.
- Xcode is signed into the T2 organization; the browser's existing App Store Connect session is a different organization. A separate sign-in tab was opened for T2. Xcode's GUI became unresponsive while attempting to open the archive and was closed; command-line archive builds still succeed.
- Free App Store pricing has not yet been set because the app record does not exist. The release guide records the requested Free price.

Local evidence is in ignored `work/tests-relocated.log`, `work/store-archive-final.log`, and `work/testflight-upload.log`. No credentials or provisioning profiles are committed.

## Apple upload continuation — 2026-10-08

- Signed-in App Store Connect team verified as T2 Digital Solutions LLC. Registered the explicit bundle ID and created macOS app record `6820515669`. Store name `New Here` was unavailable; accepted name is `New Here: Files & Clipboard`. The requested full access for existing organization users remains in effect; Apple displayed a user-access-save warning but confirmed all users have access, matching the requested selection.
- Saved zero-price schedule and reopened Current Price details, confirming zero across currencies. Storefront availability is not configured; public review is not submitted.
- Launched the signed sandboxed archive, selected an isolated test folder through the system picker, and saved `Sandbox First.md`. The Ask for a filename preference persisted across quitting and relaunching the Store app; restored it to its original on state after the check. Saved bookmark access via a Finder URL after relaunch remains unverified.
- Apple's first validation rejected the Finder extension for missing `LSUIElement`. Added it, rebuilt the universal archive, passed strict deep signature verification, and uploaded again. `work/testflight-upload-final.log` confirms `Upload succeeded` and `EXPORT SUCCEEDED`, with the package processing.
- Price evidence is retained in ignored `dist/release-evidence/free-pricing.png`. No signing keys or profiles are committed.

- Final App Store Connect check shows Build Uploads **Complete**, version **1.0.0**, **Build 1**, macOS TestFlight **Ready to Submit**, uploaded October 8, 2026 at 7:17 AM CDT and expiring in 90 days. Build ID `31c4ccd7-15a6-40b4-b7ec-13ee00932c9f`. No tester groups or invitations, external beta review, or public App Store submission. Evidence: ignored `dist/release-evidence/testflight-build.png`.

## Beta review submission — 2026-10-08

- Saved What to Test for version 1.0.0 (1), covering menu ordering, images, naming settings, collisions, folder permissions, and the Services fallback.
- Created Internal Testing with automatic distribution disabled, then external Beta Testers, following Apple's requirement to create an internal group first. Both have zero testers.
- Completed the Test Information wizard with the beta description, business feedback/review emails, and user-provided review contact. Sign-in required and Automatically notify testers are disabled. Submitted build 1 for beta review and verified the external group has one build with status **Waiting for Review**, expiring in 90 days. No testers or invitations have been added; public App Store review remains unsubmitted. Evidence: ignored `dist/release-evidence/testflight-submitted.png`. Review contact personal details are not stored in the repository.

## Internal testing enabled — 2026-10-08

- Assigned version 1.0.0 (1) to Internal Testing and verified **Ready to Test**. Internal testing is available before external beta approval.
- Added the two existing eligible account users to the internal group. App Store Connect confirms **2 Testers / 1 Build**, with both testers **Invited**. Invitation acceptance and installation have not been verified.
- Evidence in ignored `dist/release-evidence/testflight-internal-build.png` and `testflight-internal-testers.png`. External beta review submission is retained; public App Store review remains unsubmitted. No account roles changed and no new organization users were created.
