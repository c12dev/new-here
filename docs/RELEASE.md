# TestFlight and free App Store distribution

The Apple developer team is **T2 Digital Solutions LLC**, `8HN43DU2A9`. The GitHub organization is **T2-Digital-Solutions**. These are separate services; GitHub stores the source and App Store Connect distributes the Mac app.

## Current verified status — 2026-10-08

The signed universal archive succeeds and local tests pass. Upload was attempted and rejected because the app record for `com.t2digital.newhere` is absent. No TestFlight build is uploaded or processed, and Free pricing is not yet configured. Create the record under T2 before running upload again. The sandbox folder picker and bookmarks still need runtime verification.

## Build

`NewHereStore` uses the Store configuration with automatic Apple signing, the app sandbox, user-selected folder read/write access, and app-scoped bookmarks. The personal `NewHere` configuration keeps its existing local signing workflow. Both build the same features and an embedded sandboxed Finder extension.

```sh
./scripts/test.sh
NEWHERE_BUILD_NUMBER=1 ./scripts/testflight.sh archive
./scripts/testflight.sh upload
```

Each successfully uploaded build needs a new build number. The archive is `dist/NewHere.xcarchive`; logs, archives, provisioning profiles, and signing keys must not be committed. Xcode must have a valid signed-in account for the T2 team with Certificates, Identifiers & Profiles access. Upload uses that Xcode account; no password or API key is stored in this repository.

The Store app asks for a folder through Apple's picker when it has no saved grant covering the destination. A parent folder can cover its descendants. The choice is remembered using a security-scoped bookmark, allowing later right-click actions to create immediately when filename prompting is off. Plain paths arriving through the Finder extension URL do not grant sandbox access by themselves. The personal build does not show this additional sandbox access prompt.

## App Store Connect record

Create a macOS app named **New Here**, with primary language English (U.S.), bundle ID `com.t2digital.newhere`, and SKU `new-here-macos`. The extension ID is `com.t2digital.newhere.finder`. Select the **T2 Digital Solutions LLC** team. The intended App Store price is **Free** with no in-app purchases.

After upload, verify the build finishes processing and appears under macOS TestFlight. A successful local archive or an upload starting is not proof of a processed TestFlight build. Internal testing can then use eligible App Store Connect users; external testing requires Apple's beta review. No invitations or public App Store submission are included in the upload command.

A public release additionally requires completed store metadata, screenshots, support and privacy-policy URLs, age-rating answers, availability, any applicable agreements, and App Review. Set the price to Free in App Store Connect before that submission. TestFlight builds are free for testers independently of App Store pricing.

## Privacy and export compliance

The app contains no analytics, ads, purchases, remote API, or clipboard history. It reads the clipboard only for an explicitly selected clipboard action and saves files locally. Settings and folder bookmarks remain in the app's local defaults. `PrivacyInfo.xcprivacy` declares app-local UserDefaults access using reason `CA92.1`. The app performs no non-exempt encryption and declares `ITSAppUsesNonExemptEncryption = false`.

## Apple references

- [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- [App Sandbox](https://developer.apple.com/documentation/security/app-sandbox)
- [Accessing files from the macOS App Sandbox](https://developer.apple.com/documentation/security/accessing-files-from-the-macos-app-sandbox)
- [Privacy API reasons](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitypereasons)
