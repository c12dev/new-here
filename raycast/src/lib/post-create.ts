import path from "node:path";
import {
  Clipboard,
  open,
  showHUD,
  showInFinder,
  showToast,
  Toast,
} from "@raycast/api";
import { formatMarkdownImageLink, ResolvedFileTarget } from "./file-creator";
import { rememberRecentFolder } from "./finder";
import { AfterCreateAction, ExtensionPreferences } from "./preferences";

export type PostCreateMode = AfterCreateAction | "copy-markdown-link";

export async function handlePostCreate(params: {
  target: ResolvedFileTarget;
  preferences: ExtensionPreferences;
  modeOverride?: PostCreateMode;
  useHUD?: boolean;
  isImage?: boolean;
}): Promise<void> {
  const { target, preferences, useHUD = false, isImage = false } = params;
  await rememberRecentFolder(target.baseDirectory);

  const shouldCopyMarkdownLink =
    params.modeOverride === "copy-markdown-link" ||
    (!params.modeOverride &&
      isImage &&
      preferences.copyMarkdownLinkOnImageSave);

  const effectiveMode: AfterCreateAction =
    params.modeOverride && params.modeOverride !== "copy-markdown-link"
      ? params.modeOverride
      : preferences.afterCreate;

  let summarySuffix = "";

  if (shouldCopyMarkdownLink) {
    const link = formatMarkdownImageLink(target.fullPath, target.baseDirectory);
    await Clipboard.copy(link);
    summarySuffix = " · Markdown link copied";
  }

  try {
    if (effectiveMode === "open") {
      await showInFinder(target.fullPath);
      await open(target.fullPath);
    } else if (effectiveMode === "editor") {
      if (preferences.preferredEditor) {
        await open(target.fullPath, preferences.preferredEditor);
      } else {
        await showInFinder(target.fullPath);
        await open(target.fullPath);
      }
    } else if (effectiveMode === "copy-path") {
      if (!shouldCopyMarkdownLink) {
        await Clipboard.copy(target.fullPath);
        summarySuffix = " · Path copied";
      }
      await showInFinder(target.fullPath);
    } else {
      await showInFinder(target.fullPath);
    }
  } catch (error) {
    // Preserve New Here's guarantee: if opening fails, tell the user the file was saved and reveal it.
    await showInFinder(target.fullPath);
    const message = error instanceof Error ? error.message : String(error);
    await showToast({
      style: Toast.Style.Failure,
      title: `Saved ${target.finalFilename}, but couldn't open`,
      message,
    });
    return;
  }

  const folderName =
    path.basename(target.baseDirectory) || target.baseDirectory;
  const title = `Created ${target.relativePath}${summarySuffix}`;

  if (useHUD) {
    await showHUD(title);
  } else {
    await showToast({
      style: Toast.Style.Success,
      title,
      message: `in ${folderName}`,
    });
  }
}
