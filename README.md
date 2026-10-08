# New Here

A native Mac utility for creating files from Finder. Markdown is the first choice; Image from Clipboard is second. Inspired by [Right Click App](https://apps.apple.com/us/app/right-click-app/id1353770134?mt=12), implemented with original Swift source and macOS controls.

## Use the app

1. Put **New Here.app** in Applications and open it.
2. If the window says the extension is disabled, choose **Enable in System Settings…** and enable New Here in Finder Extensions. The settings category varies by macOS release; the button opens Apple's extension management interface.
3. In a local Finder folder, right-click empty space and choose **New Here → Markdown…**. Right-clicking a folder creates inside it; right-clicking a file creates beside it.
4. Enter a name and click Create. The extension is added automatically. Finder selects the saved file.

The Finder toolbar can also host New Here's button. Use Finder's Customize Toolbar command if the button is not already present.

### iCloud and other cloud folders

Finder suppresses Finder Sync menus in iCloud-managed locations on the tested Mac. In an iCloud folder, right-click a folder or a file and choose **Services → New Here…**. The service presents the file types with Markdown first and Image from Clipboard second. It creates inside a selected folder or beside a selected file. Select exactly one item.

The service needs a selected item; it does not appear when right-clicking empty space. You can also click a file type in New Here's window and choose a destination folder. This direct flow works without the Finder extension.

The iCloud Services fallback was tested on this Mac. Other cloud providers and external volumes have not been tested. [Apple's developer forum discussion](https://developer.apple.com/forums/thread/756711) covers Finder Sync limitations.

### Clipboard images

Copy an image, or use Control–Shift–Command–4 to take a selection screenshot to the clipboard, then choose **Image from Clipboard…**. A thumbnail is shown when filename prompting is enabled.

PNG is the default and preserves transparency. JPEG is available in settings and composites transparent pixels onto white. The decoder accepts PNG, TIFF, JPEG, and a single copied local image file. PNG clipboard data is preserved without recompression. TIFF and other image files are encoded as PNG before optional JPEG conversion. The app reads the clipboard only when you request a clipboard action; it does not maintain clipboard history.

## Settings

- **Ask for a filename:** on by default. Turn it off to create immediately using an automatically numbered filename.
- **Open files after creating them:** open the file in its default Mac app after revealing it in Finder.
- **Clipboard image format:** PNG or JPEG.

The menu also includes Markdown from Clipboard, Plain Text, JSON, CSV, and HTML. JSON starts with `{}`; HTML starts with a minimal page; Markdown, plain text, and CSV start empty. Clipboard Markdown preserves the copied text as UTF-8.

Existing files are never overwritten. Name collisions add ` 2`, ` 3`, and so on. Errors explain empty clipboards, unavailable destinations, invalid filenames, and file-system write failures.

## Project location

The working checkout is `~/vault/work/new-here`. Local app bundles and ZIP archives are retained in ignored `dist/`; development logs and Finder demos are retained in ignored `work/`. The installed personal app remains in `/Applications/New Here.app`.

## Build and test

Requires Xcode with the macOS SDK, Swift, and Python 3. No third-party libraries are required.

```sh
./scripts/build.sh ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO
./scripts/test.sh
```

The build creates `dist/New Here.app`, compiles the embedded Finder extension, and signs both locally with an ad-hoc signature. Tests use `.build/test-checks`; build intermediates use `.build/xcode`. Set `NEWHERE_BUILD_DIR`, `NEWHERE_OUTPUT_DIR`, or `NEWHERE_TEST_DIR` to choose other locations.

The supplied Xcode project is also usable directly. `scripts/generate-project.py` regenerates it, its shared scheme, and the property lists from the checked-in source list. `Package.swift` contains the standalone file-creation core and its tests. `scripts/make-icon.swift` generates the app icon from Apple's SF Symbol `doc.badge.plus`; pass an iconset directory, then run `iconutil -c icns` to produce Assets/AppIcon.icns.

The executable targets macOS 13 and later and contains Intel and Apple Silicon slices. Runtime checks were performed on this Apple Silicon Mac running macOS 27.2; older macOS releases and Intel runtime behavior remain untested. The personal configuration is locally signed. The Store configuration uses Apple signing; a TestFlight release additionally requires a processed upload in App Store Connect.

## TestFlight and the free App Store app

The App Store Connect listing is **New Here: Files & Clipboard** ([TestFlight](https://appstoreconnect.apple.com/teams/d03d2a61-15d5-4cd3-aeae-20bca74d0f99/apps/6820515669/testflight)). The local app remains named New Here.

Use the `NewHereStore` scheme for the sandboxed Apple-signed build. The Store version asks you to choose a destination folder once and remembers access for later actions; choosing a parent folder covers its descendants. The personal build remains available through `scripts/build.sh`. See the [release guide](docs/RELEASE.md) for the T2 team, archive/upload commands, TestFlight verification, and the intended Free App Store price.

## Architecture and verification

The Finder extension contributes menus and sends percent-encoded `newhere://create` requests to the companion app. It does not save files or read the clipboard. The app validates requests, processes them serially, gathers optional naming input, and creates files exclusively using Foundation's `withoutOverwriting` option. Finder Services calls the same creation queue.

- [Validation](docs/VALIDATION.md): observed checks and their limits.
- [Architecture decision](docs/ai/decisions/001-finder-integration.md): Finder Sync, app, and Services responsibilities.
- [Product brief](PRODUCT.md) and [native design conventions](DESIGN.md).

## Good next additions

1. Custom templates, including README, meeting notes, task lists, and project folders, with date and filename variables.
2. Save an image and copy its relative Markdown image link in one action.
3. Show or hide the additional file types while keeping Markdown first.
4. Local image-to-text recognition using Apple's Vision framework.
5. Optional keyboard shortcuts for the frequent actions.

These are suggestions and are not implemented in version 1.0.
