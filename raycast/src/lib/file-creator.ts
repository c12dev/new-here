import fs from "node:fs";
import path from "node:path";

export class FileCreationError extends Error {
  readonly code:
    | "INVALID_NAME"
    | "INVALID_DIRECTORY"
    | "MISSING_IMAGE"
    | "MISSING_TEXT"
    | "TOO_MANY_COLLISIONS";

  constructor(
    code:
      | "INVALID_NAME"
      | "INVALID_DIRECTORY"
      | "MISSING_IMAGE"
      | "MISSING_TEXT"
      | "TOO_MANY_COLLISIONS",
    message: string,
  ) {
    super(message);
    this.name = "FileCreationError";
    this.code = code;
  }
}

export interface ParsedTarget {
  subdirectories: string[];
  filename: string;
}

export interface ResolvedFileTarget {
  baseDirectory: string;
  targetDirectory: string;
  subdirectories: string[];
  requestedFilename: string;
  finalFilename: string;
  fullPath: string;
  relativePath: string;
  hasCollision: boolean;
  createsSubdirectories: boolean;
}

const EXTENSION_ALNUM_REGEX = /^[A-Za-z0-9]+$/;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Expands {{date}}, {{time}}, and {{datetime}} tokens in a filename or relative path.
 * Uses filesystem-safe separators (hyphens instead of colons).
 */
export function expandFilenameTokens(
  input: string,
  now: Date = new Date(),
): string {
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const time = `${pad2(now.getHours())}-${pad2(now.getMinutes())}-${pad2(now.getSeconds())}`;
  const datetime = `${date}_${time}`;
  return input
    .replace(/\{\{\s*datetime\s*\}\}/gi, datetime)
    .replace(/\{\{\s*date\s*\}\}/gi, date)
    .replace(/\{\{\s*time\s*\}\}/gi, time);
}

function validateSegment(segment: string): void {
  if (
    !segment ||
    segment === "." ||
    segment === ".." ||
    segment.includes(":") ||
    segment.includes("\\") ||
    hasControlChar(segment)
  ) {
    throw new FileCreationError(
      "INVALID_NAME",
      "Enter a valid name without colons, backslashes, control characters, or '..' segments.",
    );
  }
}

/**
 * Validates a filename or relative nested path (e.g. "notes" or "2026/standup").
 * When defaultExtension is provided, appends `.ext` unless already present.
 * When defaultExtension is null (custom file shorthand), keeps the exact filename.
 */
export function parseRelativeTarget(
  rawInput: string,
  defaultExtension: string | null,
  options: { allowNestedPaths?: boolean; now?: Date } = {},
): ParsedTarget {
  const allowNestedPaths = options.allowNestedPaths ?? true;
  const expanded = expandFilenameTokens(rawInput, options.now).trim();

  if (!expanded) {
    throw new FileCreationError("INVALID_NAME", "Enter a filename.");
  }
  if (expanded.startsWith("/") || expanded.endsWith("/")) {
    throw new FileCreationError(
      "INVALID_NAME",
      "Enter a relative filename without leading or trailing slashes.",
    );
  }
  if (
    expanded.includes("\\") ||
    expanded.includes(":") ||
    hasControlChar(expanded)
  ) {
    throw new FileCreationError(
      "INVALID_NAME",
      "Enter a filename without colons, backslashes, or line breaks.",
    );
  }

  const rawSegments = expanded.split("/");
  if (!allowNestedPaths && rawSegments.length > 1) {
    throw new FileCreationError(
      "INVALID_NAME",
      "Enter a filename without slashes, colons, or line breaks.",
    );
  }

  const segments = rawSegments.map((segment) => segment.trim());
  for (const segment of segments) {
    validateSegment(segment);
  }

  const subdirectories = segments.slice(0, -1);
  let filename = segments[segments.length - 1];

  if (defaultExtension !== null) {
    if (!EXTENSION_ALNUM_REGEX.test(defaultExtension)) {
      throw new FileCreationError("INVALID_NAME", "Invalid file extension.");
    }
    const suffix = `.${defaultExtension}`;
    if (!filename.toLowerCase().endsWith(suffix.toLowerCase())) {
      filename = `${filename}${suffix}`;
    }
  }

  return { subdirectories, filename };
}

/**
 * Splits a filename into base + extension for collision numbering.
 * Dotfiles without another dot (e.g. ".env") treat the entire name as base.
 */
function splitForNumbering(filename: string): {
  base: string;
  extWithDot: string;
} {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) {
    return { base: filename, extWithDot: "" };
  }
  return {
    base: filename.slice(0, lastDot),
    extWithDot: filename.slice(lastDot),
  };
}

export function validateDirectory(directory: string): void {
  try {
    const stat = fs.statSync(directory);
    if (!stat.isDirectory()) {
      throw new FileCreationError(
        "INVALID_DIRECTORY",
        "This folder is unavailable. Choose an existing folder and try again.",
      );
    }
  } catch (error) {
    if (error instanceof FileCreationError) throw error;
    throw new FileCreationError(
      "INVALID_DIRECTORY",
      "This folder is unavailable. Choose an existing folder and try again.",
    );
  }
}

export function resolveAvailableTarget(
  directory: string,
  rawInput: string,
  defaultExtension: string | null,
  options: { allowNestedPaths?: boolean; now?: Date } = {},
): ResolvedFileTarget {
  validateDirectory(directory);
  const { subdirectories, filename: requestedFilename } = parseRelativeTarget(
    rawInput,
    defaultExtension,
    options,
  );
  const targetDirectory =
    subdirectories.length > 0
      ? path.join(directory, ...subdirectories)
      : directory;
  const createsSubdirectories =
    subdirectories.length > 0 && !fs.existsSync(targetDirectory);

  const { base, extWithDot } = splitForNumbering(requestedFilename);

  for (let index = 1; index <= 1000; index++) {
    const candidate =
      index === 1 ? requestedFilename : `${base} ${index}${extWithDot}`;
    const fullPath = path.join(targetDirectory, candidate);
    if (!fs.existsSync(fullPath)) {
      return {
        baseDirectory: directory,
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
      };
    }
  }

  throw new FileCreationError(
    "TOO_MANY_COLLISIONS",
    "Too many files already use this name. Choose a different filename.",
  );
}

/**
 * Creates a file exclusively using O_EXCL ("wx") so existing files are never overwritten.
 * Automatically numbers colliding names ("Name 2.ext", "Name 3.ext", ...) and creates
 * intermediate directories when relative path shorthand is used.
 */
export function createFileExclusive(params: {
  directory: string;
  name: string;
  defaultExtension: string | null;
  data: Buffer;
  allowNestedPaths?: boolean;
  now?: Date;
}): ResolvedFileTarget {
  validateDirectory(params.directory);
  const { subdirectories, filename: requestedFilename } = parseRelativeTarget(
    params.name,
    params.defaultExtension,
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

  if (subdirectories.length > 0) {
    fs.mkdirSync(targetDirectory, { recursive: true });
  }

  const { base, extWithDot } = splitForNumbering(requestedFilename);

  for (let index = 1; index <= 1000; index++) {
    const candidate =
      index === 1 ? requestedFilename : `${base} ${index}${extWithDot}`;
    const fullPath = path.join(targetDirectory, candidate);
    try {
      fs.writeFileSync(fullPath, params.data, { flag: "wx" });
      return {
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
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "EEXIST") {
        continue;
      }
      throw error;
    }
  }

  throw new FileCreationError(
    "TOO_MANY_COLLISIONS",
    "Too many files already use this name. Choose a different filename.",
  );
}

/**
 * Formats a relative Markdown image link such as ![Screenshot](./Screenshot.png).
 */
export function formatMarkdownImageLink(
  fullPath: string,
  baseDirectory: string,
): string {
  const filename = path.basename(fullPath);
  const { base } = splitForNumbering(filename);
  const relative = path
    .relative(baseDirectory, fullPath)
    .split(path.sep)
    .join("/");
  const prefixed = relative.startsWith(".") ? relative : `./${relative}`;
  const encodedPath = prefixed
    .split("/")
    .map((segment) =>
      segment === "." || segment === ".."
        ? segment
        : encodeURIComponent(segment),
    )
    .join("/");
  const safeAlt = base.replace(/[[\]]/g, "");
  return `![${safeAlt}](${encodedPath})`;
}

/**
 * Heuristic for showing a "Custom File" shorthand row when the user types
 * a filename with an explicit extension, nested path, or dotfile in the search bar.
 */
export function looksLikeCustomFilename(query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 180) return false;
  if (
    trimmed.startsWith("/") ||
    trimmed.endsWith("/") ||
    trimmed.includes(":") ||
    trimmed.includes("\\")
  ) {
    return false;
  }
  if (trimmed.includes("/")) return true;
  if (/^\.[A-Za-z0-9_-]+$/.test(trimmed)) return true; // e.g. .env, .gitignore
  if (/^[^.\s].*\.[A-Za-z0-9]{1,12}$/.test(trimmed)) return true; // e.g. config.yaml, app.tsx
  return false;
}
