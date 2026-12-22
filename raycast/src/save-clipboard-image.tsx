import { LaunchProps, showToast, Toast } from "@raycast/api";
import { getActionSpec } from "./lib/actions";
import { saveClipboardImage } from "./lib/clipboard-image";
import { resolveDestinationFolder } from "./lib/finder";
import { handlePostCreate } from "./lib/post-create";
import { getNewHerePreferences } from "./lib/preferences";

interface Arguments {
  filename?: string;
}

export default async function SaveClipboardImageCommand(
  props: LaunchProps<{ arguments: Arguments }>,
) {
  const preferences = getNewHerePreferences();
  const action = getActionSpec("image");
  const requestedName = props.arguments.filename?.trim() || action.defaultName;

  try {
    const destination = await resolveDestinationFolder(
      preferences.fallbackFolder,
    );
    const saved = await saveClipboardImage({
      directory: destination.directory,
      name: requestedName,
      format: preferences.imageFormat,
      allowNestedPaths: true,
    });
    await handlePostCreate({
      target: saved.target,
      preferences,
      useHUD: true,
      isImage: true,
    });
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Couldn't save clipboard image",
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
