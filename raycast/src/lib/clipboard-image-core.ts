import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ImageFormat } from "./actions";
import {
  FileCreationError,
  parseRelativeTarget,
  ResolvedFileTarget,
  validateDirectory,
} from "./file-creator";

const execFileAsync = promisify(execFile);

export interface ClipboardImageInspection {
  available: boolean;
  width?: number;
  height?: number;
  sourceFormat?: string;
  byteCount?: number;
  previewPath?: string;
}

export interface ClipboardImageSaveResult {
  target: ResolvedFileTarget;
  width: number;
  height: number;
  byteCount: number;
}

let compilePromise: Promise<string> | null = null;
let compiledKey: string | null = null;

/**
 * Compiles assets/clipboard-image.swift once into cacheDir keyed by a hash of the Swift source.
 * Subsequent invocations execute the native binary directly (~15ms).
 */
export async function ensureClipboardHelperBinary(
  swiftSourcePath: string,
  cacheDir: string,
): Promise<string> {
  const source = fs.readFileSync(swiftSourcePath, "utf8");
  const hash = crypto
    .createHash("sha256")
    .update(source)
    .digest("hex")
    .slice(0, 16);
  const binaryPath = path.join(cacheDir, `clipboard-image-${hash}`);

  if (fs.existsSync(binaryPath)) {
    return binaryPath;
  }

  if (compilePromise && compiledKey === binaryPath) {
    return compilePromise;
  }

  compiledKey = binaryPath;
  compilePromise = (async () => {
    fs.mkdirSync(cacheDir, { recursive: true });
    const tempOutput = `${binaryPath}.${process.pid}.tmp`;
    try {
      await execFileAsync(
        "/usr/bin/swiftc",
        ["-O", swiftSourcePath, "-o", tempOutput],
        {
          timeout: 30_000,
        },
      );
      fs.chmodSync(tempOutput, 0o755);
      try {
        fs.renameSync(tempOutput, binaryPath);
      } catch {
        // Another invocation may have already placed the binary.
        if (fs.existsSync(tempOutput)) fs.unlinkSync(tempOutput);
      }
      return binaryPath;
    } catch (error) {
      if (fs.existsSync(tempOutput)) fs.unlinkSync(tempOutput);
      throw error;
    } finally {
      compilePromise = null;
      compiledKey = null;
    }
  })();

  return compilePromise;
}

async function runHelper(
  swiftSourcePath: string,
  cacheDir: string,
  args: string[],
): Promise<{ stdout: string; exitCode: number }> {
  const binaryPath = await ensureClipboardHelperBinary(
    swiftSourcePath,
    cacheDir,
  );
  try {
    const { stdout } = await execFileAsync(binaryPath, args, {
      timeout: 10_000,
    });
    return { stdout: stdout.trim(), exitCode: 0 };
  } catch (error) {
    const execError = error as NodeJS.ErrnoException & {
      stdout?: string;
      code?: number | string;
    };
    if (
      typeof execError.stdout === "string" &&
      execError.stdout.trim().length > 0
    ) {
      return {
        stdout: execError.stdout.trim(),
        exitCode: typeof execError.code === "number" ? execError.code : 1,
      };
    }
    throw error;
  }
}

export async function inspectClipboardImageWithHelper(params: {
  swiftSourcePath: string;
  cacheDir: string;
  previewPath?: string;
  pasteboardName?: string;
}): Promise<ClipboardImageInspection> {
  const args: string[] = [];
  if (params.pasteboardName) {
    args.push("--pasteboard", params.pasteboardName);
  }
  args.push("inspect");
  if (params.previewPath) {
    args.push(params.previewPath);
  }

  const { stdout } = await runHelper(
    params.swiftSourcePath,
    params.cacheDir,
    args,
  );
  try {
    return JSON.parse(stdout) as ClipboardImageInspection;
  } catch {
    return { available: false };
  }
}

/**
 * Saves the clipboard image using New Here's exact lossless PNG / white-background JPEG logic
 * and exclusive no-overwrite collision numbering.
 */
export async function saveClipboardImageWithHelper(params: {
  swiftSourcePath: string;
  cacheDir: string;
  directory: string;
  name: string;
  format: ImageFormat;
  allowNestedPaths?: boolean;
  pasteboardName?: string;
  now?: Date;
}): Promise<ClipboardImageSaveResult> {
  validateDirectory(params.directory);
  const { subdirectories, filename: requestedFilename } = parseRelativeTarget(
    params.name,
    params.format,
    {
      allowNestedPaths: params.allowNestedPaths,
      now: params.now,
    },
  );

  const targetDirectory =
    subdirectories.length > 0
      ? path.join(params.directory, ...subdirectories)
      : params.directory;
  const createsSubdirectories =
    subdirectories.length > 0 && !fs.existsSync(targetDirectory);

  const lastDot = requestedFilename.lastIndexOf(".");
  const base =
    lastDot > 0 ? requestedFilename.slice(0, lastDot) : requestedFilename;
  const extWithDot = lastDot > 0 ? requestedFilename.slice(lastDot) : "";

  for (let index = 1; index <= 1000; index++) {
    const candidate =
      index === 1 ? requestedFilename : `${base} ${index}${extWithDot}`;
    const fullPath = path.join(targetDirectory, candidate);
    if (fs.existsSync(fullPath)) {
      continue;
    }

    const args: string[] = [];
    if (params.pasteboardName) {
      args.push("--pasteboard", params.pasteboardName);
    }
    args.push("save", params.format, fullPath);

    const { stdout, exitCode } = await runHelper(
      params.swiftSourcePath,
      params.cacheDir,
      args,
    );
    let parsed: {
      ok?: boolean;
      code?: string;
      error?: string;
      width?: number;
      height?: number;
      byteCount?: number;
    };

    try {
      parsed = JSON.parse(stdout);
    } catch {
      throw new Error("Could not read response from clipboard image helper.");
    }

    if (exitCode === 0 && parsed.ok) {
      return {
        target: {
          baseDirectory: params.directory,
          targetDirectory,
          subdirectories,
          requestedFilename,
          finalFilename: candidate,
          fullPath,
          relativePath:
            subdirectories.length > 0
              ? path.posix.join(...subdirectories, candidate)
              : candidate,
          hasCollision: index > 1,
          createsSubdirectories,
        },
        width: parsed.width ?? 0,
        height: parsed.height ?? 0,
        byteCount: parsed.byteCount ?? 0,
      };
    }

    if (parsed.code === "FILE_EXISTS") {
      continue;
    }

    if (parsed.code === "MISSING_IMAGE") {
      throw new FileCreationError(
        "MISSING_IMAGE",
        parsed.error ??
          "There is no image on the clipboard. Copy an image or take a screenshot to the clipboard, then try again.",
      );
    }

    throw new Error(parsed.error ?? "Couldn't save the clipboard image.");
  }

  throw new FileCreationError(
    "TOO_MANY_COLLISIONS",
    "Too many files already use this name. Choose a different filename.",
  );
}
