# New Here

A native Mac utility for creating notes, clipboard images, Word documents, Excel workbooks, PowerPoint presentations, and text files directly in a Finder folder. Markdown is the first choice; Image from Clipboard is second. Inspired by [Right Click App](https://apps.apple.com/us/app/right-click-app/id1353770134?mt=12), implemented with original Swift source and macOS controls.

## Use the app

1. Put **New Here.app** in Applications and open it.
2. If the window says the extension is disabled, choose **Enable in System Settings…** and enable New Here in Finder Extensions. The settings category varies by macOS release; the button opens Apple's extension management interface.
3. In a local Finder folder, right-click empty space and choose **New Here**, then a file type. Right-clicking a folder creates inside it; right-clicking a file or package, such as an app bundle, creates beside it.
4. Enter a name and click Create. The dialog previews the filename and checks it as you type. The extension is added automatically. Finder selects the saved file.

You can also use the app's **Create** section without enabling the extension. Choose a destination once, then create more files there during the same app session. Search by name or extension with **Command–F**; press Return when one type matches. Actions are grouped into Notes & Clipboard, Microsoft Office, and Text & Code. The latest saved file has **Reveal** and **Open** buttons. The destination and latest result reset when the app quits; Store folder-access grants are remembered separately.

The resizable window separates **Create**, **Finder & Shortcuts**, and **Settings**. **File → New File…** (**Command–N**) opens the shared type chooser. **Command–W** closes the window while the app and its global shortcut keep running.

The optional Finder toolbar button works independently of the context menu. In Finder, choose **View → Customize Toolbar** and drag **New Here** into the toolbar. Remove it there to turn this option off.

### Office files

| Action | File | Starting content |
| --- | --- | --- |
| Word Document | `.docx` | Blank document with an editable paragraph |
| Excel Workbook | `.xlsx` | One empty worksheet named Sheet1, starting at A1 |
| PowerPoint Presentation | `.pptx` | One blank widescreen slide with a layout, master, and theme |

Office files are created locally without Microsoft Office installed, a network connection, or an Office automation permission. They contain real Office Open XML packages and no macros or external content. Use a compatible editor to work on the files. Package integrity and structure are tested; editor-specific acceptance is tracked in [Validation](docs/VALIDATION.md). Legacy `.doc`, `.xls`, and `.ppt` formats and custom templates are not supported.

### iCloud and other cloud folders

Finder suppresses Finder Sync menus in iCloud-managed locations on the tested Mac. In an iCloud folder, right-click a folder or a file and choose **Services → New Here…**. The service presents the file types with Markdown first and Image from Clipboard second. It creates inside a selected folder or beside a selected file. Select exactly one item.

For empty iCloud folders, use the **Finder toolbar button** or **Control–Shift–N**. The shortcut opens a file-type chooser with Markdown first and Image from Clipboard second, followed by the other grouped types and their extensions. Keep New Here running; closing its window is fine. Finder’s **Command–Shift–N** remains New Folder.

In **Finder & Shortcuts**, enable **Use current Finder folder** and click **Allow Finder Access…** to let the app read the front Finder window’s location. Finder Automation permission is optional. With the option off, permission unavailable, or no usable Finder window, the app asks you to choose a folder instead. The Store app separately asks for a folder grant before saving when no remembered grant covers it.

The service still needs one selected file or folder; it does not appear on empty space. Direct creation buttons in New Here also let you choose any destination.

The iCloud Services fallback was tested on this Mac. Other cloud providers and external volumes have not been tested. [Apple's developer forum discussion](https://developer.apple.com/forums/thread/756711) covers Finder Sync limitations.

### Clipboard images

Copy an image, or use Control–Shift–Command–4 to take a selection screenshot to the clipboard, then choose **Image from Clipboard…**. A thumbnail is shown when filename prompting is enabled.

PNG is the default and preserves transparency. JPEG is available in settings and composites transparent pixels onto white. The decoder accepts PNG, TIFF, JPEG, and a single copied local image file. PNG clipboard data is preserved without recompression, including when the clipboard also contains TIFF. TIFF and other image files are encoded as PNG before optional JPEG conversion. The app reads the clipboard only when you request a clipboard action; it does not maintain clipboard history.

## Settings

- **Ask for a filename:** on by default. Turn it off to create immediately using an automatically numbered filename.
- **Open files after creating them:** open the file in its default Mac app after revealing it in Finder.
- **Clipboard image format:** PNG or JPEG.
- **Enable keyboard shortcut:** on by default, Control–Shift–N. Record a letter or number with Control, Option, or Command; Reset restores the default. Unavailable combinations show a status message. Command–Shift–N is reserved for Finder.
- **Use current Finder folder:** off by default. Optional Finder Automation access reads the current folder for shortcut and toolbar actions. Folder selection remains the fallback.

The menu also includes Markdown from Clipboard, Plain Text, JSON, CSV, and HTML. JSON starts with `{}`; HTML starts with a minimal page; Markdown, plain text, and CSV start empty. Clipboard Markdown preserves the copied text as UTF-8.

Existing files are never overwritten. Name collisions add ` 2`, ` 3`, and so on; the naming dialog previews the available name. Errors explain empty clipboards, unavailable destinations, invalid filenames, and file-system write failures. If the default editor cannot open a saved file, the app keeps the file and offers to reveal it in Finder.

## Project location

The working checkout is `~/vault/new-here`. Local app bundles and ZIP archives are retained in ignored `dist/`; development logs and Finder demos are retained in ignored `work/`. The installed app is in `/Applications/New Here.app`; local builds do not replace an installed TestFlight build.

## Build and test

Requires Xcode with the macOS SDK and Swift, plus `uv` to run the Python project generator. No third-party runtime libraries are required. Select a full Xcode developer directory; Command Line Tools alone do not provide the Xcode build and XCTest environment. If Xcode is at its usual location, use the per-shell setting below without changing the system selection:

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
./scripts/build.sh ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO
./scripts/test.sh
```

The build creates `dist/New Here.app`, compiles the embedded Finder extension, and signs both locally with an ad-hoc signature. Tests use `.build/test-checks`; build intermediates use `.build/xcode`. Set `NEWHERE_BUILD_DIR`, `NEWHERE_OUTPUT_DIR`, or `NEWHERE_TEST_DIR` to choose other locations.

The supplied Xcode project is also usable directly. `scripts/generate-project.py` discovers Swift files in `App/` and `Sources/NewHereCore/` and regenerates the project, shared schemes, and property lists. `Package.swift` contains the standalone file-creation core. Tests cover 13 core cases, including Office ZIP/XML structure and no-overwrite behavior, plus private-pasteboard and shortcut/recording harnesses. See [Validation](docs/VALIDATION.md) for executed checks and limits. `scripts/make-icon.swift` generates the app icon from Apple's SF Symbol `doc.badge.plus`; pass an iconset directory, then run `iconutil -c icns` to produce Assets/AppIcon.icns.

The executable targets macOS 13 and later and contains Intel and Apple Silicon slices. [Validation](docs/VALIDATION.md) records dated build and runtime environments; older macOS releases and Intel runtime behavior remain untested. The personal configuration is locally signed. The Store configuration uses Apple signing; a TestFlight release additionally requires a processed upload in App Store Connect.

## TestFlight and the free App Store app

The App Store Connect listing is **New Here: Files & Clipboard** ([TestFlight](https://appstoreconnect.apple.com/teams/d03d2a61-15d5-4cd3-aeae-20bca74d0f99/apps/6820515669/testflight)). The local app remains named New Here.

Use the `NewHereStore` scheme for the sandboxed Apple-signed build. The Store version asks you to choose a destination folder once and remembers access for later actions; choosing a parent folder covers its descendants. The personal build remains available through `scripts/build.sh`. See the [release guide](docs/RELEASE.md) for the T2 team, archive/upload commands, TestFlight verification, and the intended Free App Store price.

## Architecture and verification

The Finder extension contributes menus and sends percent-encoded `newhere://create` requests to the companion app. It does not save files or read the clipboard. The app validates requests, processes them serially, gathers optional naming input, and creates files exclusively using Foundation's `withoutOverwriting` option. Finder Services, toolbar, direct creation, and shortcuts share this queue, including their chooser dialogs. Optional automatic opening and the latest file's Open action also use the queue, retaining authorized folder access until opening completes and any error dialog closes. Toolbar invocations without a target use `newhere://toolbar`; the optional Finder Automation resolver or system picker determines the destination. The destination chosen in Create applies only to direct creation.

- [Validation](docs/VALIDATION.md): observed checks and their limits.
- [Architecture decision](docs/ai/decisions/001-finder-integration.md): Finder Sync, app, and Services responsibilities.
- [Office creation decision](docs/ai/decisions/004-office-file-creation.md): local OOXML generation, compatibility boundaries, and verification.
- [Product brief](PRODUCT.md) and [native design conventions](DESIGN.md).

## Good next additions

1. Custom templates, including README, meeting notes, task lists, and project folders, with date and filename variables.
2. Save an image and copy its relative Markdown image link in one action.
3. Show or hide the additional file types while keeping Markdown first.
4. Local image-to-text recognition using Apple's Vision framework.
5. Separate keyboard shortcuts for individual file types, in addition to the implemented chooser shortcut.

These are suggestions; the configurable file-type chooser shortcut is implemented.
