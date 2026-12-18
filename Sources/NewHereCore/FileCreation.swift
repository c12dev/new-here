import Foundation

public enum CreationCategory: String, CaseIterable, Sendable {
    case notes, office, developer

    public var title: String {
        switch self {
        case .notes: return "Notes & Clipboard"
        case .office: return "Microsoft Office"
        case .developer: return "Text & Code"
        }
    }
}

public enum CreationAction: String, CaseIterable, Codable, Sendable {
    case markdown, image, clipboardMarkdown, word, excel, powerpoint, text, json, csv, html

    public var title: String {
        switch self {
        case .markdown: return "Markdown"
        case .image: return "Image from Clipboard"
        case .clipboardMarkdown: return "Markdown from Clipboard"
        case .word: return "Word Document"
        case .excel: return "Excel Workbook"
        case .powerpoint: return "PowerPoint Presentation"
        case .text: return "Plain Text"
        case .json: return "JSON"
        case .csv: return "CSV"
        case .html: return "HTML"
        }
    }

    public var symbol: String {
        switch self {
        case .markdown, .clipboardMarkdown: return "doc.text"
        case .image: return "photo"
        case .word: return "doc.richtext"
        case .excel: return "tablecells"
        case .powerpoint: return "rectangle.on.rectangle"
        case .text: return "doc.plaintext"
        case .json: return "curlybraces"
        case .csv: return "tablecells"
        case .html: return "chevron.left.forwardslash.chevron.right"
        }
    }

    public var fileExtension: String {
        switch self {
        case .markdown, .clipboardMarkdown: return "md"
        case .image: return "png"
        case .word: return "docx"
        case .excel: return "xlsx"
        case .powerpoint: return "pptx"
        case .text: return "txt"
        case .json: return "json"
        case .csv: return "csv"
        case .html: return "html"
        }
    }

    public var defaultName: String {
        switch self {
        case .image: return "Clipboard Image"
        case .clipboardMarkdown: return "Clipboard Note"
        case .word: return "Untitled Document"
        case .excel: return "Untitled Workbook"
        case .powerpoint: return "Untitled Presentation"
        default: return "Untitled"
        }
    }

    public var description: String {
        switch self {
        case .markdown: return "A blank .md file, ready for your notes."
        case .image: return "Save the copied image as PNG or JPEG."
        case .clipboardMarkdown: return "Save copied text directly to a .md file."
        case .word: return "A blank document, ready to write."
        case .excel: return "A fresh workbook with one empty sheet."
        case .powerpoint: return "A widescreen presentation with one blank slide."
        case .text: return "An empty .txt document."
        case .json: return "A valid JSON object to build on."
        case .csv: return "A blank comma-separated values file."
        case .html: return "A minimal HTML page with a title and body."
        }
    }

    public var category: CreationCategory {
        switch self {
        case .markdown, .image, .clipboardMarkdown: return .notes
        case .word, .excel, .powerpoint: return .office
        case .text, .json, .csv, .html: return .developer
        }
    }

    public func matches(search query: String) -> Bool {
        let aliases: String
        switch self {
        case .word: aliases = "Microsoft Office writing document"
        case .excel: aliases = "Microsoft Office spreadsheet cells table"
        case .powerpoint: aliases = "Microsoft Office slides deck presentation"
        case .image: aliases = "picture photo screenshot png jpeg jpg"
        default: aliases = ""
        }
        let searchable = "\(title) .\(fileExtension) \(description) \(category.title) \(aliases)"
        return query.split(whereSeparator: \.isWhitespace).allSatisfy {
            searchable.localizedCaseInsensitiveContains(String($0))
        }
    }

    public func contents(clipboardText: String? = nil) throws -> Data {
        switch self {
        case .image: throw CreationError.missingImage
        case .word: return OfficeDocument.word
        case .excel: return OfficeDocument.excel
        case .powerpoint: return OfficeDocument.powerpoint
        case .clipboardMarkdown:
            guard let clipboardText, !clipboardText.isEmpty else { throw CreationError.missingText }
            return Data(clipboardText.utf8)
        case .json: return Data("{}\n".utf8)
        case .html:
            return Data("<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Untitled</title>\n</head>\n<body>\n\n</body>\n</html>\n".utf8)
        default: return Data()
        }
    }
}

public enum CreationError: LocalizedError {
    case invalidName, invalidDirectory, missingImage, missingText, tooManyCollisions, malformedRequest

    public var errorDescription: String? {
        switch self {
        case .invalidName: return "Enter a filename without slashes, colons, or line breaks."
        case .invalidDirectory: return "This folder is unavailable. Choose an existing folder and try again."
        case .missingImage: return "There is no image on the clipboard. Copy an image or take a screenshot to the clipboard, then try again."
        case .missingText: return "There is no text on the clipboard. Copy some text, then try again."
        case .tooManyCollisions: return "Too many files already use this name. Choose a different filename."
        case .malformedRequest: return "The file-creation request is invalid. Try the action again from Finder."
        }
    }
}

public struct CreationRequest: Equatable, Sendable {
    public let action: CreationAction
    public let directory: URL

    public init(action: CreationAction, directory: URL) {
        self.action = action
        self.directory = directory
    }

    public var url: URL {
        var components = URLComponents()
        components.scheme = "newhere"
        components.host = "create"
        components.queryItems = [URLQueryItem(name: "action", value: action.rawValue), URLQueryItem(name: "directory", value: directory.path)]
        return components.url!
    }

    public init(url: URL) throws {
        guard url.scheme == "newhere", url.host == "create",
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.user == nil, components.password == nil, components.port == nil,
              components.path.isEmpty, components.fragment == nil,
              let items = components.queryItems, items.count == 2,
              let raw = items.first(where: { $0.name == "action" })?.value,
              let action = CreationAction(rawValue: raw),
              let path = items.first(where: { $0.name == "directory" })?.value,
              path.hasPrefix("/"), !path.contains("\0") else { throw CreationError.malformedRequest }
        self.init(action: action, directory: URL(fileURLWithPath: path, isDirectory: true))
    }
}

public enum CreationInvocation: Equatable, Sendable {
    case create(CreationRequest)
    case toolbar(CreationAction)

    public var url: URL {
        switch self {
        case .create(let request): return request.url
        case .toolbar(let action):
            var components = URLComponents()
            components.scheme = "newhere"
            components.host = "toolbar"
            components.queryItems = [URLQueryItem(name: "action", value: action.rawValue)]
            return components.url!
        }
    }

    public init(url: URL) throws {
        if url.host == "create" { self = .create(try CreationRequest(url: url)); return }
        guard url.scheme == "newhere", url.host == "toolbar",
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              components.user == nil, components.password == nil, components.port == nil,
              components.path.isEmpty, components.fragment == nil,
              let items = components.queryItems, items.count == 1,
              items[0].name == "action", let raw = items[0].value,
              let action = CreationAction(rawValue: raw) else { throw CreationError.malformedRequest }
        self = .toolbar(action)
    }
}

public enum FileCreator {
    public static func filename(_ name: String, extension ext: String) throws -> String {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, trimmed != ".", trimmed != "..",
              !trimmed.contains("/"), !trimmed.contains(":"),
              !trimmed.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }),
              !ext.isEmpty, ext.unicodeScalars.allSatisfy({ CharacterSet.alphanumerics.contains($0) }) else { throw CreationError.invalidName }
        return trimmed.lowercased().hasSuffix("." + ext.lowercased()) ? trimmed : trimmed + "." + ext
    }

    public static func validate(directory: URL) throws {
        guard directory.isFileURL else { throw CreationError.invalidDirectory }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: directory.path, isDirectory: &isDirectory), isDirectory.boolValue else { throw CreationError.invalidDirectory }
    }

    public static func availableName(_ name: String, extension ext: String, in directory: URL) throws -> String {
        try validate(directory: directory)
        let original = try filename(name, extension: ext)
        let base = (original as NSString).deletingPathExtension
        for index in 1...1000 {
            let candidate = index == 1 ? original : "\(base) \(index).\(ext)"
            if !FileManager.default.fileExists(atPath: directory.appendingPathComponent(candidate).path) { return candidate }
        }
        throw CreationError.tooManyCollisions
    }

    @discardableResult
    public static func create(data: Data, name: String, extension ext: String, in directory: URL, unique: Bool = false) throws -> URL {
        try validate(directory: directory)
        let original = try filename(name, extension: ext)
        let base = (original as NSString).deletingPathExtension
        for index in 1...(unique ? 1000 : 1) {
            let candidate = index == 1 ? original : "\(base) \(index).\(ext)"
            let url = directory.appendingPathComponent(candidate, isDirectory: false)
            do {
                try data.write(to: url, options: .withoutOverwriting)
                return url
            } catch let error as NSError {
                if unique && error.domain == NSCocoaErrorDomain && error.code == NSFileWriteFileExistsError { continue }
                throw error
            }
        }
        throw CreationError.tooManyCollisions
    }
}
