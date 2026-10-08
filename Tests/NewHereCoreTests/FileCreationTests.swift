import Foundation
import XCTest
@testable import NewHereCore

final class FileCreationTests: XCTestCase {
    func directory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try? FileManager.default.removeItem(at: url) }
        return url
    }
    func testMenuStartsWithMarkdownThenImage() {
        XCTAssertEqual(Array(CreationAction.allCases.prefix(2)), [.markdown, .image])
    }
    func testExtensionsAndPathTraversal() throws {
        XCTAssertEqual(try FileCreator.filename("Notes", extension: "md"), "Notes.md")
        XCTAssertEqual(try FileCreator.filename("Notes.MD", extension: "md"), "Notes.MD")
        for value in ["", ".", "..", "../escape", "a/b", "a:b", "a\0b", "a\nb"] {
            XCTAssertThrowsError(try FileCreator.filename(value, extension: "md"))
        }
    }
    func testExistingFileIsNeverOverwritten() throws {
        let folder = try directory()
        let first = try FileCreator.create(data: Data("keep me".utf8), name: "Notes", extension: "md", in: folder)
        XCTAssertThrowsError(try FileCreator.create(data: Data("replacement".utf8), name: "Notes", extension: "md", in: folder))
        XCTAssertEqual(try String(contentsOf: first, encoding: .utf8), "keep me")
        let next = try FileCreator.create(data: Data(), name: "Notes", extension: "md", in: folder, unique: true)
        XCTAssertEqual(next.lastPathComponent, "Notes 2.md")
    }
    func testNumberedNameAndMissingFolder() throws {
        let folder = try directory()
        try FileCreator.create(data: Data(), name: "Untitled", extension: "txt", in: folder)
        XCTAssertEqual(try FileCreator.availableName("Untitled.txt", extension: "txt", in: folder), "Untitled 2.txt")
        XCTAssertThrowsError(try FileCreator.create(data: Data(), name: "note", extension: "md", in: folder.appendingPathComponent("absent")))
    }
    func testRequestRoundTripsUnusualFolderNames() throws {
        let folder = URL(fileURLWithPath: "/tmp/space & percent % # 日本語", isDirectory: true)
        let request = CreationRequest(action: .image, directory: folder)
        XCTAssertEqual(try CreationRequest(url: request.url), request)
        for value in ["https://create?action=markdown&directory=/tmp", "newhere://create?action=oops&directory=/tmp", "newhere://create?action=markdown&directory=relative", "newhere://create?action=markdown&action=image&directory=/tmp", "newhere://create/extra?action=markdown&directory=/tmp"] {
            XCTAssertThrowsError(try CreationRequest(url: URL(string: value)!))
        }
    }
    func testClipboardTextAndValidJSON() throws {
        let source = "# A note\n\n日本語 & emoji 🎉\n"
        XCTAssertEqual(String(data: try CreationAction.clipboardMarkdown.contents(clipboardText: source), encoding: .utf8), source)
        XCTAssertThrowsError(try CreationAction.clipboardMarkdown.contents())
        XCTAssertNotNil(try JSONSerialization.jsonObject(with: CreationAction.json.contents()))
        XCTAssertEqual(try CreationAction.markdown.contents().count, 0)
    }

    func testToolbarInvocationWithoutFolderAndExistingCreationRoute() throws {
        for action in CreationAction.allCases {
            let invocation = CreationInvocation.toolbar(action)
            XCTAssertEqual(try CreationInvocation(url: invocation.url), invocation)
        }
        let request = CreationRequest(action: .markdown, directory: URL(fileURLWithPath: "/tmp/cloud folder", isDirectory: true))
        XCTAssertEqual(try CreationInvocation(url: request.url), .create(request))
        for value in ["https://toolbar?action=markdown", "newhere://toolbar?action=oops", "newhere://toolbar?action=markdown&directory=/tmp", "newhere://toolbar/extra?action=markdown", "newhere://toolbar?action=image#fragment", "newhere://toolbar", "newhere://toolbar?action=markdown&action=image"] {
            XCTAssertThrowsError(try CreationInvocation(url: URL(string: value)!))
        }
    }
}
