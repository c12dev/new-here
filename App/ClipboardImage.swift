import AppKit

struct ClipboardImage {
    let png: Data
    let bitmap: NSBitmapImageRep

    static func read(from pasteboard: NSPasteboard = .general) throws -> ClipboardImage {
        for type in [NSPasteboard.PasteboardType.png, .tiff, NSPasteboard.PasteboardType("public.jpeg")] {
            if let data = pasteboard.data(forType: type), let bitmap = NSBitmapImageRep(data: data) {
                // A copied PNG is already the output format. Keep its exact bytes
                // without spending time and memory encoding a discarded copy.
                if type == .png { return ClipboardImage(png: data, bitmap: bitmap) }
                if let png = bitmap.representation(using: .png, properties: [:]) {
                    return ClipboardImage(png: png, bitmap: bitmap)
                }
            }
        }
        if let urls = pasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL],
           urls.count == 1 {
            let scoped = urls[0].startAccessingSecurityScopedResource()
            defer { if scoped { urls[0].stopAccessingSecurityScopedResource() } }
            if let image = NSImage(contentsOf: urls[0]),
           let tiff = image.tiffRepresentation, let bitmap = NSBitmapImageRep(data: tiff),
           let png = bitmap.representation(using: .png, properties: [:]) {
            return ClipboardImage(png: png, bitmap: bitmap)
            }
        }
        throw CreationError.missingImage
    }

    func data(format: String) throws -> Data {
        if format != "jpg" { return png }
        // JPEG has no alpha channel. Composite against white at the original pixel dimensions.
        guard let source = bitmap.cgImage,
              let context = CGContext(data: nil, width: bitmap.pixelsWide, height: bitmap.pixelsHigh,
                bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { throw CreationError.missingImage }
        let bounds = CGRect(x: 0, y: 0, width: bitmap.pixelsWide, height: bitmap.pixelsHigh)
        context.setFillColor(CGColor(gray: 1, alpha: 1))
        context.fill(bounds)
        context.draw(source, in: bounds)
        guard let flattened = context.makeImage(),
              let jpeg = NSBitmapImageRep(cgImage: flattened).representation(using: .jpeg, properties: [.compressionFactor: 0.92]) else { throw CreationError.missingImage }
        return jpeg
    }
}
