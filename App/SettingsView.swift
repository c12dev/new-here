import AppKit
import Combine
import FinderSync
import SwiftUI

enum WorkspaceSection: String, CaseIterable {
    case create, finder, settings

    var title: String {
        switch self {
        case .create: return "Create"
        case .finder: return "Finder & Shortcuts"
        case .settings: return "Settings"
        }
    }
}

/// The destination and latest result are deliberately kept only for this session.
final class CreationWorkspace: ObservableObject {
    @Published var selectedSection: WorkspaceSection = .create
    @Published var directory: URL?
    @Published var lastCreatedURL: URL?
    @Published var isBusy = false
    @Published var activity = "Creating your file…"
}

struct SettingsView: View {
    let delegate: AppDelegate
    @ObservedObject private var workspace: CreationWorkspace
    @ObservedObject private var integration: FinderIntegration
    @AppStorage("askForName") private var askForName = true
    @AppStorage("openAfterCreation") private var openAfterCreation = false
    @AppStorage("imageFormat") private var imageFormat = "png"
    @AppStorage("shortcutEnabled") private var shortcutEnabled = true
    @AppStorage("useFinderFolder") private var useFinderFolder = false
    @State private var search = ""
    @State private var extensionEnabled = FIFinderSyncController.isExtensionEnabled
    @FocusState private var searchFocused: Bool
    private let timer = Timer.publish(every: 3, on: .main, in: .common).autoconnect()
    private let columns = [GridItem(.adaptive(minimum: 200), spacing: 12)]

    init(delegate: AppDelegate) {
        self.delegate = delegate
        workspace = delegate.workspace
        integration = delegate.integration
    }

    private var matchingActions: [CreationAction] {
        CreationAction.allCases.filter { $0.matches(search: search) }
    }

    var body: some View {
        VStack(spacing: 0) {
            header
            Picker("Section", selection: $workspace.selectedSection) {
                ForEach(WorkspaceSection.allCases, id: \.self) { section in
                    Text(section.title).tag(section)
                }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .padding(.horizontal, 24)
            .padding(.bottom, 18)

            Divider()
            ScrollView {
                Group {
                    switch workspace.selectedSection {
                    case .create: createContent
                    case .finder: finderContent
                    case .settings: settingsContent
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(24)
            }
            .disabled(workspace.isBusy)
            Divider()
            footer
        }
        .frame(minWidth: 680, minHeight: 640)
        .onReceive(timer) { _ in extensionEnabled = FIFinderSyncController.isExtensionEnabled }
        .onChange(of: workspace.selectedSection) { _ in
            integration.stopRecording()
            integration.updateShortcut()
        }
        .onDisappear {
            integration.stopRecording()
            integration.updateShortcut()
        }
    }

    private var header: some View {
        HStack(spacing: 12) {
            Image(systemName: "doc.badge.plus")
                .font(.system(size: 30, weight: .regular))
                .foregroundStyle(Color.accentColor)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text("New Here").font(.system(size: 26, weight: .semibold))
                Text("A new file, right where you need it.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer(minLength: 16)
            Button {
                workspace.selectedSection = .finder
            } label: {
                Label(extensionEnabled ? "Finder ready" : "Set up Finder", systemImage: extensionEnabled ? "checkmark.circle" : "puzzlepiece.extension")
            }
            .help(extensionEnabled ? "Manage Finder and keyboard shortcuts" : "Add New Here to Finder’s right-click menu")
            .disabled(workspace.isBusy)
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 18)
    }

    private var createContent: some View {
        VStack(alignment: .leading, spacing: 22) {
            destination
            if let url = workspace.lastCreatedURL { latestResult(url) }

            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .firstTextBaseline) {
                    Text("What would you like to create?").font(.title3.weight(.semibold))
                    Spacer()
                    Text("\(CreationAction.allCases.count) file types")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                searchField
                if matchingActions.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "magnifyingglass").font(.title2).foregroundStyle(.secondary)
                        Text("No matching file types").font(.headline)
                        Text("Try a name or extension, such as Word, .xlsx, or image.")
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                        Button("Clear Search") { search = ""; searchFocused = true }
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 32)
                } else {
                    ForEach(CreationCategory.allCases, id: \.self) { category in
                        let actions = matchingActions.filter { $0.category == category }
                        if !actions.isEmpty {
                            VStack(alignment: .leading, spacing: 10) {
                                Text(category.title)
                                    .font(.headline)
                                    .foregroundStyle(.secondary)
                                LazyVGrid(columns: columns, spacing: 12) {
                                    ForEach(actions, id: \.self) { action in
                                        creationButton(action)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private var destination: some View {
        HStack(spacing: 14) {
            Image(systemName: "folder")
                .font(.system(size: 27))
                .foregroundStyle(Color.accentColor)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text("CREATE IN").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Text(workspace.directory.map { $0.lastPathComponent.isEmpty ? $0.path : $0.lastPathComponent } ?? "Choose a destination")
                    .font(.headline)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Text(workspace.directory?.path ?? "Choose once, then create more files in the same folder.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .truncationMode(.middle)
                    .textSelection(.enabled)
            }
            Spacer(minLength: 12)
            Button(workspace.directory == nil ? "Choose Folder…" : "Change…") {
                delegate.selectDestination()
            }
            .help("Choose the destination for files created from this window")
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 10))
        .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(Color(nsColor: .separatorColor).opacity(0.5)))
    }

    private var searchField: some View {
        HStack(spacing: 8) {
            Button { searchFocused = true } label: {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
            }
            .buttonStyle(.plain)
            .keyboardShortcut("f", modifiers: .command)
            .accessibilityLabel("Focus file type search")
            .help("Search file types (⌘F)")
            TextField("Search file types or extensions", text: $search)
                .textFieldStyle(.plain)
                .focused($searchFocused)
                .accessibilityLabel("Search file types")
                .onSubmit {
                    if matchingActions.count == 1, let action = matchingActions.first {
                        delegate.createManually(action)
                    }
                }
            if !search.isEmpty {
                Button { search = ""; searchFocused = true } label: {
                    Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            } else {
                Text("⌘F").font(.caption).foregroundStyle(.secondary).accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 9)
        .background(Color(nsColor: .textBackgroundColor), in: RoundedRectangle(cornerRadius: 7))
        .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(searchFocused ? Color.accentColor : Color(nsColor: .separatorColor)))
    }

    private func creationButton(_ action: CreationAction) -> some View {
        Button {
            delegate.createManually(action)
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Image(systemName: action.symbol)
                        .font(.system(size: 22, weight: .regular))
                        .foregroundStyle(Color.accentColor)
                        .frame(width: 27, height: 28)
                    Spacer(minLength: 0)
                    Text("." + (action == .image ? imageFormat : action.fileExtension))
                        .font(.system(.caption, design: .monospaced))
                        .foregroundStyle(.secondary)
                        .fixedSize()
                }
                Text(action.title)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.primary)
                    .fixedSize(horizontal: false, vertical: true)
                Text(action.description)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, minHeight: 92, alignment: .topLeading)
            .padding(.vertical, 5)
            .padding(.horizontal, 4)
            .multilineTextAlignment(.leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.bordered)
        .help(action.description)
        .accessibilityLabel("Create \(action.title)")
        .accessibilityHint(action.description)
    }

    private func latestResult(_ url: URL) -> some View {
        HStack(spacing: 9) {
            Image(systemName: "checkmark.circle.fill")
                .foregroundStyle(.green)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("Created \(url.lastPathComponent)").font(.subheadline.weight(.medium))
                    .lineLimit(1).truncationMode(.middle)
                Text(url.deletingLastPathComponent().path)
                    .font(.caption).foregroundStyle(.secondary)
                    .lineLimit(1).truncationMode(.middle)
            }
            Spacer(minLength: 8)
            Button("Reveal") { delegate.revealLastCreated() }
                .help("Show the last created file in Finder")
            Button("Open") { delegate.openLastCreated() }
                .help("Open the last created file in its default app")
        }
        .accessibilityElement(children: .contain)
    }

    private var finderContent: some View {
        VStack(alignment: .leading, spacing: 22) {
            sectionIntro("Create without leaving Finder", detail: "Use the right-click menu, toolbar, or a keyboard shortcut.")
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Label(extensionEnabled ? "Finder extension is enabled" : "Enable the Finder extension", systemImage: extensionEnabled ? "checkmark.circle" : "puzzlepiece.extension")
                        .font(.headline)
                    Text("Right-click an empty area, folder, or file in a local Finder window, then choose New Here.")
                        .foregroundStyle(.secondary)
                    Button(extensionEnabled ? "Finder Extension Settings…" : "Enable in System Settings…") {
                        FIFinderSyncController.showExtensionManagementInterface()
                    }
                    .buttonStyle(.borderedProminent)
                    Text("You can create files from this window without enabling the extension.")
                        .font(.caption).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Label("Keyboard shortcut", systemImage: "keyboard").font(.headline)
                    Toggle("Enable keyboard shortcut", isOn: $shortcutEnabled)
                        .onChange(of: shortcutEnabled) { _ in integration.updateShortcut() }
                    HStack {
                        Text(integration.shortcut.display)
                            .font(.system(size: 23, weight: .medium, design: .monospaced))
                            .accessibilityLabel("Shortcut: \(integration.shortcut.display)")
                        Spacer()
                        Button(integration.isRecording ? "Cancel Recording" : "Record Shortcut…") {
                            if integration.isRecording {
                                integration.stopRecording()
                                integration.updateShortcut()
                            } else {
                                integration.beginRecording { _ in }
                            }
                        }
                        Button("Reset") {
                            integration.stopRecording()
                            integration.saveShortcut(.standard)
                        }
                    }
                    .disabled(!shortcutEnabled)
                    Text(integration.isRecording ? "Press a letter or number with Control, Option, or Command. Escape cancels." : integration.shortcutStatus)
                        .font(.caption).foregroundStyle(.secondary)
                    Text("Opens the file-type chooser. Keep New Here running; closing this window is fine. Finder’s Command–Shift–N still creates a folder.")
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Label("Finder toolbar & iCloud", systemImage: "icloud").font(.headline)
                    Text("In Finder, choose View → Customize Toolbar and drag New Here into the toolbar. The button also works in iCloud folders.")
                        .foregroundStyle(.secondary)
                    Divider()
                    Text("For a selected file or folder, right-click and choose Services → New Here. In an empty iCloud folder, use the toolbar button or keyboard shortcut.")
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Label("Current Finder folder", systemImage: "folder.badge.gearshape").font(.headline)
                    Toggle("Use current Finder folder", isOn: $useFinderFolder)
                    Text("Use Finder’s front window for toolbar and shortcut actions. If access is unavailable, New Here asks you to choose a folder.")
                        .foregroundStyle(.secondary)
                    HStack {
                        Button("Allow Finder Access…") { integration.requestFinderPermission() }
                            .disabled(!useFinderFolder || integration.requestingPermission)
                        Button("Refresh") { integration.refreshFinderPermission() }
                        if integration.requestingPermission { ProgressView().controlSize(.small) }
                    }
                    Text(integration.finderStatus).font(.caption).foregroundStyle(.secondary)
                    Text("Automation reads the folder location. The folder picker separately grants permission to save there.")
                        .font(.caption).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
        }
    }

    private var settingsContent: some View {
        VStack(alignment: .leading, spacing: 22) {
            sectionIntro("Make it work your way", detail: "These preferences apply to every creation route.")
            GroupBox {
                VStack(alignment: .leading, spacing: 16) {
                    Text("File creation").font(.headline)
                    VStack(alignment: .leading, spacing: 5) {
                        Toggle("Ask for a filename", isOn: $askForName)
                        Text("When off, files use a default name. A number is added whenever a name is already taken.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                    Divider()
                    VStack(alignment: .leading, spacing: 5) {
                        Toggle("Open files after creating them", isOn: $openAfterCreation)
                        Text("Open in the default Mac app after revealing the file in Finder.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
            GroupBox {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Clipboard images").font(.headline)
                    Picker("Save images as", selection: $imageFormat) {
                        Text("PNG · preserves transparency").tag("png")
                        Text("JPEG · white background").tag("jpg")
                    }
                    Text("Tip: Control–Shift–Command–4 copies a screenshot to the clipboard. Then choose Image from Clipboard.")
                        .font(.caption).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
            }
            VStack(alignment: .leading, spacing: 10) {
                Label("Your files stay yours", systemImage: "lock.shield").font(.headline)
                Text("Existing files are never overwritten. Clipboard contents are read only when you choose a clipboard action, and New Here keeps no clipboard history.")
                    .foregroundStyle(.secondary)
                Text("Office files are created locally. Microsoft Office does not need to be installed to create them; use a compatible app to edit them.")
                    .foregroundStyle(.secondary)
            }
            .padding(10)
        }
    }

    private func sectionIntro(_ title: String, detail: String) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.title3.weight(.semibold))
            Text(detail).foregroundStyle(.secondary)
        }
    }

    private var footer: some View {
        HStack(spacing: 8) {
            if workspace.isBusy {
                ProgressView().controlSize(.small)
                Text(workspace.activity)
            } else {
                Image(systemName: "checkmark.shield").accessibilityHidden(true)
                Text("Existing files are kept. Duplicate names are numbered.")
            }
            Spacer()
            if shortcutEnabled {
                Text(integration.shortcut.display)
                    .font(.system(.caption, design: .monospaced))
                    .help("New file shortcut while New Here is running")
                    .accessibilityLabel("New file shortcut: \(integration.shortcut.display)")
            }
        }
        .font(.caption)
        .foregroundStyle(.secondary)
        .padding(.horizontal, 24)
        .padding(.vertical, 12)
    }
}
