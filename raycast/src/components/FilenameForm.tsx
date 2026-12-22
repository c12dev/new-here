import { useMemo, useState } from "react";
import {
  Action,
  ActionPanel,
  Form,
  Icon,
  Keyboard,
  useNavigation,
} from "@raycast/api";
import { resolveAvailableTarget } from "../lib/file-creator";
import { abbreviateHomePath } from "../lib/finder";
import { PostCreateMode } from "../lib/post-create";
import { ExtensionPreferences } from "../lib/preferences";

export interface FilenameFormProps {
  title: string;
  directory: string;
  defaultName: string;
  defaultExtension: string | null;
  preferences: ExtensionPreferences;
  isImage?: boolean;
  clipboardSummary?: string;
  onCreate: (
    enteredName: string,
    modeOverride?: PostCreateMode,
  ) => Promise<boolean>;
}

export function FilenameForm(props: FilenameFormProps) {
  const { pop } = useNavigation();
  const [name, setName] = useState(props.defaultName);
  const [submitting, setSubmitting] = useState(false);

  const validation = useMemo(() => {
    try {
      const target = resolveAvailableTarget(
        props.directory,
        name,
        props.defaultExtension,
        {
          allowNestedPaths: true,
        },
      );
      return { ok: true as const, target };
    } catch (error) {
      return {
        ok: false as const,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }, [props.directory, name, props.defaultExtension]);

  const submit = async (modeOverride?: PostCreateMode) => {
    if (!validation.ok || submitting) return;
    setSubmitting(true);
    try {
      const created = await props.onCreate(name, modeOverride);
      if (created) {
        pop();
      }
    } finally {
      setSubmitting(false);
    }
  };

  let feedbackText: string;
  if (!validation.ok) {
    feedbackText = validation.error;
  } else {
    const parts: string[] = [];
    if (validation.target.hasCollision) {
      parts.push(
        `That name is taken. Saves as ${validation.target.relativePath}, keeping the existing file.`,
      );
    } else if (props.defaultExtension) {
      parts.push(
        `Saves as ${validation.target.relativePath}. The .${props.defaultExtension} extension is added automatically.`,
      );
    } else {
      parts.push(`Saves as ${validation.target.relativePath}.`);
    }
    if (validation.target.createsSubdirectories) {
      parts.push("Missing subfolders will be created automatically.");
    }
    feedbackText = parts.join(" ");
  }

  return (
    <Form
      navigationTitle={`New ${props.title}`}
      isLoading={submitting}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Create File"
            icon={Icon.PlusCircle}
            onSubmit={() => submit()}
          />
          {props.isImage && (
            <Action.SubmitForm
              title="Create & Copy Markdown Link"
              icon={Icon.Link}
              shortcut={{ modifiers: ["cmd", "shift"], key: "return" }}
              onSubmit={() => submit("copy-markdown-link")}
            />
          )}
          <Action.SubmitForm
            title="Create & Open in Default App"
            icon={Icon.ArrowNe}
            shortcut={Keyboard.Shortcut.Common.Open}
            onSubmit={() => submit("open")}
          />
          {props.preferences.preferredEditor && (
            <Action.SubmitForm
              title={`Create & Open in ${props.preferences.preferredEditor.name}`}
              icon={Icon.Code}
              shortcut={Keyboard.Shortcut.Common.Edit}
              onSubmit={() => submit("editor")}
            />
          )}
          <Action.SubmitForm
            title="Create & Copy Path"
            icon={Icon.Clipboard}
            shortcut={Keyboard.Shortcut.Common.Copy}
            onSubmit={() => submit("copy-path")}
          />
        </ActionPanel>
      }
    >
      <Form.Description
        title="Destination"
        text={abbreviateHomePath(props.directory)}
      />
      {props.clipboardSummary && (
        <Form.Description title="Clipboard" text={props.clipboardSummary} />
      )}
      <Form.TextField
        id="filename"
        title="Filename"
        placeholder={
          props.defaultExtension
            ? `${props.defaultName} (or sub/folder/${props.defaultName})`
            : "e.g. config.yaml or src/utils.ts"
        }
        value={name}
        onChange={setName}
        error={validation.ok ? undefined : validation.error}
        info="Supports nested paths like notes/standup and tokens: {{date}}, {{time}}, {{datetime}}."
        autoFocus
      />
      <Form.Description title="Preview" text={feedbackText} />
    </Form>
  );
}
