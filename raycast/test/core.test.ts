import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { CREATION_ACTIONS, getStaticActionContents, matchesActionQuery } from "../src/lib/actions";
import {
  inspectClipboardImageWithHelper,
  saveClipboardImageWithHelper,
} from "../src/lib/clipboard-image-core";
import {
  createFileExclusive,
  expandFilenameTokens,
  FileCreationError,
  formatMarkdownImageLink,
  looksLikeCustomFilename,
  parseRelativeTarget,
  resolveAvailableTarget,
} from "../src/lib/file-creator";
import {
  getExcelWorkbookBuffer,
  getPowerPointPresentationBuffer,
  getWordDocumentBuffer,
} from "../src/lib/office";
import { loadCustomTemplates, renderTemplateBuffer } from "../src/lib/templates";

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test("action order keeps Markdown first and Image from Clipboard second", () => {
  assert.equal(CREATION_ACTIONS.length, 10);
  assert.equal(CREATION_ACTIONS[0].id, "markdown");
  assert.equal(CREATION_ACTIONS[1].id, "image");
  assert.equal(CREATION_ACTIONS[2].id, "clipboardMarkdown");
  assert.equal(matchesActionQuery(CREATION_ACTIONS[4], "spreadsheet"), true);
  assert.equal(matchesActionQuery(CREATION_ACTIONS[5], "slides deck"), true);
});

test("OOXML packages (.docx, .xlsx, .pptx) pass zip integrity and contain expected parts", () => {
  const tmpDir = makeTempDir("newhere-ooxml-");
  try {
    const cases: Array<[string, Buffer, string[]]> = [
      ["test.docx", getWordDocumentBuffer(), ["[Content_Types].xml", "_rels/.rels", "word/document.xml"]],
      [
        "test.xlsx",
        getExcelWorkbookBuffer(),
        ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/_rels/workbook.xml.rels"],
      ],
      [
        "test.pptx",
        getPowerPointPresentationBuffer(),
        [
          "[Content_Types].xml",
          "_rels/.rels",
          "ppt/presentation.xml",
          "ppt/slides/slide1.xml",
          "ppt/slideLayouts/slideLayout1.xml",
          "ppt/slideMasters/slideMaster1.xml",
          "ppt/theme/theme1.xml",
        ],
      ],
    ];

    for (const [name, buffer, expectedParts] of cases) {
      const filePath = path.join(tmpDir, name);
      fs.writeFileSync(filePath, buffer);

      // Verify ZIP CRCs and structure with system unzip
      execFileSync("/usr/bin/unzip", ["-tq", filePath]);
      const listing = execFileSync("/usr/bin/unzip", ["-Z1", filePath], { encoding: "utf8" })
        .trim()
        .split("\n");
      for (const expectedPart of expectedParts) {
        assert.ok(listing.includes(expectedPart), `${name} missing ${expectedPart}`);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("filename validation, token expansion, and path traversal rejection", () => {
  const fixedDate = new Date(2026, 11, 22, 9, 5, 7);
  assert.equal(expandFilenameTokens("note-{{date}}-{{time}}", fixedDate), "note-2026-12-22-09-05-07");

  assert.deepEqual(parseRelativeTarget("notes", "md"), {
    subdirectories: [],
    filename: "notes.md",
  });
  assert.deepEqual(parseRelativeTarget("notes.MD", "md"), {
    subdirectories: [],
    filename: "notes.MD",
  });
  assert.deepEqual(parseRelativeTarget("2026/standup/daily", "md"), {
    subdirectories: ["2026", "standup"],
    filename: "daily.md",
  });
  assert.deepEqual(parseRelativeTarget("src/utils.ts", null), {
    subdirectories: ["src"],
    filename: "utils.ts",
  });

  for (const invalid of ["", "   ", "../escape", "a/../b", "/abs/path", "bad:name", "line\nbreak", "a\\b"]) {
    assert.throws(() => parseRelativeTarget(invalid, "md"), FileCreationError);
  }

  assert.equal(looksLikeCustomFilename("config.yaml"), true);
  assert.equal(looksLikeCustomFilename(".env"), true);
  assert.equal(looksLikeCustomFilename("sub/notes.md"), true);
  assert.equal(looksLikeCustomFilename("word"), false);
});

test("exclusive creation never overwrites and numbers collisions cleanly", () => {
  const tmpDir = makeTempDir("newhere-create-");
  try {
    const first = createFileExclusive({
      directory: tmpDir,
      name: "Notes",
      defaultExtension: "md",
      data: Buffer.from("first", "utf8"),
    });
    assert.equal(first.finalFilename, "Notes.md");
    assert.equal(first.hasCollision, false);

    const preview = resolveAvailableTarget(tmpDir, "Notes", "md");
    assert.equal(preview.finalFilename, "Notes 2.md");
    assert.equal(preview.hasCollision, true);

    const second = createFileExclusive({
      directory: tmpDir,
      name: "Notes",
      defaultExtension: "md",
      data: Buffer.from("second", "utf8"),
    });
    assert.equal(second.finalFilename, "Notes 2.md");
    assert.equal(second.hasCollision, true);
    assert.equal(fs.readFileSync(first.fullPath, "utf8"), "first");
    assert.equal(fs.readFileSync(second.fullPath, "utf8"), "second");

    // Nested directory shorthand
    const nested = createFileExclusive({
      directory: tmpDir,
      name: "nested/sub/doc",
      defaultExtension: "json",
      data: getStaticActionContents("json"),
    });
    assert.equal(nested.relativePath, "nested/sub/doc.json");
    assert.equal(fs.readFileSync(nested.fullPath, "utf8"), "{}\n");
    assert.equal(
      formatMarkdownImageLink(path.join(tmpDir, "nested", "My Shot.png"), tmpDir),
      "![My Shot](./nested/My%20Shot.png)",
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("custom templates expand variables for text files and copy binaries verbatim", () => {
  const tplDir = makeTempDir("newhere-tpl-");
  try {
    fs.writeFileSync(
      path.join(tplDir, "meeting-notes.md"),
      "# {{filename}} ({{date}})\n\nContext: {{clipboard}}\n",
      "utf8",
    );
    const docxBytes = getWordDocumentBuffer();
    fs.writeFileSync(path.join(tplDir, "letterhead.docx"), docxBytes);

    const templates = loadCustomTemplates(tplDir);
    assert.equal(templates.length, 2);

    const mdTemplate = templates.find((t) => t.filename === "meeting-notes.md");
    const docxTemplate = templates.find((t) => t.filename === "letterhead.docx");
    assert.ok(mdTemplate && mdTemplate.isText);
    assert.ok(docxTemplate && !docxTemplate.isText);

    const renderedMd = renderTemplateBuffer({
      template: mdTemplate,
      targetFilename: "Weekly Sync.md",
      clipboardText: "Launch checklist",
      now: new Date(2026, 11, 22, 10, 30, 0),
    }).toString("utf8");
    assert.equal(renderedMd, "# Weekly Sync (2026-12-22)\n\nContext: Launch checklist\n");

    const renderedDocx = renderTemplateBuffer({
      template: docxTemplate,
      targetFilename: "Proposal.docx",
    });
    assert.deepEqual(renderedDocx, docxBytes);
  } finally {
    fs.rmSync(tplDir, { recursive: true, force: true });
  }
});

test("JXA clipboard helper inspects and saves PNG/JPEG losslessly on a private pasteboard", async () => {
  const tmpDir = makeTempDir("newhere-clip-");
  const outDir = path.join(tmpDir, "out");
  fs.mkdirSync(outDir, { recursive: true });

  const scriptPath = path.resolve("assets/clipboard-image.jxa.js");
  const pasteboardName = `com.t2digital.newhere.raycast.test.${process.pid}.${Date.now()}`;

  try {
    // 1. Empty private pasteboard
    const emptyInspect = await inspectClipboardImageWithHelper({
      scriptPath,
      pasteboardName,
    });
    assert.equal(emptyInspect.available, false);

    // 2. Populate private pasteboard with a real 4x3 semi-transparent blue PNG via built-in osascript
    const pngPath = path.join(tmpDir, "seed.png");
    execFileSync("/usr/bin/osascript", [
      "-l",
      "JavaScript",
      "-e",
      `
ObjC.import("AppKit");
ObjC.import("Foundation");
function run(argv) {
  var rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, 4, 3, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0
  );
  rep.size = $.NSMakeSize(4, 3);
  var ctx = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext(ctx);
  $.NSColor.colorWithCalibratedRedGreenBlueAlpha(0, 0, 1, 0.5).setFill;
  $.NSRectFill($.NSMakeRect(0, 0, 4, 3));
  ctx.flushGraphics;
  $.NSGraphicsContext.restoreGraphicsState;
  var png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}));
  png.writeToFileAtomically($(argv[0]), true);
  var pb = $.NSPasteboard.pasteboardWithName($(argv[1]));
  pb.clearContents;
  pb.setDataForType(png, $.NSPasteboardTypePNG);
}
`,
      pngPath,
      pasteboardName,
    ]);
    const originalPng = fs.readFileSync(pngPath);

    const previewPath = path.join(tmpDir, "preview.png");
    const inspected = await inspectClipboardImageWithHelper({
      scriptPath,
      previewPath,
      pasteboardName,
    });
    assert.equal(inspected.available, true);
    assert.equal(inspected.width, 4);
    assert.equal(inspected.height, 3);
    assert.equal(inspected.sourceFormat, "png");
    assert.ok(fs.existsSync(previewPath));

    // 3. Save lossless PNG and verify exact bytes preserved
    const savedPng = await saveClipboardImageWithHelper({
      scriptPath,
      directory: outDir,
      name: "Shot",
      format: "png",
      pasteboardName,
    });
    assert.equal(savedPng.target.finalFilename, "Shot.png");
    assert.deepEqual(fs.readFileSync(savedPng.target.fullPath), originalPng);

    // 4. Collision numbering works for images too
    const savedPng2 = await saveClipboardImageWithHelper({
      scriptPath,
      directory: outDir,
      name: "Shot",
      format: "png",
      pasteboardName,
    });
    assert.equal(savedPng2.target.finalFilename, "Shot 2.png");

    // 5. JPEG conversion composites onto white (valid JPEG SOI header + lightened blue pixel)
    const savedJpg = await saveClipboardImageWithHelper({
      scriptPath,
      directory: outDir,
      name: "Shot",
      format: "jpg",
      pasteboardName,
    });
    const jpgBytes = fs.readFileSync(savedJpg.target.fullPath);
    assert.equal(savedJpg.target.finalFilename, "Shot.jpg");
    assert.equal(jpgBytes[0], 0xff);
    assert.equal(jpgBytes[1], 0xd8);
    assert.equal(jpgBytes[2], 0xff);

    const pixelJson = execFileSync(
      "/usr/bin/osascript",
      [
        "-l",
        "JavaScript",
        "-e",
        `
ObjC.import("AppKit");
ObjC.import("Foundation");
function run(argv) {
  var data = $.NSData.dataWithContentsOfFile($(argv[0]));
  var rep = $.NSBitmapImageRep.imageRepWithData(data);
  var c = rep.colorAtXY(1, 1).colorUsingColorSpace($.NSColorSpace.sRGBColorSpace);
  var text = JSON.stringify({ w: Number(rep.pixelsWide), h: Number(rep.pixelsHigh), r: Number(c.redComponent), g: Number(c.greenComponent), b: Number(c.blueComponent) }) + "\\n";
  $.NSFileHandle.fileHandleWithStandardOutput.writeData($(text).dataUsingEncoding($.NSUTF8StringEncoding));
}
`,
        savedJpg.target.fullPath,
      ],
      { encoding: "utf8" },
    ).trim();
    const pixel = JSON.parse(pixelJson) as { w: number; h: number; r: number; g: number; b: number };
    assert.equal(pixel.w, 4);
    assert.equal(pixel.h, 3);
    assert.ok(pixel.r > 0.35 && pixel.g > 0.35 && pixel.b > 0.85, `Expected white-composited blue, got ${pixelJson}`);
  } finally {
    execFileSync("/usr/bin/osascript", [
      "-l",
      "JavaScript",
      "-e",
      `ObjC.import("AppKit"); function run(argv) { $.NSPasteboard.pasteboardWithName($(argv[0])).releaseGlobally; }`,
      pasteboardName,
    ]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
