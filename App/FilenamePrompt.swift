import AppKit

/// Keeps validation in the naming dialog, so a typo never discards the user's input.
final class FilenamePrompt: NSObject, NSTextFieldDelegate {
    private let alert = NSAlert()
    private let field: NSTextField
    private let feedback = NSTextField(wrappingLabelWithString: "")
    private let directory: URL
    private let fileExtension: String

    init(action: CreationAction, directory: URL, extension ext: String, suggestedName: String, image: ClipboardImage?) {
        self.directory = directory
        fileExtension = ext
        field = NSTextField(string: suggestedName)
        super.init()
        alert.messageText = "New \(action.title)"
        alert.informativeText = "Create in \(directory.path)"
        alert.addButton(withTitle: "Create")
        alert.addButton(withTitle: "Cancel")
        field.placeholderString = action.defaultName
        field.setAccessibilityLabel("Filename")
        field.delegate = self
        let label = NSTextField(labelWithString: "Name")
        let suffix = NSTextField(labelWithString: "." + ext)
        suffix.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
        suffix.textColor = .secondaryLabelColor
        suffix.setContentHuggingPriority(.required, for: .horizontal)
        let nameRow = NSStackView(views: [field, suffix])
        nameRow.spacing = 8
        nameRow.alignment = .centerY
        feedback.font = .systemFont(ofSize: 11)
        feedback.setAccessibilityLabel("Filename validation")
        let stack = NSStackView()
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 8
        if let image {
            let preview = NSImageView()
            preview.image = NSImage(data: image.png)
            preview.imageScaling = .scaleProportionallyUpOrDown
            preview.setAccessibilityLabel("Clipboard image preview")
            stack.addArrangedSubview(preview)
            preview.widthAnchor.constraint(equalToConstant: 360).isActive = true
            preview.heightAnchor.constraint(equalToConstant: 120).isActive = true
        }
        stack.addArrangedSubview(label)
        stack.addArrangedSubview(nameRow)
        stack.addArrangedSubview(feedback)
        stack.setFrameSize(NSSize(width: 360, height: image == nil ? 90 : 218))
        nameRow.widthAnchor.constraint(equalToConstant: 360).isActive = true
        feedback.widthAnchor.constraint(equalToConstant: 360).isActive = true
        feedback.heightAnchor.constraint(greaterThanOrEqualToConstant: 30).isActive = true
        alert.accessoryView = stack
        alert.window.initialFirstResponder = field
        updateValidation()
    }

    func run() -> String? {
        field.selectText(nil)
        guard alert.runModal() == .alertFirstButtonReturn else { return nil }
        return field.stringValue
    }

    func controlTextDidChange(_ obj: Notification) { updateValidation() }

    private func updateValidation() {
        do {
            let requested = try FileCreator.filename(field.stringValue, extension: fileExtension)
            let available = try FileCreator.availableName(field.stringValue, extension: fileExtension, in: directory)
            feedback.stringValue = requested == available
                ? "Saves as \(available). The extension is added automatically."
                : "That name is taken. Saves as \(available), keeping the existing file."
            feedback.textColor = .secondaryLabelColor
            alert.buttons.first?.isEnabled = true
        } catch {
            feedback.stringValue = error.localizedDescription
            feedback.textColor = .systemRed
            alert.buttons.first?.isEnabled = false
        }
    }
}
