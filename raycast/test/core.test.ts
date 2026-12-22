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

test("Swift clipboard helper inspects and saves PNG/JPEG losslessly on a private pasteboard", async () => {
  const tmpDir = makeTempDir("newhere-clip-");
  const cacheDir = path.join(tmpDir, "bin");
  const outDir = path.join(tmpDir, "out");
  fs.mkdirSync(outDir, { recursive: true });

  const swiftSourcePath = path.resolve("assets/clipboard-image.swift");
  const pasteboardName = `com.t2digital.newhere.raycast.test.${process.pid}.${Date.now()}`;

  try {
    // 1. Empty private pasteboard
    const emptyInspect = await inspectClipboardImageWithHelper({
      swiftSourcePath,
      cacheDir,
      pasteboardName,
    });
    assert.equal(emptyInspect.available, false);

    // 2. Populate private pasteboard with a real 2x2 transparent PNG via swift
    const pngPath = path.join(tmpDir, "seed.png");
    execFileSync("/usr/bin/swift", [
      "-e",
      `
import AppKit
import Foundation
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 4, pixelsHigh: 3, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
let ctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = ctx
NSColor(calibratedRed: 0, green: 0, blue: 1, alpha: 0.5).setFill()
NSRect(x: 0, y: 0, width: 4, height: 3).fill()
NSGraphicsContext.restoreGraphicsState()
let png = rep.representation(using: .png, properties: [:])!
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
let pb = NSPasteboard(name: NSPasteboard.Name(CommandLine.arguments[2]))
pb.clearContents()
pb.setData(png, forType: .png)
`,
      pngPath,
      pasteboardName,
    ]);
    const originalPng = fs.readFileSync(pngPath);

    const previewPath = path.join(tmpDir, "preview.png");
    const inspected = await inspectClipboardImageWithHelper({
      swiftSourcePath,
      cacheDir,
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
      swiftSourcePath,
      cacheDir,
      directory: outDir,
      name: "Shot",
      format: "png",
      pasteboardName,
    });
    assert.equal(savedPng.target.finalFilename, "Shot.png");
    assert.deepEqual(fs.readFileSync(savedPng.target.fullPath), originalPng);

    // 4. Collision numbering works for images too
    const savedPng2 = await saveClipboardImageWithHelper({
      swiftSourcePath,
      cacheDir,
      directory: outDir,
      name: "Shot",
      format: "png",
      pasteboardName,
    });
    assert.equal(savedPng2.target.finalFilename, "Shot 2.png");

    // 5. JPEG conversion composites onto white (valid JPEG SOI header FF D8 FF)
    const savedJpg = await saveClipboardImageWithHelper({
      swiftSourcePath,
      cacheDir,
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
  } finally {
    execFileSync("/usr/bin/swift", [
      "-e",
      `import AppKit; NSPasteboard(name: NSPasteboard.Name(CommandLine.arguments[1])).releaseGlobally()`,
      pasteboardName,
    ]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
