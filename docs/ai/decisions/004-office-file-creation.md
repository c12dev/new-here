# Create Office starter files locally as OOXML packages

Status: implemented locally, 2026-11-04, for the requested Office-file support. Extends [decision 001](001-finder-integration.md) and retains the Store access boundary in [decision 002](002-store-distribution.md) and optional Finder integration in [decision 003](003-icloud-creation-options.md). No earlier decision is superseded. Release and editor acceptance are tracked separately in [Validation](../../VALIDATION.md).

## Context

The user requested creation of new Office files alongside the existing notes, images, and text formats. Empty files with Office extensions are not useful documents: these formats require related XML parts inside a ZIP package. Creation must remain available offline and in the Store sandbox without depending on an installed Office app or requesting Office automation access.

## Decision

Add `word`, `excel`, and `powerpoint` creation actions using `.docx`, `.xlsx`, and `.pptx`. Keep Markdown first and Image from Clipboard second. The actions join the existing strict `newhere://create` and `newhere://toolbar` contracts and share the same serialized naming, folder authorization, and exclusive-write path. No new permission or remote service is introduced.

`Sources/NewHereCore/OfficeDocument.swift` generates fixed starter packages entirely in memory:

- Word contains one blank paragraph and page settings.
- Excel contains a workbook related to one empty worksheet, Sheet1, with A1 selected.
- PowerPoint contains one blank 16:9 slide, its blank layout, slide master, theme, presentation properties, and their relationships.

Every package has content-type declarations and a root document relationship. Parts use the Office Open XML transitional namespaces. Payloads contain no macros, author metadata, external relationship targets, or user-provided XML. The private ZIP writer uses the stored method, CRC32 checksums, a central directory, and a fixed valid timestamp. Static payloads are generated once and reused; creation never invokes a subprocess or writes intermediate files.

## Rationale and alternatives

Fixed XML is readable and reviewable with the source, and the small blank documents do not benefit enough from compression to justify another runtime library. A bundled binary template would also work, but would make part changes harder to review and add resource-packaging requirements to both build paths. An Office automation approach would require installed applications, permissions, and UI/process coordination for an action that can be local and deterministic. A general-purpose document-generation dependency would add maintenance and distribution cost beyond these three fixed starters.

The ZIP implementation is deliberately private and limited to trusted starter parts. It is not an archive reader or a public general-purpose archive API. Any future importable templates, user-authored content, or larger packages need their own bounds, escaping, relationship, and compatibility assessment rather than silently extending this writer's scope.

## Consequences and verification

Creating a file does not require Microsoft Office, but editing it requires a compatible editor. Legacy `.doc`, `.xls`, and `.ppt` and custom template import are outside this change. These starter files are intentionally blank; they do not clone an installed editor's personal defaults.

[OfficeDocumentTests](../../../Tests/NewHereCoreTests/OfficeDocumentTests.swift) independently invoke the system ZIP reader to check archive integrity and CRCs, parse every XML part, check internal relationship targets and explicit references, inspect blank content and theme structure, and verify safe naming and URL round trips. Existing file-creation tests continue to cover no-overwrite behavior. These checks establish package integrity and the tested structural properties; they are not a complete schema-conformance or editor-compatibility certification. Native editor checks and release evidence belong in Validation.

Evidence: implementation and tests in the local working changes based on `b4ee2a9b2c125ea14a7a3cd5346cd73640b0f996`. Format references consulted on 2026-11-04:

- [Microsoft: WordprocessingML structure](https://learn.microsoft.com/en-us/office/open-xml/word/structure-of-a-wordprocessingml-document)
- [Microsoft: SpreadsheetML structure](https://learn.microsoft.com/en-us/office/open-xml/spreadsheet/structure-of-a-spreadsheetml-document)
- [Microsoft: PresentationML structure](https://learn.microsoft.com/en-us/office/open-xml/presentation/structure-of-a-presentationml-document)
- [Microsoft: creating a presentation package](https://learn.microsoft.com/en-us/office/open-xml/presentation/how-to-create-a-presentation-document-by-providing-a-file-name)
