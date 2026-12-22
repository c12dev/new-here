import { Application, getPreferenceValues } from "@raycast/api";
import { ImageFormat } from "./actions";

export type AfterCreateAction = "reveal" | "open" | "editor" | "copy-path";

export interface ExtensionPreferences {
  askForName: boolean;
  imageFormat: ImageFormat;
  afterCreate: AfterCreateAction;
  preferredEditor?: Application;
  fallbackFolder?: string;
  templatesFolder?: string;
  copyMarkdownLinkOnImageSave: boolean;
}

export function getNewHerePreferences(): ExtensionPreferences {
  const raw = getPreferenceValues<Partial<ExtensionPreferences>>();
  return {
    askForName: raw.askForName ?? true,
    imageFormat: raw.imageFormat === "jpg" ? "jpg" : "png",
    afterCreate:
      raw.afterCreate === "open" ||
      raw.afterCreate === "editor" ||
      raw.afterCreate === "copy-path"
        ? raw.afterCreate
        : "reveal",
    preferredEditor: raw.preferredEditor,
    fallbackFolder: raw.fallbackFolder,
    templatesFolder: raw.templatesFolder,
    copyMarkdownLinkOnImageSave: raw.copyMarkdownLinkOnImageSave ?? false,
  };
}
