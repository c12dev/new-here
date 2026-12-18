import Foundation
import XCTest
@testable import NewHereCore

final class OfficeDocumentTests: XCTestCase {
    private let officeActions: [CreationAction] = [.word, .excel, .powerpoint]

    private func temporaryDirectory() throws -> URL {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        addTeardownBlock { try? FileManager.default.removeItem(at: directory) }
        return directory
    }

    private func unzip(_ arguments: [String]) throws {
        let task = Process()
        task.executableURL = URL(fileURLWithPath: "/usr/bin/unzip")
        task.arguments = arguments
        let output = Pipe()
        task.standardOutput = output
        task.standardError = output
        try task.run()
        let message = output.fileHandleForReading.readDataToEndOfFile()
        task.waitUntilExit()
        XCTAssertEqual(task.terminationStatus, 0, String(decoding: message, as: UTF8.self))
    }

    private func unpack(_ action: CreationAction) throws -> URL {
        let directory = try temporaryDirectory()
        let file = try FileCreator.create(data: action.contents(), name: "Starter", extension: action.fileExtension, in: directory)
        // System unzip independently verifies the central directory, entry lengths,
        // and CRC32 checksums instead of reusing the writer's ZIP implementation.
        try unzip(["-t", file.path])
        let unpacked = directory.appendingPathComponent("unpacked", isDirectory: true)
        try unzip(["-q", file.path, "-d", unpacked.path])
        return unpacked
    }

    private func document(_ relativePath: String, in directory: URL) throws -> XMLDocument {
        try XMLDocument(contentsOf: directory.appendingPathComponent(relativePath), options: [])
    }

    func testEveryOfficePackageHasValidXMLAndInternalRelationships() throws {
        for action in officeActions {
            let directory = try unpack(action)
            let paths = try FileManager.default.subpathsOfDirectory(atPath: directory.path)
                .filter { $0.hasSuffix(".xml") || $0.hasSuffix(".rels") }
            XCTAssertGreaterThan(paths.count, 2)
            for path in paths {
                let xml = try document(path, in: directory)
                XCTAssertNotNil(xml.rootElement(), path)
                guard path.hasSuffix(".rels") else { continue }
                let relationships = try xml.nodes(forXPath: "/*[local-name()='Relationships']/*[local-name()='Relationship']")
                var ids = Set<String>()
                let base = directory.appendingPathComponent(path).deletingLastPathComponent().deletingLastPathComponent()
                for node in relationships {
                    let relationship = try XCTUnwrap(node as? XMLElement)
                    let target = try XCTUnwrap(relationship.attribute(forName: "Target")?.stringValue)
                    let id = try XCTUnwrap(relationship.attribute(forName: "Id")?.stringValue)
                    XCTAssertTrue(ids.insert(id).inserted, "Duplicate relationship in \(path)")
                    XCTAssertNil(relationship.attribute(forName: "TargetMode"), "Starter files must not reference external data")
                    let resolved = base.appendingPathComponent(target).standardizedFileURL
                    XCTAssertTrue(resolved.path.hasPrefix(directory.path + "/"))
                    XCTAssertTrue(FileManager.default.fileExists(atPath: resolved.path), "Missing \(target) from \(path)")
                }
                // All explicit relationship references in the source XML resolve.
                if path != "_rels/.rels" {
                    let sourceName = String((path as NSString).lastPathComponent.dropLast(5))
                    let source = try XMLDocument(contentsOf: base.appendingPathComponent(sourceName), options: [])
                    for reference in try source.nodes(forXPath: "//@*[namespace-uri()='http://schemas.openxmlformats.org/officeDocument/2006/relationships']") {
                        XCTAssertTrue(ids.contains(reference.stringValue ?? ""), "Unresolved relationship in \(sourceName)")
                    }
                }
            }
            let types = try document("[Content_Types].xml", in: directory)
            for node in try types.nodes(forXPath: "/*[local-name()='Types']/*[local-name()='Override']") {
                let element = try XCTUnwrap(node as? XMLElement)
                let part = try XCTUnwrap(element.attribute(forName: "PartName")?.stringValue)
                XCTAssertTrue(part.hasPrefix("/"))
                XCTAssertTrue(paths.contains(String(part.dropFirst())), "Missing content-type part \(part)")
            }
            XCTAssertFalse(paths.contains { $0.lowercased().contains("vba") })
        }
    }

    func testWordStartsWithAnEditableBlankParagraph() throws {
        let directory = try unpack(.word)
        let xml = try document("word/document.xml", in: directory)
        XCTAssertEqual(try xml.nodes(forXPath: "/*[local-name()='document']/*[local-name()='body']/*[local-name()='p']").count, 1)
        XCTAssertEqual(try xml.nodes(forXPath: "//*[local-name()='t']").count, 0)
        XCTAssertEqual(try xml.nodes(forXPath: "//*[local-name()='sectPr']").count, 1)
    }

    func testExcelStartsWithOneEmptySheetAtA1() throws {
        let directory = try unpack(.excel)
        let workbook = try document("xl/workbook.xml", in: directory)
        let sheets = try workbook.nodes(forXPath: "//*[local-name()='sheet']")
        XCTAssertEqual(sheets.count, 1)
        XCTAssertEqual((sheets.first as? XMLElement)?.attribute(forName: "name")?.stringValue, "Sheet1")
        let sheet = try document("xl/worksheets/sheet1.xml", in: directory)
        XCTAssertEqual(try sheet.nodes(forXPath: "//*[local-name()='sheetData']").count, 1)
        XCTAssertEqual(try sheet.nodes(forXPath: "//*[local-name()='c']").count, 0)
        XCTAssertEqual(try sheet.nodes(forXPath: "//*[local-name()='selection']/@activeCell").first?.stringValue, "A1")
    }

    func testPowerPointHasOneBlankWidescreenSlideAndCompleteTheme() throws {
        let directory = try unpack(.powerpoint)
        let presentation = try document("ppt/presentation.xml", in: directory)
        XCTAssertEqual(try presentation.nodes(forXPath: "//*[local-name()='sldId']").count, 1)
        let size = try XCTUnwrap(try presentation.nodes(forXPath: "//*[local-name()='sldSz']").first as? XMLElement)
        let width = try XCTUnwrap(Double(size.attribute(forName: "cx")?.stringValue ?? ""))
        let height = try XCTUnwrap(Double(size.attribute(forName: "cy")?.stringValue ?? ""))
        XCTAssertEqual(width / height, 16.0 / 9.0, accuracy: 0.0001)
        let slide = try document("ppt/slides/slide1.xml", in: directory)
        XCTAssertEqual(try slide.nodes(forXPath: "//*[local-name()='spTree']").count, 1)
        XCTAssertEqual(try slide.nodes(forXPath: "//*[local-name()='sp']").count, 0)
        let theme = try document("ppt/theme/theme1.xml", in: directory)
        for list in ["fillStyleLst", "lnStyleLst", "effectStyleLst", "bgFillStyleLst"] {
            XCTAssertEqual(try theme.nodes(forXPath: "//*[local-name()='\(list)']/*").count, 3)
        }
        XCTAssertEqual(try theme.nodes(forXPath: "//*[local-name()='clrScheme']/*").count, 12)
    }

    func testOfficeFilesUseExistingSafeCreationAndURLRoutes() throws {
        let directory = try temporaryDirectory()
        for action in officeActions {
            let data = try action.contents()
            let original = try FileCreator.create(data: data, name: "Planning", extension: action.fileExtension, in: directory)
            let duplicate = try FileCreator.create(data: data, name: "Planning", extension: action.fileExtension, in: directory, unique: true)
            XCTAssertEqual(duplicate.lastPathComponent, "Planning 2.\(action.fileExtension)")
            XCTAssertEqual(try Data(contentsOf: original), data)
            XCTAssertThrowsError(try FileCreator.create(data: Data(), name: "Planning", extension: action.fileExtension, in: directory))
            let request = CreationRequest(action: action, directory: directory)
            XCTAssertEqual(try CreationRequest(url: request.url), request)
        }
    }

    func testOfficeSearchSupportsFamiliarNamesAndExtensions() {
        XCTAssertEqual(CreationAction.allCases.filter { $0.category == .office }, officeActions)
        XCTAssertTrue(CreationAction.word.matches(search: ".DOCX"))
        XCTAssertTrue(CreationAction.excel.matches(search: "spreadsheet"))
        XCTAssertTrue(CreationAction.powerpoint.matches(search: "office slides"))
        XCTAssertTrue(CreationAction.markdown.matches(search: "  "))
        XCTAssertFalse(CreationAction.word.matches(search: "spreadsheet"))
    }
}
