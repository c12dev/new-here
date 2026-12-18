# New Here

<!-- impeccable:product-schema 1 -->

## Platform
macOS: native Finder extension and companion app.

## Stack
Swift, AppKit, SwiftUI, and Apple's Finder Sync framework. The file-creation core generates Office Open XML packages without third-party runtime libraries. Implementation follows the user's request for a Mac utility equivalent to Right Click App, expanded with Office file creation and workflow improvements.

## Users and Purpose
Create new files directly in a Finder folder, or choose a destination in the companion app and create several files there. Markdown stays first and clipboard images second. Word documents, Excel workbooks, and PowerPoint presentations join notes, text, JSON, CSV, and HTML.

## Capabilities and Constraints
The extension supplies Finder actions. The app handles naming, clipboard decoding, and saving. The following describes the local implementation as of 2026-11-04; distribution and runtime acceptance remain separate in [Validation](docs/VALIDATION.md).

| ID | Behavior and acceptance boundary |
| --- | --- |
| FR-001 | Every creation route offers Markdown first and Image from Clipboard second. Finder menus, Services, toolbar, shortcut, and companion app use the same supported actions. |
| FR-002 | Create `.docx`, `.xlsx`, and `.pptx` locally as real OOXML packages. Start with a blank Word paragraph, one empty Excel sheet, or one blank widescreen PowerPoint slide. Office need not be installed for creation. Legacy binary formats and custom templates are outside the implemented scope. |
| FR-003 | Never overwrite existing files. Number collisions and preview the available name while the user types. Keep invalid input in the dialog and disable Create until corrected. Cancellation writes nothing. |
| FR-004 | Read clipboard contents only for an explicit clipboard action. Keep no clipboard history. Preserve available PNG bytes; JPEG conversion uses a white background. |
| FR-005 | Offer searchable grouped actions and a visible destination in Create. Reuse that destination for direct creation during the app session, and show the latest result with Reveal and Open. Neither value is a persistent recent-file history. |
| FR-006 | Serialize creation and chooser interactions. Folder selections create inside ordinary folders; files and document/app packages create beside the selected item. Optional current-Finder-folder access falls back to a picker. Store write grants remain separate from Finder Automation. |

Core package/creation/search checks live in [FileCreationTests](Tests/NewHereCoreTests/FileCreationTests.swift) and [OfficeDocumentTests](Tests/NewHereCoreTests/OfficeDocumentTests.swift). Clipboard and integration harnesses cover decoding, shortcut registration, and recorder behavior. Folder routing, naming-dialog, native-window, and editor acceptance are recorded in [Validation](docs/VALIDATION.md), not inferred from automated core tests.

## Reference
https://apps.apple.com/us/app/right-click-app/id1353770134?mt=12 (reviewed 2026-10-08). Native Finder interaction is the reference; its branding is not reused.

## Assumptions and Open Decisions
New Here is a working name. The user confirmed that filename prompting versus immediate creation must be configurable in settings. Prompting is the initial default. PNG is the default image format, with JPEG available. The local Office implementation follows [decision 004](docs/ai/decisions/004-office-file-creation.md); package tests do not establish compatibility with every editor or Office version.

Distribution is through the private T2-Digital-Solutions/new-here repository and Apple TestFlight; the saved App Store price is Free. Public App Store review is separate. The optional Finder toolbar and configurable Control–Shift–N shortcut provide creation routes in iCloud folders, where Finder suppresses Finder Sync context menus. Optional Finder Automation reads the current folder; the folder picker remains available without that permission. System controls and appearance follow native Mac conventions. Closing the companion window keeps the app running for Finder and keyboard actions.
