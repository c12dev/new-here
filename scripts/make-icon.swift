import AppKit
import Foundation

let application = NSApplication.shared
let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
let entries = [(16, "icon_16x16"), (32, "icon_16x16@2x"), (32, "icon_32x32"), (64, "icon_32x32@2x"), (128, "icon_128x128"), (256, "icon_128x128@2x"), (256, "icon_256x256"), (512, "icon_256x256@2x"), (512, "icon_512x512"), (1024, "icon_512x512@2x")]
for (pixels, name) in entries {
    let side = CGFloat(pixels)
    let image = NSImage(size: NSSize(width: side, height: side))
    image.lockFocus()
    NSColor(calibratedRed: 0.10, green: 0.32, blue: 0.72, alpha: 1).setFill()
    NSBezierPath(roundedRect: NSRect(x: side * 0.055, y: side * 0.055, width: side * 0.89, height: side * 0.89), xRadius: side * 0.20, yRadius: side * 0.20).fill()
    let symbol = NSImage(systemSymbolName: "doc.badge.plus", accessibilityDescription: nil)!
        .withSymbolConfiguration(NSImage.SymbolConfiguration(pointSize: side * 0.56, weight: .regular))!
        .withSymbolConfiguration(NSImage.SymbolConfiguration(paletteColors: [.white]))!
    symbol.draw(in: NSRect(x: side * 0.235, y: side * 0.22, width: side * 0.53, height: side * 0.57))
    image.unlockFocus()
    let source = NSBitmapImageRep(data: image.tiffRepresentation!)!.cgImage!
    let context = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8,
                            bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(source, in: CGRect(x: 0, y: 0, width: pixels, height: pixels))
    let bitmap = NSBitmapImageRep(cgImage: context.makeImage()!)
    try bitmap.representation(using: .png, properties: [:])!.write(to: destination.appendingPathComponent(name + ".png"))
}
