import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getSelectedFinderItems, LocalStorage } from "@raycast/api";
import { runAppleScript } from "@raycast/utils";

export type DestinationSource =
  | "finder-selection"
  | "finder-selection-parent"
  | "finder-window"
  | "custom"
  | "fallback"
  | "desktop";

export interface ResolvedDestination {
  directory: string;
  source: DestinationSource;
  sourceLabel: string;
}

const RECENT_FOLDERS_KEY = "new-here:recent-folders";
const MAX_RECENT_FOLDERS = 8;

/**
 * Common macOS bundle/package extensions that appear as directories on disk
 * but should be treated like files (create beside them, not inside them).
 */
const MACOS_PACKAGE_EXTENSIONS = new Set([
  ".app",
  ".appex",
  ".bundle",
  ".framework",
  ".kext",
  ".key",
  ".numbers",
  ".pages",
  ".photoslibrary",
  ".pkg",
  ".playground",
  ".plugin",
  ".prefpane",
  ".rtfd",
  ".scptd",
  ".xcarchive",
  ".xcodeproj",
  ".xcworkspace",
]);

function isDirectoryNotPackage(targetPath: string): boolean {
  try {
    const stat = fs.statSync(targetPath);
    if (!stat.isDirectory()) return false;
    const ext = path.extname(targetPath).toLowerCase();
    return !MACOS_PACKAGE_EXTENSIONS.has(ext);
  } catch {
    return false;
  }
}

function isExistingDirectory(
  targetPath: string | undefined,
): targetPath is string {
  if (!targetPath) return false;
  try {
    return fs.statSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

async function getFrontFinderWindowDirectory(): Promise<string | null> {
  const script = `
with timeout of 2 seconds
  tell application "Finder"
    if (count of Finder windows) is 0 then return ""
    return POSIX path of (target of front Finder window as alias)
  end tell
end timeout
`;
  try {
    const result = (await runAppleScript(script)).trim();
    if (!result || !result.startsWith("/") || result.includes("\0")) {
      return null;
    }
    const normalized = path.resolve(result);
    return isExistingDirectory(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

/**
 * Resolves the destination folder using the same priority as New Here:
 * 1. Selected Finder folder (inside) or selected file/package (beside)
 * 2. Front Finder window (works in local folders and iCloud Drive)
 * 3. User-configured fallback folder preference
 * 4. ~/Desktop
 */
export async function resolveDestinationFolder(
  fallbackFolder?: string,
): Promise<ResolvedDestination> {
  try {
    const selectedItems = await getSelectedFinderItems();
    if (selectedItems.length > 0) {
      const firstPath = path.resolve(selectedItems[0].path);
      if (isDirectoryNotPackage(firstPath)) {
        return {
          directory: firstPath,
          source: "finder-selection",
          sourceLabel: "Selected Finder folder",
        };
      }
      const parentDir = path.dirname(firstPath);
      if (isExistingDirectory(parentDir)) {
        return {
          directory: parentDir,
          source: "finder-selection-parent",
          sourceLabel: "Beside selected Finder item",
        };
      }
    }
  } catch {
    // Finder may have no selection or not be open; fall through to front window.
  }

  const frontWindowDir = await getFrontFinderWindowDirectory();
  if (frontWindowDir) {
    return {
      directory: frontWindowDir,
      source: "finder-window",
      sourceLabel: "Front Finder window",
    };
  }

  if (fallbackFolder) {
    const expanded = expandHomePath(fallbackFolder);
    if (isExistingDirectory(expanded)) {
      return {
        directory: expanded,
        source: "fallback",
        sourceLabel: "Fallback folder",
      };
    }
  }

  const desktop = path.join(os.homedir(), "Desktop");
  if (isExistingDirectory(desktop)) {
    return {
      directory: desktop,
      source: "desktop",
      sourceLabel: "Desktop (no Finder window open)",
    };
  }

  return {
    directory: os.homedir(),
    source: "desktop",
    sourceLabel: "Home folder",
  };
}

export function expandHomePath(inputPath: string): string {
  const trimmed = inputPath.trim();
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/")) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return path.resolve(trimmed);
}

export function abbreviateHomePath(targetPath: string): string {
  const home = os.homedir();
  if (targetPath === home) return "~";
  if (targetPath.startsWith(`${home}/`)) {
    return `~/${targetPath.slice(home.length + 1)}`;
  }
  return targetPath;
}

export async function getRecentFolders(): Promise<string[]> {
  const raw = await LocalStorage.getItem<string>(RECENT_FOLDERS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string =>
        typeof item === "string" && isExistingDirectory(item),
    );
  } catch {
    return [];
  }
}

export async function rememberRecentFolder(directory: string): Promise<void> {
  const normalized = path.resolve(directory);
  if (!isExistingDirectory(normalized)) return;
  const existing = await getRecentFolders();
  const next = [
    normalized,
    ...existing.filter((item) => item !== normalized),
  ].slice(0, MAX_RECENT_FOLDERS);
  await LocalStorage.setItem(RECENT_FOLDERS_KEY, JSON.stringify(next));
}
