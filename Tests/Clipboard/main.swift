import AppKit
import Darwin
setbuf(stdout, nil)

let application = NSApplication.shared
let pasteboard = NSPasteboard(name: NSPasteboard.Name("com.t2digital.newhere.tests.\(UUID().uuidString)"))
defer { pasteboard.releaseGlobally() }
let pixels = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 128, pixelsHigh: 96, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .calibratedRGB, bytesPerRow: 0, bitsPerPixel: 0)!
for y in 0..<96 {
    for x in 0..<128 {
        let offset = y * pixels.bytesPerRow + x * 4
        let color: [UInt8] = x < 64 ? [51, 153, 230, 255] : [0, 0, 0, 0]
        for component in 0..<4 { pixels.bitmapData![offset + component] = color[component] }
    }
}
let png = pixels.representation(using: .png, properties: [:])!
pasteboard.clearContents()
assert(pasteboard.setData(png, forType: .png))
print("png bytes: \(png.count), clipboard stored: \(pasteboard.data(forType: .png)?.count ?? 0)")
let read = try ClipboardImage.read(from: pasteboard)
assert(read.png == png)
assert(read.bitmap.pixelsWide == 128 && read.bitmap.pixelsHigh == 96)
print("PNG read passed")
let jpeg = try read.data(format: "jpg")
let converted = NSBitmapImageRep(data: jpeg)!
assert(converted.pixelsWide == 128 && converted.pixelsHigh == 96)
let white = converted.colorAt(x: 100, y: 40)!.usingColorSpace(.sRGB)!
assert(white.redComponent > 0.95 && white.greenComponent > 0.95 && white.blueComponent > 0.95)
pasteboard.clearContents()
pasteboard.setData(pixels.tiffRepresentation!, forType: .tiff)
print("JPEG passed; testing TIFF")
let tiffImage = try ClipboardImage.read(from: pasteboard)
assert(tiffImage.bitmap.pixelsWide == 128)
pasteboard.clearContents()
pasteboard.setData(jpeg, forType: NSPasteboard.PasteboardType("public.jpeg"))
let jpegImage = try ClipboardImage.read(from: pasteboard)
assert(jpegImage.bitmap.pixelsWide == 128 && jpegImage.bitmap.pixelsHigh == 96)
assert(NSBitmapImageRep(data: jpegImage.png) != nil)

let folder = FileManager.default.temporaryDirectory.appendingPathComponent("NewHereClipboard-" + UUID().uuidString, isDirectory: true)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
defer { try? FileManager.default.removeItem(at: folder) }
let imageURL = folder.appendingPathComponent("image.png")
try png.write(to: imageURL)
pasteboard.clearContents()
assert(pasteboard.writeObjects([imageURL as NSURL]))
let copiedFile = try ClipboardImage.read(from: pasteboard)
assert(copiedFile.bitmap.pixelsWide == 128 && copiedFile.bitmap.pixelsHigh == 96)
let secondURL = folder.appendingPathComponent("second.png")
try png.write(to: secondURL)
pasteboard.clearContents()
assert(pasteboard.writeObjects([imageURL as NSURL, secondURL as NSURL]))
do { _ = try ClipboardImage.read(from: pasteboard); fatalError("Ambiguous multiple image files were accepted") } catch CreationError.missingImage { }
pasteboard.clearContents()
do { _ = try ClipboardImage.read(from: pasteboard); fatalError("Empty clipboard was accepted") } catch CreationError.missingImage { }
print("PASS: PNG byte preservation, 128×96 dimensions, JPEG white alpha compositing, TIFF/JPEG conversion, copied image files, ambiguous selection, and empty clipboard handling")
