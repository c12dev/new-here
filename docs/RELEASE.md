# TestFlight and free App Store distribution

The Apple developer team is **T2 Digital Solutions LLC**, `8HN43DU2A9`. The GitHub organization is **T2-Digital-Solutions**. These are separate services; GitHub stores the source and App Store Connect distributes the Mac app.

## Office update TestFlight deployment — 2026-11-04

The user authorized TestFlight deployment of the Office-file and interface update. Version **1.0.0 (3)** archived successfully at `dist/NewHere.xcarchive`, signed for T2 with both `arm64` and `x86_64` slices in the app and extension. Strict deep signature verification and the 13 core tests plus clipboard/shortcut harnesses passed. The installed app remains build 2.

The first upload stopped before delivery with **No Accounts with App Store Connect Access** for team `8HN43DU2A9`. After the user restored Xcode access, the same archive uploaded successfully at 6:36 AM America/Chicago and finished Apple processing. The prepared build inputs still match the saved source snapshot; only release/validation documentation changed.

Saved What to Test notes and assigned [build 1.0.0 (3)](https://appstoreconnect.apple.com/teams/d03d2a61-15d5-4cd3-aeae-20bca74d0f99/apps/6820515669/testflight/macos/d55588c3-223b-4943-8d09-1c913bfba22d) to the existing **Internal Testing** group. App Store Connect confirms **Testing**, expiring in 90 days, with **2 Testers / 3 Builds** in the group. Build ID: `d55588c3-223b-4943-8d09-1c913bfba22d`; group ID: `bf339c17-c641-45c5-adc7-0178708c1716`. This makes the update available to the existing internal testers. Installation of build 3 and Office-editor runtime acceptance remain unverified.

Evidence is retained in ignored `work/office-review/testflight-archive-build3.log`, `testflight-upload-build3.log` (initial failed attempt), `testflight-upload-build3-resumed.log` (successful upload), and `testflight-preflight-root.log`. The exact uncommitted source snapshot and checksum are `work/office-review/testflight-build3-source.tar.gz` and `.sha256`; beta notes are `testflight-build3-what-to-test.txt` in the same directory. Screenshots `dist/release-evidence/testflight-build3-details.jpg` and `testflight-build3-internal.jpg` show saved notes, group assignment, and Testing status. No Git commit/push, new tester invitation, installed-app replacement, external beta review, or public App Store submission occurred. Development archive extension registrations were removed; only the installed Finder extension remains registered.

## Current verified status — 2026-10-08

The macOS app record is created under T2: **New Here: Files & Clipboard**, Apple ID `6820515669`, bundle ID `com.t2digital.newhere`. Apple rejected the shorter store name as already taken; the app's local display name remains New Here. The price schedule is saved at zero in all configured currencies, with United States as the base country. Storefront availability is still unset and the app has not been submitted for public App Review.

The universal signed archive and local tests pass. Apple's validator required `LSUIElement = true` on the Finder extension; that setting is now included by the generator. Version 1.0.0 (1) uploaded and finished processing successfully. App Store Connect shows upload status Complete. Submitted version 1.0.0 (1) for external TestFlight beta review on October 8, 2026; the Beta Testers group shows Waiting for Review, with a 90-day expiration. Created an Internal Testing group with automatic distribution disabled and an external Beta Testers group while preparing beta review. Internal Testing now has version 1.0.0 (1) Ready to Test and two existing account users with status Invited; Beta Testers still has zero external testers. Build testing instructions, beta description, review contact, and feedback email are saved. Sign-in is not required. Automatic notification for the external group is disabled; external review approval remains pending. Internal invitations were sent on October 8, 2026. Public App Store review has not been submitted. The local Store build saved a Markdown file through the native folder picker, and the filename preference persisted across relaunch. Retained folder access through the Finder URL after relaunch still needs a runtime check.

Version 1.0.0 (2) uploaded successfully, finished Apple processing, and is assigned to Internal Testing with status **Testing**. The group now has two testers and two builds. Installed the update through TestFlight on this Mac and verified the iCloud toolbar creation flow, optional current-Finder-folder resolution, and remembered folder permission after relaunch. Physical shortcut activation remains a runtime validation limit; registration, conflict detection, callback dispatch, and customization are checked. The prior external build 1 beta review was left in place.

## Build

`NewHereStore` uses the Store configuration with automatic Apple signing, the app sandbox, user-selected folder read/write access, and app-scoped bookmarks. The personal `NewHere` configuration keeps its existing local signing workflow. Both build the same features and an embedded sandboxed Finder extension.

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
./scripts/test.sh
NEWHERE_BUILD_NUMBER=3 ./scripts/testflight.sh archive
./scripts/testflight.sh upload
```

Each successfully uploaded build needs a new build number; check App Store Connect before using the example number. The archive is `dist/NewHere.xcarchive`; logs, archives, provisioning profiles, and signing keys must not be committed. The script uses `uv` for project generation. Xcode must have a valid signed-in account for the T2 team with Certificates, Identifiers & Profiles access and App Store Connect upload access. Upload uses that Xcode account; no password or API key is stored in this repository.

The Store app asks for a folder through Apple's picker when it has no saved grant covering the destination. A parent folder can cover its descendants. The choice is remembered using a security-scoped bookmark, allowing later right-click actions to create immediately when filename prompting is off. Plain paths arriving through the Finder extension URL do not grant sandbox access by themselves. The personal build does not show this additional sandbox access prompt.

## Optional Finder Automation

Build 2 adds a configurable registered shortcut (Control–Shift–N by default), toolbar fallback requests, and optional current-Finder-folder resolution. Folder selection works with the resolver disabled or permission unavailable. `NSAppleEventsUsageDescription` explains why the app reads Finder’s front folder. The Store host includes `com.apple.security.automation.apple-events` and the narrowly targeted `com.apple.security.temporary-exception.apple-events` for `com.apple.finder`; it sends a read-only query, creates no Finder mutations, and still requires separate user-selected file access. Finder exposes no public scripting access group for this folder query. App Review notes must explain this exception and the optional feature, following [Apple’s sandbox review guidance](https://developer.apple.com/help/app-store-connect/reference/app-uploads/app-sandbox-information/).

## App Store Connect record

The macOS record is named **New Here: Files & Clipboard**, with primary language English (U.S.), bundle ID `com.t2digital.newhere`, and SKU `new-here-macos`. The extension ID is `com.t2digital.newhere.finder`. Select the **T2 Digital Solutions LLC** team. The saved App Store price is **Free** with no in-app purchases.

After upload, verify the build finishes processing and appears under macOS TestFlight. A successful local archive or an upload starting is not proof of a processed TestFlight build. Internal testing can then use eligible App Store Connect users; external testing requires Apple's beta review. No invitations or public App Store submission are included in the upload command.

A public release additionally requires completed store metadata, screenshots, support and privacy-policy URLs, age-rating answers, availability, any applicable agreements, and App Review. Set the price to Free in App Store Connect before that submission. TestFlight builds are free for testers independently of App Store pricing.

## Privacy and export compliance

The app contains no analytics, ads, purchases, remote API, or clipboard history. It reads the clipboard only for an explicitly selected clipboard action and saves files locally. Settings and folder bookmarks remain in the app's local defaults. `PrivacyInfo.xcprivacy` declares app-local UserDefaults access using reason `CA92.1`. The app performs no non-exempt encryption and declares `ITSAppUsesNonExemptEncryption = false`.

## Apple references

- [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- [App Sandbox](https://developer.apple.com/documentation/security/app-sandbox)
- [Accessing files from the macOS App Sandbox](https://developer.apple.com/documentation/security/accessing-files-from-the-macos-app-sandbox)
- [Privacy API reasons](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitypereasons)
