# Validation

## TestFlight deployment — 2026-11-04

- Following deployment authorization, reran `scripts/test.sh` on the final sources with Xcode 27.1: all 13 core tests and both native clipboard/shortcut harnesses passed. Independent project-membership review confirmed all nine app Swift sources and all three Finder extension Swift sources are included.
- Created a signed universal Store archive for version **1.0.0 (3)**. App and extension build numbers both equal 3; each contains Intel and Apple Silicon slices. Strict deep signature verification passed, the signing team is `8HN43DU2A9`, and the sandbox, bookmark, user-selected file access, and optional Finder Automation entitlements are present.
- The first upload failed before delivery with **No Accounts with App Store Connect Access**. After the user restored access, the same archive uploaded successfully; Xcode reports `Upload succeeded` and `EXPORT SUCCEEDED`. The signed-in T2 App Store Connect build list subsequently showed version 1.0.0 (3) ready for assignment after processing.
- Saved the prepared What to Test notes and assigned build `d55588c3-223b-4943-8d09-1c913bfba22d` to the existing Internal Testing group. The group Builds view confirms **Testing**, expiring in 90 days, with **2 Testers / 3 Builds**. Saved evidence in ignored `dist/release-evidence/testflight-build3-details.jpg` and `testflight-build3-internal.jpg`. No new testers were invited and no external beta/public App Store review was submitted. Build 3 installation and Office-editor runtime acceptance remain unverified.
- Retained the signed archive, preflight/archive/upload logs, source snapshot with checksum, and prepared beta notes. See [release status](RELEASE.md#office-update-testflight-deployment--2026-11-04). A read-only comparison of all 41 source-snapshot files found only RELEASE and VALIDATION documentation differences; all build inputs match. The installed app and Git HEAD remain unchanged; source changes are still uncommitted.
- Xcode registered its signed archive-intermediate Finder extension during archiving; the retained archive was also registered during release preparation. Removed only these development registrations and verified that the sole enabled registration again points to `/Applications/New Here.app`, still build 2.

## Office creation and workflow review — 2026-11-04

Evidence describes local, uncommitted changes based on `b4ee2a9b2c125ea14a7a3cd5346cd73640b0f996` in `~/vault/new-here`, tested on Apple Silicon with macOS 27.0.1 and Xcode 27.1. It does not describe a new TestFlight release. Earlier dated sections remain historical evidence.

### Automated and build checks

- All 13 core XCTest cases passed. Six Office cases independently verify ZIP integrity/CRC with system `unzip`, parse XML, resolve internal relationships and referenced IDs, inspect content-type declarations, check blank starter content, and exercise URL routes and no-overwrite collision handling. These are structural checks, not full OOXML schema validation.
- DOCX is recognized as Office Open XML by the system `textutil` reader. Samples are retained in ignored `.build/office-samples/`.
- Private-pasteboard tests passed for exact PNG bytes and pixel dimensions, transparent-to-white JPEG compositing, TIFF/JPEG input, one copied local image file, rejection of multiple copied files, and empty clipboard errors. The user's general clipboard was not used.
- The native shortcut harness passed registration, event callback dispatch, conflict detection, release/re-registration, and recorder cancellation on stop, disable, and application focus loss. It acquires an uncommon temporary combination instead of competing with the installed app's shortcut.
- Universal Release app and Finder extension builds passed for `arm64` and `x86_64`; strict deep ad-hoc signature verification passed. The Store configuration also compiled for both architectures with signing disabled. This is a compile check, not signed sandbox runtime acceptance or an upload.
- The local deliverables are `dist/New Here.app` and `dist/New Here Office Preview.zip`; the ZIP passed `unzip -tq` integrity checking.
- The project generator includes the new Office core, naming prompt, and settings view in the appropriate targets. `git diff --check` passed.

Commands used with `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`:

```sh
./scripts/test.sh
./scripts/build.sh ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO
xcodebuild -project NewHere.xcodeproj -scheme NewHereStore -configuration Store \
  -derivedDataPath .build/xcode CODE_SIGNING_ALLOWED=NO \
  ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO build
```

The Mac's active `xcode-select` location is Command Line Tools; validation used a per-command Xcode path. The agent's nested sandbox prevented SwiftPM manifest and SwiftUI compiler-plugin execution, so builds/native harnesses ran with execution approval outside that nested sandbox. Module caches stayed in the project; the global developer selection was not changed. SwiftPM still warns that `--build-system native` is deprecated.

### Native interface checks

- Rendered the actual SwiftUI view in an isolated, offscreen AppKit harness at 780×780 and 680×640, plus a taller full-content view. Inspected light/dark appearance, Create, Finder & Shortcuts, Settings, and empty search. All Office actions are visible at the initial default size; smaller views scroll without horizontal clipping. These are native rendering checks with fixture state and a stub delegate, not full app interaction tests.
- An in-process AppKit harness exercised the actual naming prompt: valid names enable Create; collisions preview a numbered filename; `../escape` disables Create with inline feedback; correcting the input re-enables Create; an existing uppercase extension is not appended twice. Existing test-file bytes remained unchanged. Normal, collision, and invalid-state dialog renders were inspected. No foreground windows or user preference changes were needed for these checks.
- Preview images are retained in ignored `work/ui-review/`. Test/build logs are retained in ignored `work/office-review/`.
- Source review covered the app, core, clipboard decoding, folder grants, Finder resolution, shortcut handling, and extension. It identified and corrected package targeting, shortcut-recording cancellation, redundant PNG encoding, overlapping Services prompts, and asynchronous open-error dialogs. Opening now joins the serialized queue and keeps any authorized folder scope until the asynchronous operation completes.

### Remaining acceptance and release boundaries

Opening the generated documents in Microsoft Word, Excel, and PowerPoint remains unverified. The native UI tool's initial Word app-selection call returned no UI state and was stopped after 535 seconds. No sample-opening or input action was issued, so there is no editor compatibility or repair-prompt evidence from this attempt.

Live Finder/Services package targeting, keyboard navigation and VoiceOver through the complete app, Store bookmark renewal/relaunch and latest-file opening, and file-open error recovery still need end-to-end acceptance in an installed build. Intel runtime, macOS 13–26, other Office versions, external volumes, and other cloud providers remain unverified.

The installed `/Applications/New Here.app` was not replaced. Finder registration was checked and still points only to its enabled installed extension. No commit, push, signing-profile change, TestFlight upload, or public release was performed.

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

## iCloud toolbar and shortcut update — 2026-10-08

- Seven core XCTest cases passed, including strict toolbar requests without a directory and unchanged creation URL decoding. The private clipboard checks passed. The shortcut harness passed default/reserved-key validation, Carbon event callback dispatch, real registration conflict detection, and release/re-registration. Evidence: work/tests-icloud-options.log.
- Version 1.0.0 (2) archived for Intel and Apple Silicon under T2. Strict deep signature verification passed for the archive and the installed TestFlight app. The archive contains optional Finder Automation entitlements and a usage description. Upload succeeded and Apple processed the build; assigned it to the existing Internal Testing group, which shows two testers, two builds, and build 2 Testing. Build ID d4325582-9cef-4ba2-964c-9480d3586f0f. Evidence: work/archive-icloud-options.log, work/upload-icloud-options.log, dist/release-evidence/testflight-build2-internal.png.
- Installed build 2 through TestFlight on this Mac and verified CFBundleVersion 2 and the enabled extension registered from /Applications/New Here.app. Removed the development archive's extension registration; only the installed extension remains registered.
- Recorded Control–Shift–M, checked its displayed value and successful registration, then restored Control–Shift–N. The default and enabled state survived relaunch. The native keyboard tool sends events directly to apps and did not trigger the system-wide Carbon shortcut. Physical-key activation remains unverified; callback dispatch and the shared chooser flow pass separate tests.
- With current-Finder-folder disabled, the shared New File command displayed Markdown first, opened the destination picker, and saved New Here iCloud Check.md (zero bytes) in iCloud Desktop.
- The user granted Finder Automation permission in the OS prompt. With current-folder enabled, the app resolved /Users/taheny/Desktop before its chooser. The remembered write grant skipped another folder picker. Both the preference and bookmark worked after quitting and relaunching the signed app. Cancellation created no file.
- Added the New Here toolbar button through Finder Customize Toolbar. In installed TestFlight build 2, its menu opened in iCloud Desktop with Markdown first and Image from Clipboard second. Invoking Markdown reached the correct filename dialog and saved New Here Toolbar Check.md, verified as a zero-byte file. The two test files remain in Desktop as evidence; cloud upload completion is not claimed.
- Finder Automation is optional and currently enabled on this test Mac. The installed app is left running with Control–Shift–N registered and the toolbar button present. Verified the installed build's local empty-space context menu in an isolated Downloads folder: one New Here submenu, Markdown first and Image from Clipboard second. No local test file was created; the empty test folder was removed. Finder UI control stopped when the user changed Finder, preserving their active interaction.

Build 2 What to Test instructions were saved in App Store Connect. Apple reports only one build per version can be in Beta App Review; build 2 remains internal while the existing build 1 review is pending.

Other cloud providers, older macOS, Intel runtime, and physical shortcut activation remain validation limits. The existing external build 1 beta review was not changed by this update; no public App Store submission was made.
