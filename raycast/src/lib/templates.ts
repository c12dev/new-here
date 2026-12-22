import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface CustomTemplate {
  id: string;
  title: string;
  filename: string;
  defaultName: string;
  extension: string | null;
  sourcePath: string;
  sizeBytes: number;
  isText: boolean;
}

const KNOWN_TEXT_EXTENSIONS = new Set([
  ".md",
  ".markdown",
  ".txt",
  ".json",
  ".jsonc",
  ".yaml",
  ".yml",
  ".toml",
  ".xml",
  ".html",
  ".htm",
  ".css",
  ".scss",
  ".csv",
  ".tsv",
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rb",
  ".go",
  ".rs",
  ".swift",
  ".sh",
  ".zsh",
  ".bash",
  ".sql",
  ".env",
  ".ini",
  ".cfg",
  ".conf",
  ".tex",
  ".org",
  ".rst",
]);

function expandHome(inputPath: string): string {
  const trimmed = inputPath.trim();
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/"))
    return path.join(os.homedir(), trimmed.slice(2));
  return path.resolve(trimmed);
}

function isLikelyTextBuffer(buffer: Buffer, ext: string): boolean {
  if (KNOWN_TEXT_EXTENSIONS.has(ext.toLowerCase())) {
    return true;
  }
  const sampleLength = Math.min(buffer.length, 4096);
  for (let i = 0; i < sampleLength; i++) {
    if (buffer[i] === 0) return false;
  }
  return true;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function loadCustomTemplates(
  templatesFolder?: string,
): CustomTemplate[] {
  if (!templatesFolder || !templatesFolder.trim()) {
    return [];
  }

  const resolvedDir = expandHome(templatesFolder);
  let entries: fs.Dirent[];
  try {
    if (!fs.statSync(resolvedDir).isDirectory()) return [];
    entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const templates: CustomTemplate[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const sourcePath = path.join(resolvedDir, entry.name);
    try {
      const stat = fs.statSync(sourcePath);
      const rawExt = path.extname(entry.name);
      const extWithoutDot = rawExt.length > 1 ? rawExt.slice(1) : null;
      const baseName = rawExt
        ? entry.name.slice(0, -rawExt.length)
        : entry.name;
      const sample = fs.readFileSync(sourcePath).subarray(0, 4096);
      const isText = isLikelyTextBuffer(sample, rawExt);

      templates.push({
        id: `template:${entry.name}`,
        title: baseName.replace(/[-_]+/g, " "),
        filename: entry.name,
        defaultName: baseName,
        extension:
          extWithoutDot && /^[A-Za-z0-9]+$/.test(extWithoutDot)
            ? extWithoutDot
            : null,
        sourcePath,
        sizeBytes: stat.size,
        isText,
      });
    } catch {
      // Skip unreadable entries.
    }
  }

  return templates.sort((a, b) => a.title.localeCompare(b.title));
}

export function renderTemplateBuffer(params: {
  template: CustomTemplate;
  targetFilename: string;
  clipboardText?: string;
  now?: Date;
}): Buffer {
  const raw = fs.readFileSync(params.template.sourcePath);
  if (!params.template.isText) {
    return raw;
  }

  const now = params.now ?? new Date();
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const time = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const datetime = `${date} ${time}`;
  const ext = path.extname(params.targetFilename);
  const stem = ext
    ? params.targetFilename.slice(0, -ext.length)
    : params.targetFilename;

  const text = raw
    .toString("utf8")
    .replace(/\{\{\s*datetime\s*\}\}/gi, datetime)
    .replace(/\{\{\s*date\s*\}\}/gi, date)
    .replace(/\{\{\s*time\s*\}\}/gi, time)
    .replace(/\{\{\s*filename\s*\}\}/gi, stem)
    .replace(/\{\{\s*fullname\s*\}\}/gi, params.targetFilename)
    .replace(/\{\{\s*clipboard\s*\}\}/gi, params.clipboardText ?? "");

  return Buffer.from(text, "utf8");
}
