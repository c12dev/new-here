import fs from "node:fs";
import path from "node:path";
import { environment } from "@raycast/api";
import { ImageFormat } from "./actions";
import {
  ClipboardImageInspection,
  ClipboardImageSaveResult,
  inspectClipboardImageWithHelper,
  saveClipboardImageWithHelper,
} from "./clipboard-image-core";

function getSwiftSourcePath(): string {
  return path.join(environment.assetsPath, "clipboard-image.swift");
}

function getCacheDir(): string {
  return path.join(environment.supportPath, "bin");
}

function getPreviewsDir(): string {
  return path.join(environment.supportPath, "previews");
}

export function clearClipboardPreviews(): void {
  const dir = getPreviewsDir();
  try {
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir)) {
      fs.rmSync(path.join(dir, file), { force: true });
    }
  } catch {
    // Best-effort cleanup only.
  }
}

export async function inspectClipboardImage(
  includePreview = true,
): Promise<ClipboardImageInspection> {
  clearClipboardPreviews();
  const previewPath = includePreview
    ? path.join(getPreviewsDir(), `clipboard-preview-${Date.now()}.png`)
    : undefined;
  return inspectClipboardImageWithHelper({
    swiftSourcePath: getSwiftSourcePath(),
    cacheDir: getCacheDir(),
    previewPath,
  });
}

export async function saveClipboardImage(params: {
  directory: string;
  name: string;
  format: ImageFormat;
  allowNestedPaths?: boolean;
}): Promise<ClipboardImageSaveResult> {
  return saveClipboardImageWithHelper({
    swiftSourcePath: getSwiftSourcePath(),
    cacheDir: getCacheDir(),
    ...params,
  });
}
