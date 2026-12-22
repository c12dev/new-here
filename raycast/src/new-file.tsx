import path from "node:path";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Action,
  ActionPanel,
  Clipboard,
  closeMainWindow,
  Color,
  Icon,
  Keyboard,
  List,
  openExtensionPreferences,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { DestinationForm } from "./components/DestinationForm";
import { FilenameForm } from "./components/FilenameForm";
import {
  CREATION_ACTIONS,
  CREATION_CATEGORIES,
  CreationActionId,
  CreationActionSpec,
  getEffectiveExtension,
  getStaticActionContents,
  matchesActionQuery,
} from "./lib/actions";
import {
  clearClipboardPreviews,
  inspectClipboardImage,
  saveClipboardImage,
} from "./lib/clipboard-image";
import { ClipboardImageInspection } from "./lib/clipboard-image-core";
import {
  createFileExclusive,
  looksLikeCustomFilename,
  resolveAvailableTarget,
} from "./lib/file-creator";
import {
  abbreviateHomePath,
  getRecentFolders,
  rememberRecentFolder,
  ResolvedDestination,
  resolveDestinationFolder,
} from "./lib/finder";
import { handlePostCreate, PostCreateMode } from "./lib/post-create";
import { getNewHerePreferences } from "./lib/preferences";
import {
  CustomTemplate,
  loadCustomTemplates,
  renderTemplateBuffer,
} from "./lib/templates";

function iconForAction(id: CreationActionId): {
  source: Icon;
  tintColor: Color;
} {
  switch (id) {
    case "markdown":
    case "clipboardMarkdown":
      return { source: Icon.Document, tintColor: Color.Blue };
    case "image":
      return { source: Icon.Image, tintColor: Color.Purple };
    case "word":
      return { source: Icon.TextDocument, tintColor: Color.Blue };
    case "excel":
      return { source: Icon.AppWindowGrid3x3, tintColor: Color.Green };
    case "powerpoint":
      return { source: Icon.AppWindow, tintColor: Color.Orange };
    case "text":
      return { source: Icon.Text, tintColor: Color.SecondaryText };
    case "json":
      return { source: Icon.CodeBlock, tintColor: Color.Yellow };
    case "csv":
      return { source: Icon.List, tintColor: Color.Green };
    case "html":
      return { source: Icon.Globe, tintColor: Color.Orange };
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function toFileUrl(filePath: string): string {
  return `file://${encodeURI(filePath)}`;
}

export default function NewFileCommand() {
  const preferences = getNewHerePreferences();
  const { push } = useNavigation();

  const [searchText, setSearchText] = useState("");
  const [isShowingDetail, setIsShowingDetail] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const [autoDestination, setAutoDestination] =
    useState<ResolvedDestination | null>(null);
  const [selectedDirectory, setSelectedDirectory] = useState<string>("");
  const [destinationSourceLabel, setDestinationSourceLabel] = useState<string>(
    "Resolving Finder folder…",
  );
  const [recentFolders, setRecentFolders] = useState<string[]>([]);

  const [clipboardImage, setClipboardImage] =
    useState<ClipboardImageInspection>({ available: false });
  const [clipboardText, setClipboardText] = useState<string | undefined>(
    undefined,
  );
  const [templates, setTemplates] = useState<CustomTemplate[]>([]);

  const refreshContext = useCallback(
    async (keepManualDestination = false) => {
      setIsLoading(true);
      try {
        const [dest, recents, text, image] = await Promise.all([
          resolveDestinationFolder(preferences.fallbackFolder),
          getRecentFolders(),
          Clipboard.readText().catch(() => undefined),
          inspectClipboardImage(true).catch((): ClipboardImageInspection => ({
            available: false,
          })),
        ]);
        setAutoDestination(dest);
        setRecentFolders(recents);
        setClipboardText(text);
        setClipboardImage(image);
        setTemplates(loadCustomTemplates(preferences.templatesFolder));

        if (!keepManualDestination) {
          setSelectedDirectory(dest.directory);
          setDestinationSourceLabel(dest.sourceLabel);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [preferences.fallbackFolder, preferences.templatesFolder],
  );

  useEffect(() => {
    void refreshContext(false);
    return () => {
      clearClipboardPreviews();
    };
  }, [refreshContext]);

  const activeDirectory = selectedDirectory || autoDestination?.directory || "";

  const handleSelectDestination = useCallback(
    async (directory: string, label: string) => {
      setSelectedDirectory(directory);
      setDestinationSourceLabel(label);
      await rememberRecentFolder(directory);
      setRecentFolders(await getRecentFolders());
    },
    [],
  );

  const executeBuiltInAction = useCallback(
    async (
      action: CreationActionSpec,
      enteredName: string,
      modeOverride?: PostCreateMode,
    ): Promise<boolean> => {
      if (!activeDirectory) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Destination folder not ready yet",
        });
        return false;
      }

      try {
        if (action.id === "image") {
          const saved = await saveClipboardImage({
            directory: activeDirectory,
            name: enteredName,
            format: preferences.imageFormat,
            allowNestedPaths: true,
          });
          await handlePostCreate({
            target: saved.target,
            preferences,
            modeOverride,
            isImage: true,
          });
        } else {
          const freshClipboardText =
            action.id === "clipboardMarkdown"
              ? await Clipboard.readText()
              : undefined;
          const data = getStaticActionContents(action.id, freshClipboardText);
          const target = createFileExclusive({
            directory: activeDirectory,
            name: enteredName,
            defaultExtension: getEffectiveExtension(
              action,
              preferences.imageFormat,
            ),
            data,
            allowNestedPaths: true,
          });
          await handlePostCreate({
            target,
            preferences,
            modeOverride,
          });
        }
        await closeMainWindow();
        return true;
      } catch (error) {
        await showToast({
          style: Toast.Style.Failure,
          title: `Couldn't create ${action.title}`,
          message: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    },
    [activeDirectory, preferences],
  );

  const executeTemplate = useCallback(
    async (
      template: CustomTemplate,
      enteredName: string,
      modeOverride?: PostCreateMode,
    ): Promise<boolean> => {
      if (!activeDirectory) return false;
      try {
        const previewTarget = resolveAvailableTarget(
          activeDirectory,
          enteredName,
          template.extension,
          {
            allowNestedPaths: true,
          },
        );
        const freshClipboardText = template.isText
          ? await Clipboard.readText().catch(() => undefined)
          : undefined;
        const data = renderTemplateBuffer({
          template,
          targetFilename: previewTarget.finalFilename,
          clipboardText: freshClipboardText,
        });
        const target = createFileExclusive({
          directory: activeDirectory,
          name: enteredName,
          defaultExtension: template.extension,
          data,
          allowNestedPaths: true,
        });
        await handlePostCreate({
          target,
          preferences,
          modeOverride,
        });
        await closeMainWindow();
        return true;
      } catch (error) {
        await showToast({
          style: Toast.Style.Failure,
          title: `Couldn't create from ${template.title}`,
          message: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    },
    [activeDirectory, preferences],
  );

  const executeCustomFile = useCallback(
    async (
      enteredPath: string,
      modeOverride?: PostCreateMode,
    ): Promise<boolean> => {
      if (!activeDirectory) return false;
      try {
        const target = createFileExclusive({
          directory: activeDirectory,
          name: enteredPath,
          defaultExtension: null,
          data: Buffer.alloc(0),
          allowNestedPaths: true,
        });
        await handlePostCreate({
          target,
          preferences,
          modeOverride,
        });
        await closeMainWindow();
        return true;
      } catch (error) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Couldn't create file",
          message: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    },
    [activeDirectory, preferences],
  );

  const openFilenamePrompt = useCallback(
    (action: CreationActionSpec) => {
      if (!activeDirectory) return;
      const ext = getEffectiveExtension(action, preferences.imageFormat);
      const suggested = (() => {
        try {
          const resolved = resolveAvailableTarget(
            activeDirectory,
            action.defaultName,
            ext,
          );
          return path.basename(resolved.finalFilename, `.${ext}`);
        } catch {
          return action.defaultName;
        }
      })();

      const clipboardSummary =
        action.id === "image"
          ? clipboardImage.available
            ? `${clipboardImage.width} × ${clipboardImage.height} px (${clipboardImage.sourceFormat?.toUpperCase() ?? "image"}) → .${ext}`
            : "No image detected on clipboard yet"
          : action.id === "clipboardMarkdown"
            ? clipboardText
              ? `${clipboardText.length} characters ready on clipboard`
              : "No text detected on clipboard yet"
            : undefined;

      push(
        <FilenameForm
          title={action.title}
          directory={activeDirectory}
          defaultName={suggested}
          defaultExtension={ext}
          preferences={preferences}
          isImage={action.id === "image"}
          clipboardSummary={clipboardSummary}
          onCreate={(enteredName, modeOverride) =>
            executeBuiltInAction(action, enteredName, modeOverride)
          }
        />,
      );
    },
    [
      activeDirectory,
      clipboardImage,
      clipboardText,
      executeBuiltInAction,
      preferences,
      push,
    ],
  );

  const openTemplatePrompt = useCallback(
    (template: CustomTemplate) => {
      if (!activeDirectory) return;
      push(
        <FilenameForm
          title={template.title}
          directory={activeDirectory}
          defaultName={template.defaultName}
          defaultExtension={template.extension}
          preferences={preferences}
          onCreate={(enteredName, modeOverride) =>
            executeTemplate(template, enteredName, modeOverride)
          }
        />,
      );
    },
    [activeDirectory, executeTemplate, preferences, push],
  );

  const openDestinationPicker = useCallback(() => {
    if (!activeDirectory) return;
    push(
      <DestinationForm
        currentDirectory={activeDirectory}
        onSelect={(folder) => {
          void handleSelectDestination(folder, "Chosen folder");
        }}
      />,
    );
  }, [activeDirectory, handleSelectDestination, push]);

  const matchingActions = useMemo(
    () =>
      CREATION_ACTIONS.filter((action) =>
        matchesActionQuery(action, searchText),
      ),
    [searchText],
  );

  const matchingTemplates = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.filename.toLowerCase().includes(q),
    );
  }, [templates, searchText]);

  const customFileCandidate = useMemo(() => {
    const trimmed = searchText.trim();
    if (!activeDirectory || !looksLikeCustomFilename(trimmed)) return null;
    try {
      return resolveAvailableTarget(activeDirectory, trimmed, null, {
        allowNestedPaths: true,
      });
    } catch {
      return null;
    }
  }, [activeDirectory, searchText]);

  const buildDetailForAction = (action: CreationActionSpec) => {
    const ext = getEffectiveExtension(action, preferences.imageFormat);
    const resolvedPreview = (() => {
      if (!activeDirectory) return `${action.defaultName}.${ext}`;
      try {
        return resolveAvailableTarget(activeDirectory, action.defaultName, ext)
          .relativePath;
      } catch {
        return `${action.defaultName}.${ext}`;
      }
    })();

    let markdown = `### ${action.title}\n\n${action.description}`;

    if (action.id === "image") {
      if (clipboardImage.available && clipboardImage.previewPath) {
        markdown = `![Clipboard Preview](${toFileUrl(clipboardImage.previewPath)})\n\n${action.description}`;
      } else if (clipboardImage.available) {
        markdown = `### Image ready on clipboard\n\n${action.description}`;
      } else {
        markdown = `### No image on clipboard\n\nCopy an image or take a screenshot with **⌃⇧⌘4**, then press **⌘R** to refresh.`;
      }
    } else if (action.id === "clipboardMarkdown") {
      if (clipboardText && clipboardText.trim().length > 0) {
        const snippet =
          clipboardText.length > 600
            ? `${clipboardText.slice(0, 600)}…`
            : clipboardText;
        markdown = `### Clipboard Preview\n\n\`\`\`markdown\n${snippet.replace(/```/g, "` ` `")}\n\`\`\``;
      } else {
        markdown = `### No text on clipboard\n\nCopy some text first, then run **Markdown from Clipboard**.`;
      }
    }

    return (
      <List.Item.Detail
        markdown={markdown}
        metadata={
          <List.Item.Detail.Metadata>
            <List.Item.Detail.Metadata.Label
              title="Destination"
              text={abbreviateHomePath(activeDirectory)}
            />
            <List.Item.Detail.Metadata.Label
              title="Source"
              text={destinationSourceLabel}
            />
            <List.Item.Detail.Metadata.Separator />
            <List.Item.Detail.Metadata.Label
              title="Extension"
              text={`.${ext}`}
            />
            <List.Item.Detail.Metadata.Label
              title="Default Filename"
              text={resolvedPreview}
            />
            {action.id === "image" && clipboardImage.available && (
              <>
                <List.Item.Detail.Metadata.Separator />
                <List.Item.Detail.Metadata.Label
                  title="Dimensions"
                  text={`${clipboardImage.width} × ${clipboardImage.height} px`}
                />
                {clipboardImage.byteCount ? (
                  <List.Item.Detail.Metadata.Label
                    title="Clipboard Size"
                    text={formatBytes(clipboardImage.byteCount)}
                  />
                ) : null}
              </>
            )}
            {action.id === "clipboardMarkdown" && clipboardText && (
              <>
                <List.Item.Detail.Metadata.Separator />
                <List.Item.Detail.Metadata.Label
                  title="Characters"
                  text={`${clipboardText.length}`}
                />
              </>
            )}
          </List.Item.Detail.Metadata>
        }
      />
    );
  };

  const sharedUtilityActions = (
    <ActionPanel.Section title="Workspace">
      <Action
        title="Change Destination Folder…"
        icon={Icon.Folder}
        shortcut={{ modifiers: ["cmd"], key: "d" }}
        onAction={openDestinationPicker}
      />
      <Action
        title="Refresh Finder & Clipboard"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={() => void refreshContext(false)}
      />
      <Action
        title={isShowingDetail ? "Hide Preview Pane" : "Show Preview Pane"}
        icon={Icon.Sidebar}
        shortcut={{ modifiers: ["cmd"], key: "i" }}
        onAction={() => setIsShowingDetail((prev) => !prev)}
      />
      <Action
        title="Open Extension Preferences"
        icon={Icon.Gear}
        onAction={openExtensionPreferences}
      />
    </ActionPanel.Section>
  );

  const destinationDropdown = (
    <List.Dropdown
      tooltip="Destination Folder"
      value={activeDirectory}
      onChange={(nextValue) => {
        if (autoDestination && nextValue === autoDestination.directory) {
          setSelectedDirectory(autoDestination.directory);
          setDestinationSourceLabel(autoDestination.sourceLabel);
        } else {
          setSelectedDirectory(nextValue);
          setDestinationSourceLabel("Recent folder");
        }
      }}
    >
      {autoDestination && (
        <List.Dropdown.Section
          title={`Active (${autoDestination.sourceLabel})`}
        >
          <List.Dropdown.Item
            title={abbreviateHomePath(autoDestination.directory)}
            value={autoDestination.directory}
            icon={Icon.Finder}
          />
        </List.Dropdown.Section>
      )}
      {selectedDirectory &&
        (!autoDestination ||
          selectedDirectory !== autoDestination.directory) && (
          <List.Dropdown.Section title="Selected">
            <List.Dropdown.Item
              title={abbreviateHomePath(selectedDirectory)}
              value={selectedDirectory}
              icon={Icon.Folder}
            />
          </List.Dropdown.Section>
        )}
      {recentFolders.filter(
        (folder) =>
          folder !== autoDestination?.directory && folder !== selectedDirectory,
      ).length > 0 && (
        <List.Dropdown.Section title="Recent Folders">
          {recentFolders
            .filter(
              (folder) =>
                folder !== autoDestination?.directory &&
                folder !== selectedDirectory,
            )
            .map((folder) => (
              <List.Dropdown.Item
                key={folder}
                title={abbreviateHomePath(folder)}
                value={folder}
                icon={Icon.Clock}
              />
            ))}
        </List.Dropdown.Section>
      )}
    </List.Dropdown>
  );

  return (
    <List
      isLoading={isLoading}
      isShowingDetail={isShowingDetail}
      filtering={false}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder={
        activeDirectory
          ? `Create in ${path.basename(activeDirectory) || activeDirectory} — type a format or path (e.g. notes.md, sub/app.ts)`
          : "Search file types or type a filename…"
      }
      searchBarAccessory={destinationDropdown}
    >
      {customFileCandidate && (
        <List.Section title="Quick Custom File">
          <List.Item
            key="custom-file-shorthand"
            title={`Create "${customFileCandidate.relativePath}"`}
            subtitle={
              isShowingDetail ? undefined : abbreviateHomePath(activeDirectory)
            }
            icon={{ source: Icon.PlusCircle, tintColor: Color.Green }}
            accessories={
              isShowingDetail
                ? undefined
                : [
                    ...(customFileCandidate.createsSubdirectories
                      ? [
                          {
                            tag: {
                              value: "creates folders",
                              color: Color.Blue,
                            },
                          },
                        ]
                      : []),
                    ...(customFileCandidate.hasCollision
                      ? [{ tag: { value: "numbered", color: Color.Orange } }]
                      : []),
                  ]
            }
            detail={
              <List.Item.Detail
                markdown={`### Create custom file\n\nCreates an empty file at \`${customFileCandidate.relativePath}\`.${
                  customFileCandidate.createsSubdirectories
                    ? "\n\nIntermediate folders will be created automatically."
                    : ""
                }${
                  customFileCandidate.hasCollision
                    ? `\n\nExisting file preserved — numbered as \`${customFileCandidate.finalFilename}\`.`
                    : ""
                }`}
                metadata={
                  <List.Item.Detail.Metadata>
                    <List.Item.Detail.Metadata.Label
                      title="Destination"
                      text={abbreviateHomePath(activeDirectory)}
                    />
                    <List.Item.Detail.Metadata.Label
                      title="Path"
                      text={customFileCandidate.relativePath}
                    />
                  </List.Item.Detail.Metadata>
                }
              />
            }
            actions={
              <ActionPanel>
                <Action
                  title={`Create ${customFileCandidate.finalFilename}`}
                  icon={Icon.PlusCircle}
                  onAction={() => void executeCustomFile(searchText.trim())}
                />
                <Action
                  title="Create & Open in Default App"
                  icon={Icon.ArrowNe}
                  shortcut={Keyboard.Shortcut.Common.Open}
                  onAction={() =>
                    void executeCustomFile(searchText.trim(), "open")
                  }
                />
                {preferences.preferredEditor && (
                  <Action
                    title={`Create & Open in ${preferences.preferredEditor.name}`}
                    icon={Icon.Code}
                    shortcut={Keyboard.Shortcut.Common.Edit}
                    onAction={() =>
                      void executeCustomFile(searchText.trim(), "editor")
                    }
                  />
                )}
                <Action
                  title="Create & Copy Path"
                  icon={Icon.Clipboard}
                  shortcut={Keyboard.Shortcut.Common.Copy}
                  onAction={() =>
                    void executeCustomFile(searchText.trim(), "copy-path")
                  }
                />
                {sharedUtilityActions}
              </ActionPanel>
            }
          />
        </List.Section>
      )}

      {CREATION_CATEGORIES.map((category) => {
        const actions = matchingActions.filter(
          (action) => action.category === category.id,
        );
        if (actions.length === 0) return null;

        return (
          <List.Section key={category.id} title={category.title}>
            {actions.map((action) => {
              const ext = getEffectiveExtension(
                action,
                preferences.imageFormat,
              );
              const accessories: List.Item.Accessory[] = [];
              if (!isShowingDetail) {
                if (action.id === "image") {
                  accessories.push(
                    clipboardImage.available
                      ? {
                          tag: {
                            value: `${clipboardImage.width}×${clipboardImage.height}`,
                            color: Color.Purple,
                          },
                        }
                      : { tag: { value: "empty", color: Color.SecondaryText } },
                  );
                }
                accessories.push({ text: `.${ext}` });
              }

              return (
                <List.Item
                  key={action.id}
                  title={action.title}
                  subtitle={isShowingDetail ? `.${ext}` : action.description}
                  icon={iconForAction(action.id)}
                  accessories={accessories}
                  detail={buildDetailForAction(action)}
                  actions={
                    <ActionPanel>
                      {preferences.askForName ? (
                        <>
                          <Action
                            title={`Create ${action.title}…`}
                            icon={Icon.PlusCircle}
                            onAction={() => openFilenamePrompt(action)}
                          />
                          <Action
                            title={`Create Immediately (${action.defaultName}.${ext})`}
                            icon={Icon.Bolt}
                            shortcut={{ modifiers: ["cmd"], key: "return" }}
                            onAction={() =>
                              void executeBuiltInAction(
                                action,
                                action.defaultName,
                              )
                            }
                          />
                        </>
                      ) : (
                        <>
                          <Action
                            title={`Create ${action.title}`}
                            icon={Icon.PlusCircle}
                            onAction={() =>
                              void executeBuiltInAction(
                                action,
                                action.defaultName,
                              )
                            }
                          />
                          <Action
                            title="Create with Custom Name…"
                            icon={Icon.Pencil}
                            shortcut={{ modifiers: ["cmd"], key: "return" }}
                            onAction={() => openFilenamePrompt(action)}
                          />
                        </>
                      )}

                      {action.id === "image" && (
                        <Action
                          title="Save Image & Copy Markdown Link"
                          icon={Icon.Link}
                          shortcut={{
                            modifiers: ["cmd", "shift"],
                            key: "return",
                          }}
                          onAction={() =>
                            void executeBuiltInAction(
                              action,
                              action.defaultName,
                              "copy-markdown-link",
                            )
                          }
                        />
                      )}

                      <ActionPanel.Section title="Create & Post-Action">
                        <Action
                          title="Create & Open in Default App"
                          icon={Icon.ArrowNe}
                          shortcut={Keyboard.Shortcut.Common.Open}
                          onAction={() =>
                            void executeBuiltInAction(
                              action,
                              action.defaultName,
                              "open",
                            )
                          }
                        />
                        {preferences.preferredEditor && (
                          <Action
                            title={`Create & Open in ${preferences.preferredEditor.name}`}
                            icon={Icon.Code}
                            shortcut={Keyboard.Shortcut.Common.Edit}
                            onAction={() =>
                              void executeBuiltInAction(
                                action,
                                action.defaultName,
                                "editor",
                              )
                            }
                          />
                        )}
                        <Action
                          title="Create & Copy Path"
                          icon={Icon.Clipboard}
                          shortcut={Keyboard.Shortcut.Common.Copy}
                          onAction={() =>
                            void executeBuiltInAction(
                              action,
                              action.defaultName,
                              "copy-path",
                            )
                          }
                        />
                      </ActionPanel.Section>

                      {sharedUtilityActions}
                    </ActionPanel>
                  }
                />
              );
            })}
          </List.Section>
        );
      })}

      {matchingTemplates.length > 0 && (
        <List.Section title="Custom Templates">
          {matchingTemplates.map((template) => (
            <List.Item
              key={template.id}
              title={template.title}
              subtitle={
                isShowingDetail
                  ? template.extension
                    ? `.${template.extension}`
                    : undefined
                  : template.filename
              }
              icon={{ source: Icon.Stars, tintColor: Color.Magenta }}
              accessories={
                isShowingDetail
                  ? undefined
                  : [{ text: formatBytes(template.sizeBytes) }]
              }
              detail={
                <List.Item.Detail
                  markdown={`### ${template.title}\n\nCustom template from \`${abbreviateHomePath(template.sourcePath)}\`.${
                    template.isText
                      ? "\n\nExpands `{{date}}`, `{{time}}`, `{{datetime}}`, `{{filename}}`, and `{{clipboard}}`."
                      : "\n\nCopied verbatim as a binary template."
                  }`}
                  metadata={
                    <List.Item.Detail.Metadata>
                      <List.Item.Detail.Metadata.Label
                        title="Destination"
                        text={abbreviateHomePath(activeDirectory)}
                      />
                      <List.Item.Detail.Metadata.Label
                        title="Template File"
                        text={template.filename}
                      />
                      <List.Item.Detail.Metadata.Label
                        title="Size"
                        text={formatBytes(template.sizeBytes)}
                      />
                    </List.Item.Detail.Metadata>
                  }
                />
              }
              actions={
                <ActionPanel>
                  {preferences.askForName ? (
                    <>
                      <Action
                        title={`Create from ${template.title}…`}
                        icon={Icon.PlusCircle}
                        onAction={() => openTemplatePrompt(template)}
                      />
                      <Action
                        title="Create Immediately"
                        icon={Icon.Bolt}
                        shortcut={{ modifiers: ["cmd"], key: "return" }}
                        onAction={() =>
                          void executeTemplate(template, template.defaultName)
                        }
                      />
                    </>
                  ) : (
                    <>
                      <Action
                        title={`Create from ${template.title}`}
                        icon={Icon.PlusCircle}
                        onAction={() =>
                          void executeTemplate(template, template.defaultName)
                        }
                      />
                      <Action
                        title="Create with Custom Name…"
                        icon={Icon.Pencil}
                        shortcut={{ modifiers: ["cmd"], key: "return" }}
                        onAction={() => openTemplatePrompt(template)}
                      />
                    </>
                  )}
                  <Action
                    title="Create & Open in Default App"
                    icon={Icon.ArrowNe}
                    shortcut={Keyboard.Shortcut.Common.Open}
                    onAction={() =>
                      void executeTemplate(
                        template,
                        template.defaultName,
                        "open",
                      )
                    }
                  />
                  {preferences.preferredEditor && (
                    <Action
                      title={`Create & Open in ${preferences.preferredEditor.name}`}
                      icon={Icon.Code}
                      shortcut={Keyboard.Shortcut.Common.Edit}
                      onAction={() =>
                        void executeTemplate(
                          template,
                          template.defaultName,
                          "editor",
                        )
                      }
                    />
                  )}
                  {sharedUtilityActions}
                </ActionPanel>
              }
            />
          ))}
        </List.Section>
      )}

      {matchingActions.length === 0 &&
        matchingTemplates.length === 0 &&
        !customFileCandidate && (
          <List.EmptyView
            icon={Icon.MagnifyingGlass}
            title="No matching file types"
            description="Try Word, .xlsx, screenshot, or type a full filename like notes.yaml or sub/file.ts."
            actions={<ActionPanel>{sharedUtilityActions}</ActionPanel>}
          />
        )}
    </List>
  );
}
