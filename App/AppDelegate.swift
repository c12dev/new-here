import AppKit
import Combine
import FinderSync
import SwiftUI
import UniformTypeIdentifiers

@main
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private enum Request {
        case create(CreationRequest), toolbar(CreationAction), shortcut
    }
    private var window: NSWindow!
    private var requests: [Request] = []
    private var processing = false
    private let folderAccess = FolderAccess()
    let integration = FinderIntegration()

    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        UserDefaults.standard.register(defaults: ["askForName": true, "openAfterCreation": false, "imageFormat": "png", "shortcutEnabled": true, "useFinderFolder": false])
        NSApp.servicesProvider = self
        NSUpdateDynamicServices()
        buildMainMenu()
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 580, height: 730), styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "New Here"
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(rootView: SettingsView(delegate: self))
        window.center()
        integration.configure { [weak self] in
            self?.newFile()
        }
        if requests.isEmpty { showSettings() }
        processNext()
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        for url in urls {
            do {
                switch try CreationInvocation(url: url) {
                case .create(let request): requests.append(.create(request))
                case .toolbar(let action): requests.append(.toolbar(action))
                }
            }
            catch { showError(error) }
        }
        if window != nil { processNext() }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !processing { showSettings() }
        return true
    }

    func windowWillClose(_ notification: Notification) {
        integration.stopRecording()
        integration.updateShortcut()
    }

    @objc func showSettings() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc func newFile() {
        guard !processing else { return }
        requests.append(.shortcut)
        processNext()
    }

    private func buildMainMenu() {
        let menu = NSMenu()
        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About New Here", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        let newFile = appMenu.addItem(withTitle: "New File…", action: #selector(newFile), keyEquivalent: "")
        newFile.target = self
        let settings = appMenu.addItem(withTitle: "Settings…", action: #selector(showSettings), keyEquivalent: ",")
        settings.target = self
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit New Here", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        menu.addItem(appItem)
        let editItem = NSMenuItem()
        editItem.title = "Edit"
        let edit = NSMenu(title: "Edit")
        edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit
        menu.addItem(editItem)
        NSApp.mainMenu = menu
    }

    func createManually(_ action: CreationAction) {
        guard let directory = chooseFolder() else { return }
        requests.append(.create(CreationRequest(action: action, directory: directory)))
        processNext()
    }

    private func chooseFolder() -> URL? {
        NSApp.activate(ignoringOtherApps: true)
        let panel = NSOpenPanel()
        panel.title = "Choose a folder for your new file"
        panel.prompt = "Choose Folder"
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.canCreateDirectories = true
        if panel.runModal() == .OK, let directory = panel.url {
            folderAccess.remember(directory)
            return directory
        }
        return nil
    }

    private func chooseAction(in directory: URL?) -> CreationAction? {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "Create a new file"
        alert.informativeText = directory.map { "Create in \($0.path)" } ?? "Choose a file type, then a destination folder."
        alert.addButton(withTitle: "Continue")
        alert.addButton(withTitle: "Cancel")
        let picker = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 340, height: 30), pullsDown: false)
        picker.addItems(withTitles: CreationAction.allCases.map(\.title))
        picker.setAccessibilityLabel("File type")
        alert.accessoryView = picker
        guard alert.runModal() == .alertFirstButtonReturn else { return nil }
        return CreationAction.allCases[picker.indexOfSelectedItem]
    }

    @objc func createFromFinder(_ pasteboard: NSPasteboard, userData: NSString?, error: AutoreleasingUnsafeMutablePointer<NSString?>) {
        var urls = pasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
        if urls.isEmpty, let paths = pasteboard.propertyList(forType: NSPasteboard.PasteboardType("NSFilenamesPboardType")) as? [String] {
            urls = paths.map { URL(fileURLWithPath: $0) }
        }
        guard urls.count == 1, let selected = urls.first else {
            error.pointee = "Select one folder or file in Finder, then choose New Here again."
            return
        }
        let isDirectory = (try? selected.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? selected.hasDirectoryPath
        let directory = isDirectory ? selected : selected.deletingLastPathComponent()
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "Create a new file"
        alert.informativeText = "Create in \(directory.path)"
        alert.addButton(withTitle: "Continue")
        alert.addButton(withTitle: "Cancel")
        let picker = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 320, height: 30), pullsDown: false)
        picker.addItems(withTitles: CreationAction.allCases.map(\.title))
        picker.setAccessibilityLabel("File type")
        alert.accessoryView = picker
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        requests.append(.create(CreationRequest(action: CreationAction.allCases[picker.indexOfSelectedItem], directory: directory)))
        processNext()
    }

    private func processNext() {
        guard !processing, !requests.isEmpty else { return }
        processing = true
        let request = requests.removeFirst()
        DispatchQueue.main.async { [self] in
            switch request {
            case .create(let creation):
                create(creation)
                finishRequest()
            case .toolbar(let action):
                integration.resolveFolder { [self] directory in
                    if let folder = directory ?? chooseFolder() {
                        create(CreationRequest(action: action, directory: folder))
                    }
                    finishRequest()
                }
            case .shortcut:
                integration.resolveFolder { [self] directory in
                    if let action = chooseAction(in: directory), let folder = directory ?? chooseFolder() {
                        create(CreationRequest(action: action, directory: folder))
                    }
                    finishRequest()
                }
            }
        }
    }

    private func finishRequest() { processing = false; processNext() }

    private func create(_ request: CreationRequest) {
        NSApp.activate(ignoringOtherApps: true)
        do {
            guard let access = try folderAccess.authorize(request.directory) else { return }
            defer { access.stop() }
            let directory = access.directory
            try FileCreator.validate(directory: directory)
            let ext = request.action == .image ? UserDefaults.standard.string(forKey: "imageFormat") ?? "png" : request.action.fileExtension
            let image = request.action == .image ? try ClipboardImage.read() : nil
            let data = try image?.data(format: ext) ?? request.action.contents(clipboardText: request.action == .clipboardMarkdown ? NSPasteboard.general.string(forType: .string) : nil)
            var name = try FileCreator.availableName(request.action.defaultName, extension: ext, in: directory)
            if UserDefaults.standard.bool(forKey: "askForName") {
                let alert = NSAlert()
                alert.messageText = "New \(request.action.title)"
                alert.informativeText = "Create in \(request.directory.path)\nThe .\(ext) extension is added automatically."
                alert.addButton(withTitle: "Create")
                alert.addButton(withTitle: "Cancel")
                let field = NSTextField(string: (name as NSString).deletingPathExtension)
                field.placeholderString = request.action.defaultName
                field.frame = NSRect(x: 0, y: 0, width: 340, height: 26)
                field.setAccessibilityLabel("Filename")
                if let image {
                    let preview = NSImageView(frame: NSRect(x: 0, y: 0, width: 340, height: 130))
                    preview.image = NSImage(data: image.png)
                    preview.imageScaling = .scaleProportionallyUpOrDown
                    let stack = NSStackView(views: [preview, field])
                    stack.orientation = .vertical
                    stack.spacing = 12
                    stack.frame = NSRect(x: 0, y: 0, width: 340, height: 168)
                    alert.accessoryView = stack
                } else { alert.accessoryView = field }
                alert.window.initialFirstResponder = field
                field.selectText(nil)
                guard alert.runModal() == .alertFirstButtonReturn else { return }
                name = field.stringValue
            }
            let url = try FileCreator.create(data: data, name: name, extension: ext, in: directory, unique: true)
            NSWorkspace.shared.activateFileViewerSelecting([url])
            if UserDefaults.standard.bool(forKey: "openAfterCreation") { NSWorkspace.shared.open(url) }
        } catch { showError(error) }
    }

    private func showError(_ error: Error) {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.alertStyle = .warning
        alert.messageText = "Couldn't create the file"
        alert.informativeText = error.localizedDescription
        alert.addButton(withTitle: "OK")
        alert.runModal()
    }
}

struct SettingsView: View {
    let delegate: AppDelegate
    @AppStorage("askForName") private var askForName = true
    @AppStorage("openAfterCreation") private var openAfterCreation = false
    @AppStorage("imageFormat") private var imageFormat = "png"
    @AppStorage("shortcutEnabled") private var shortcutEnabled = true
    @AppStorage("useFinderFolder") private var useFinderFolder = false
    @ObservedObject private var integration: FinderIntegration
    @State private var recording = false
    @State private var extensionEnabled = FIFinderSyncController.isExtensionEnabled
    private let timer = Timer.publish(every: 3, on: .main, in: .common).autoconnect()

    init(delegate: AppDelegate) {
        self.delegate = delegate
        self.integration = delegate.integration
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            HStack(alignment: .center, spacing: 14) {
                Image(systemName: "doc.badge.plus")
                    .font(.system(size: 36, weight: .regular))
                    .foregroundStyle(Color.accentColor)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text("New Here").font(.system(size: 28, weight: .semibold))
                    Text("A new file, right where you need it.")
                        .foregroundStyle(.secondary)
                }
            }
            VStack(alignment: .leading, spacing: 10) {
                Label(extensionEnabled ? "Finder extension is enabled" : "Enable the Finder extension to get started", systemImage: extensionEnabled ? "checkmark.circle.fill" : "puzzlepiece.extension")
                    .font(.headline)
                Text("Use the right-click menu in local folders. For iCloud folders, use the toolbar, keyboard shortcut, or Services → New Here on a selected item.")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                HStack {
                    Button(extensionEnabled ? "Finder Extension Settings…" : "Enable in System Settings…") {
                        FIFinderSyncController.showExtensionManagementInterface()
                    }
                    .buttonStyle(.borderedProminent)
                    Button("Open a Test Folder") { NSWorkspace.shared.open(FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Downloads", isDirectory: true)) }
                }
            }
            TabView {
            VStack(alignment: .leading, spacing: 22) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text("New file menu").font(.headline)
                    Spacer()
                    Text("Choose an action to try it").font(.caption).foregroundStyle(.secondary)
                }
                ForEach(CreationAction.allCases, id: \.self) { action in
                    Button { delegate.createManually(action) } label: {
                        HStack(spacing: 10) {
                            Image(systemName: action.symbol)
                                .frame(width: 20)
                                .foregroundStyle(Color.accentColor)
                            Text(action.title)
                            Spacer()
                            Text(action == .image ? imageFormat.uppercased() : "." + action.fileExtension)
                                .foregroundStyle(.secondary)
                                .font(.system(.caption, design: .monospaced))
                        }
                        .padding(.vertical, 4)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .help(action.description)
                    .accessibilityLabel("Create \(action.title)")
                }
            }
            Divider()
            VStack(alignment: .leading, spacing: 12) {
                Toggle("Ask for a filename", isOn: $askForName)
                Toggle("Open files after creating them", isOn: $openAfterCreation)
                HStack {
                    Text("Clipboard image format")
                    Spacer()
                    Picker("Clipboard image format", selection: $imageFormat) {
                        Text("PNG · preserves transparency").tag("png")
                        Text("JPEG · white background").tag("jpg")
                    }
                    .labelsHidden()
                    .frame(width: 240)
                }
            }
            Text("Existing files are kept. If a name is taken, a number is added.")
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            .padding(20)
            .tabItem { Text("Create") }
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Finder toolbar button").font(.headline)
                        Text("In Finder, choose View → Customize Toolbar and drag New Here into the toolbar. Remove it there whenever you prefer. The menu stays available in iCloud folders.")
                            .foregroundStyle(.secondary)
                        Text("Markdown is first, followed by Image from Clipboard.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                    Divider()
                    VStack(alignment: .leading, spacing: 12) {
                        Toggle("Enable keyboard shortcut", isOn: $shortcutEnabled)
                            .onChange(of: shortcutEnabled) { _ in integration.updateShortcut() }
                        HStack {
                            Text(integration.shortcut.display).font(.system(.title3, design: .monospaced))
                                .accessibilityLabel("Shortcut: \(integration.shortcut.display)")
                            Spacer()
                            Button(recording ? "Cancel recording" : "Record shortcut…") {
                                if recording {
                                    integration.stopRecording(); integration.updateShortcut(); recording = false
                                } else {
                                    recording = true
                                    integration.beginRecording { _ in recording = false }
                                }
                            }
                            Button("Reset") {
                                integration.stopRecording(); recording = false
                                integration.saveShortcut(.standard)
                            }
                        }
                        .disabled(!shortcutEnabled)
                        Text(recording ? "Press a letter or number with Control, Option, or Command. Escape cancels." : integration.shortcutStatus)
                            .font(.caption).foregroundStyle(.secondary)
                        Text("The shortcut opens the file-type chooser. Control–Shift–N is the default. Keep New Here running; closing this window is fine. Finder’s Command–Shift–N still creates a folder.")
                            .foregroundStyle(.secondary)
                    }
                    Divider()
                    VStack(alignment: .leading, spacing: 12) {
                        Toggle("Use current Finder folder", isOn: $useFinderFolder)
                        Text("Use the folder in Finder’s front window for toolbar and shortcut actions, including iCloud. With this option off, or access unavailable, you choose the folder each time.")
                            .foregroundStyle(.secondary)
                        HStack {
                            Button("Allow Finder Access…") { integration.requestFinderPermission() }
                                .disabled(!useFinderFolder || integration.requestingPermission)
                            Button("Refresh") { integration.refreshFinderPermission() }
                        }
                        Text(integration.finderStatus).font(.caption).foregroundStyle(.secondary)
                        Text("Finder Automation permission reads the folder location. The system folder picker separately grants permission to save files there.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
            }
            .tabItem { Text("Finder & Shortcuts") }
            .onDisappear {
                integration.stopRecording(); integration.updateShortcut(); recording = false
            }
            }
            .onDisappear {
                integration.stopRecording(); integration.updateShortcut(); recording = false
            }
        }
        .padding(28)
        .frame(width: 580, height: 730)
        .onReceive(timer) { _ in extensionEnabled = FIFinderSyncController.isExtensionEnabled }
    }
}
