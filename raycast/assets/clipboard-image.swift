import AppKit
import Foundation

struct DecodedImage {
    let png: Data
    let bitmap: NSBitmapImageRep
    let sourceFormat: String

    static func read(from pasteboard: NSPasteboard) -> DecodedImage? {
        let candidates: [(NSPasteboard.PasteboardType, String)] = [
            (.png, "png"),
            (.tiff, "tiff"),
            (NSPasteboard.PasteboardType("public.jpeg"), "jpeg"),
        ]
        for (type, label) in candidates {
            if let data = pasteboard.data(forType: type), let bitmap = NSBitmapImageRep(data: data) {
                if type == .png {
                    return DecodedImage(png: data, bitmap: bitmap, sourceFormat: label)
                }
                if let png = bitmap.representation(using: .png, properties: [:]) {
                    return DecodedImage(png: png, bitmap: bitmap, sourceFormat: label)
                }
            }
        }

        if let urls = pasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           urls.count == 1,
           let image = NSImage(contentsOf: urls[0]),
           let tiff = image.tiffRepresentation,
           let bitmap = NSBitmapImageRep(data: tiff),
           let png = bitmap.representation(using: .png, properties: [:]) {
            return DecodedImage(png: png, bitmap: bitmap, sourceFormat: urls[0].pathExtension.lowercased().isEmpty ? "file" : urls[0].pathExtension.lowercased())
        }

        return nil
    }

    func encoded(format: String) -> Data? {
        if format != "jpg" {
            return png
        }
        guard let source = bitmap.cgImage,
              let context = CGContext(
                data: nil,
                width: bitmap.pixelsWide,
                height: bitmap.pixelsHigh,
                bitsPerComponent: 8,
                bytesPerRow: 0,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
              ) else {
            return nil
        }
        let bounds = CGRect(x: 0, y: 0, width: bitmap.pixelsWide, height: bitmap.pixelsHigh)
        context.setFillColor(CGColor(gray: 1, alpha: 1))
        context.fill(bounds)
        context.draw(source, in: bounds)
        guard let flattened = context.makeImage(),
              let jpeg = NSBitmapImageRep(cgImage: flattened).representation(using: .jpeg, properties: [.compressionFactor: 0.92]) else {
            return nil
        }
        return jpeg
    }
}

func emitJSON(_ payload: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
          let text = String(data: data, encoding: .utf8) else {
        fputs("{\"ok\":false,\"error\":\"Failed to serialize response\"}\n", stderr)
        return
    }
    print(text)
}

var args = Array(CommandLine.arguments.dropFirst())
var pasteboard = NSPasteboard.general

if args.count >= 2 && args[0] == "--pasteboard" {
    pasteboard = NSPasteboard(name: NSPasteboard.Name(args[1]))
    args.removeFirst(2)
}

guard let command = args.first else {
    emitJSON(["ok": false, "code": "INVALID_ARGS", "error": "Usage: clipboard-image [--pasteboard NAME] <inspect [previewPath] | save <png|jpg> <outputPath>>"])
    exit(2)
}

switch command {
case "inspect":
    guard let image = DecodedImage.read(from: pasteboard) else {
        emitJSON(["available": false])
        exit(0)
    }
    var response: [String: Any] = [
        "available": true,
        "width": image.bitmap.pixelsWide,
        "height": image.bitmap.pixelsHigh,
        "sourceFormat": image.sourceFormat,
        "byteCount": image.png.count,
    ]
    if args.count >= 2 && !args[1].isEmpty {
        let previewURL = URL(fileURLWithPath: args[1])
        do {
            try FileManager.default.createDirectory(at: previewURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try image.png.write(to: previewURL, options: .atomic)
            response["previewPath"] = previewURL.path
        } catch {
            // Preview is best-effort; still report dimensions.
        }
    }
    emitJSON(response)
    exit(0)

case "save":
    guard args.count >= 3 else {
        emitJSON(["ok": false, "code": "INVALID_ARGS", "error": "Usage: save <png|jpg> <outputPath>"])
        exit(2)
    }
    let format = args[1] == "jpg" ? "jpg" : "png"
    let outputURL = URL(fileURLWithPath: args[2])

    guard let image = DecodedImage.read(from: pasteboard) else {
        emitJSON([
            "ok": false,
            "code": "MISSING_IMAGE",
            "error": "There is no image on the clipboard. Copy an image or take a screenshot to the clipboard, then try again.",
        ])
        exit(1)
    }

    guard let data = image.encoded(format: format) else {
        emitJSON([
            "ok": false,
            "code": "ENCODE_FAILED",
            "error": "Could not encode the clipboard image.",
        ])
        exit(1)
    }

    do {
        try FileManager.default.createDirectory(at: outputURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: outputURL, options: .withoutOverwriting)
        emitJSON([
            "ok": true,
            "width": image.bitmap.pixelsWide,
            "height": image.bitmap.pixelsHigh,
            "byteCount": data.count,
            "path": outputURL.path,
        ])
        exit(0)
    } catch let error as NSError {
        let code = (error.domain == NSCocoaErrorDomain && error.code == NSFileWriteFileExistsError) ? "FILE_EXISTS" : "WRITE_FAILED"
        emitJSON([
            "ok": false,
            "code": code,
            "error": error.localizedDescription,
        ])
        exit(1)
    }

default:
    emitJSON(["ok": false, "code": "INVALID_ARGS", "error": "Unknown command: \(command)"])
    exit(2)
}
