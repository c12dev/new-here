import { useState } from "react";
import { Action, ActionPanel, Form, Icon, useNavigation } from "@raycast/api";

export interface DestinationFormProps {
  currentDirectory: string;
  onSelect: (directory: string) => void;
}

export function DestinationForm(props: DestinationFormProps) {
  const { pop } = useNavigation();
  const [folders, setFolders] = useState<string[]>([props.currentDirectory]);
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = () => {
    const selected = folders[0];
    if (!selected) {
      setError("Choose a destination folder.");
      return;
    }
    props.onSelect(selected);
    pop();
  };

  return (
    <Form
      navigationTitle="Choose Destination Folder"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Use This Folder"
            icon={Icon.Folder}
            onSubmit={handleSubmit}
          />
        </ActionPanel>
      }
    >
      <Form.FilePicker
        id="destination"
        title="Destination Folder"
        allowMultipleSelection={false}
        canChooseDirectories={true}
        canChooseFiles={false}
        value={folders}
        onChange={(next) => {
          setFolders(next);
          if (next.length > 0) setError(undefined);
        }}
        error={error}
      />
      <Form.Description
        title="Tip"
        text="You can also switch between your active Finder folder and recently used folders from the dropdown in the search bar."
      />
    </Form>
  );
}
