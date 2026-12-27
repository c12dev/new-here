ObjC.import("AppKit");
ObjC.import("Foundation");
ObjC.import("stdlib");

function emitJSON(payload) {
  var text = JSON.stringify(payload) + "\n";
  var data = $(text).dataUsingEncoding($.NSUTF8StringEncoding);
  $.NSFileHandle.fileHandleWithStandardOutput.writeData(data);
}

function readClipboardImage(pasteboard) {
  var candidates = [
    { type: $.NSPasteboardTypePNG, label: "png", isPng: true },
    { type: $.NSPasteboardTypeTIFF, label: "tiff", isPng: false },
    { type: $("public.jpeg"), label: "jpeg", isPng: false },
  ];

  for (var i = 0; i < candidates.length; i++) {
    var candidate = candidates[i];
    var data = pasteboard.dataForType(candidate.type);
    if (data && !data.isNil()) {
      var bitmap = $.NSBitmapImageRep.imageRepWithData(data);
      if (bitmap && !bitmap.isNil()) {
        if (candidate.isPng) {
          return { png: data, bitmap: bitmap, sourceFormat: candidate.label };
        }
        var png = bitmap.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}));
        if (png && !png.isNil()) {
          return { png: png, bitmap: bitmap, sourceFormat: candidate.label };
        }
      }
    }
  }

  var classes = $([$.NSURL]);
  var options = $.NSMutableDictionary.dictionary;
  options.setObjectForKey($(true), $.NSPasteboardURLReadingFileURLsOnlyKey);
  var urls = pasteboard.readObjectsForClassesOptions(classes, options);

  if (urls && !urls.isNil() && Number(urls.count) === 1) {
    var fileURL = urls.objectAtIndex(0);
    var nsImage = $.NSImage.alloc.initWithContentsOfURL(fileURL);
    if (nsImage && !nsImage.isNil()) {
      var tiff = nsImage.TIFFRepresentation;
      if (tiff && !tiff.isNil()) {
        var fileBitmap = $.NSBitmapImageRep.imageRepWithData(tiff);
        if (fileBitmap && !fileBitmap.isNil()) {
          var filePng = fileBitmap.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}));
          if (filePng && !filePng.isNil()) {
            var ext = fileURL.pathExtension ? fileURL.pathExtension.js.toLowerCase() : "";
            return {
              png: filePng,
              bitmap: fileBitmap,
              sourceFormat: ext || "file",
            };
          }
        }
      }
    }
  }

  return null;
}

function encodeImage(image, format) {
  if (format !== "jpg") {
    return image.png;
  }

  var width = Number(image.bitmap.pixelsWide);
  var height = Number(image.bitmap.pixelsHigh);
  if (width <= 0 || height <= 0) {
    return null;
  }

  // Composite onto an opaque white 32-bit RGBA bitmap at exact pixel dimensions
  // before JPEG encoding so transparent pixels become pure white.
  var canvas = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null,
    width,
    height,
    8,
    4,
    true,
    false,
    $.NSCalibratedRGBColorSpace,
    0,
    0,
  );
  if (!canvas || canvas.isNil()) {
    return null;
  }

  canvas.size = $.NSMakeSize(width, height);
  var context = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(canvas);
  if (!context || context.isNil()) {
    return null;
  }

  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext(context);
  $.NSColor.whiteColor.setFill;
  $.NSRectFill($.NSMakeRect(0, 0, width, height));
  image.bitmap.drawInRectFromRectOperationFractionRespectFlippedHints(
    $.NSMakeRect(0, 0, width, height),
    $.NSZeroRect,
    $.NSCompositingOperationSourceOver,
    1.0,
    true,
    $({}),
  );
  context.flushGraphics;
  $.NSGraphicsContext.restoreGraphicsState;

  var props = $.NSMutableDictionary.dictionary;
  props.setObjectForKey($(0.92), $.NSImageCompressionFactor);
  var jpeg = canvas.representationUsingTypeProperties($.NSBitmapImageFileTypeJPEG, props);
  if (!jpeg || jpeg.isNil()) {
    return null;
  }
  return jpeg;
}

function run(argv) {
  var args = argv.slice();
  var pasteboard = $.NSPasteboard.generalPasteboard;

  if (args.length >= 2 && args[0] === "--pasteboard") {
    pasteboard = $.NSPasteboard.pasteboardWithName($(args[1]));
    args = args.slice(2);
  }

  if (args.length === 0) {
    emitJSON({
      ok: false,
      code: "INVALID_ARGS",
      error: "Usage: clipboard-image.jxa.js [--pasteboard NAME] <inspect [previewPath] | save <png|jpg> <outputPath>>",
    });
    $.exit(2);
  }

  var command = args[0];

  if (command === "inspect") {
    var image = readClipboardImage(pasteboard);
    if (!image) {
      emitJSON({ available: false });
      $.exit(0);
    }

    var response = {
      available: true,
      width: Number(image.bitmap.pixelsWide),
      height: Number(image.bitmap.pixelsHigh),
      sourceFormat: image.sourceFormat,
      byteCount: Number(image.png.length),
    };

    if (args.length >= 2 && args[1]) {
      var previewURL = $.NSURL.fileURLWithPath($(args[1]));
      var parentURL = previewURL.URLByDeletingLastPathComponent;
      $.NSFileManager.defaultManager.createDirectoryAtURLWithIntermediateDirectoriesAttributesError(
        parentURL,
        true,
        $({}),
        null,
      );
      if (image.png.writeToURLAtomically(previewURL, true)) {
        response.previewPath = args[1];
      }
    }

    emitJSON(response);
    $.exit(0);
  }

  if (command === "save") {
    if (args.length < 3) {
      emitJSON({ ok: false, code: "INVALID_ARGS", error: "Usage: save <png|jpg> <outputPath>" });
      $.exit(2);
    }

    var format = args[1] === "jpg" ? "jpg" : "png";
    var outputPath = args[2];
    var outputURL = $.NSURL.fileURLWithPath($(outputPath));

    var clipImage = readClipboardImage(pasteboard);
    if (!clipImage) {
      emitJSON({
        ok: false,
        code: "MISSING_IMAGE",
        error: "There is no image on the clipboard. Copy an image or take a screenshot to the clipboard, then try again.",
      });
      $.exit(1);
    }

    var encoded = encodeImage(clipImage, format);
    if (!encoded) {
      emitJSON({
        ok: false,
        code: "ENCODE_FAILED",
        error: "Could not encode the clipboard image.",
      });
      $.exit(1);
    }

    var outDirURL = outputURL.URLByDeletingLastPathComponent;
    var dirErr = Ref();
    var dirOk = $.NSFileManager.defaultManager.createDirectoryAtURLWithIntermediateDirectoriesAttributesError(
      outDirURL,
      true,
      $({}),
      dirErr,
    );
    if (!dirOk) {
      emitJSON({
        ok: false,
        code: "WRITE_FAILED",
        error: dirErr[0] ? dirErr[0].localizedDescription.js : "Could not create destination directory.",
      });
      $.exit(1);
    }

    var writeErr = Ref();
    // NSDataWritingWithoutOverwriting == 2 (O_EXCL atomic no-overwrite)
    var writeOk = encoded.writeToURLOptionsError(outputURL, $.NSDataWritingWithoutOverwriting, writeErr);
    if (!writeOk) {
      var errObj = writeErr[0];
      var isExists =
        errObj &&
        !errObj.isNil() &&
        errObj.domain.js === "NSCocoaErrorDomain" &&
        Number(errObj.code) === 516;
      emitJSON({
        ok: false,
        code: isExists ? "FILE_EXISTS" : "WRITE_FAILED",
        error: errObj && !errObj.isNil() ? errObj.localizedDescription.js : "Could not write image file.",
      });
      $.exit(1);
    }

    emitJSON({
      ok: true,
      width: Number(clipImage.bitmap.pixelsWide),
      height: Number(clipImage.bitmap.pixelsHigh),
      byteCount: Number(encoded.length),
      path: outputPath,
    });
    $.exit(0);
  }

  emitJSON({ ok: false, code: "INVALID_ARGS", error: "Unknown command: " + command });
  $.exit(2);
}
