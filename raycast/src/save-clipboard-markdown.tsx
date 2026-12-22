import { Clipboard, LaunchProps, showToast, Toast } from "@raycast/api";
import { getActionSpec, getStaticActionContents } from "./lib/actions";
import { createFileExclusive } from "./lib/file-creator";
import { resolveDestinationFolder } from "./lib/finder";
import { handlePostCreate } from "./lib/post-create";
import { getNewHerePreferences } from "./lib/preferences";

interface Arguments {
  filename?: string;
}

export default async function SaveClipboardMarkdownCommand(
  props: LaunchProps<{ arguments: Arguments }>,
) {
  const preferences = getNewHerePreferences();
  const action = getActionSpec("clipboardMarkdown");
  const requestedName = props.arguments.filename?.trim() || action.defaultName;

  try {
    const clipboardText = await Clipboard.readText();
    const data = getStaticActionContents("clipboardMarkdown", clipboardText);
    const destination = await resolveDestinationFolder(
      preferences.fallbackFolder,
    );
    const target = createFileExclusive({
      directory: destination.directory,
      name: requestedName,
      defaultExtension: action.extension,
      data,
      allowNestedPaths: true,
    });
    await handlePostCreate({
      target,
      preferences,
      useHUD: true,
    });
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Couldn't save clipboard Markdown",
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
