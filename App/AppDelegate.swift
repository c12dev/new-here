import AppKit
import Combine
import FinderSync
import SwiftUI
import UniformTypeIdentifiers

@main
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private enum Request {
        case create(CreationRequest), toolbar(CreationAction), manual(CreationAction), service(URL), open(URL), shortcut
    }
    private var window: NSWindow!
    private var requests: [Request] = []
    private var processing = false
    private let folderAccess = FolderAccess()
    let integration = FinderIntegration()
    let workspace = CreationWorkspace()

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
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 780, height: 780), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "New Here"
        window.minSize = NSSize(width: 680, height: 662)
        window.setFrameAutosaveName("NewHereWorkspace")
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

    func windowDidResignKey(_ notification: Notification) {
        if integration.isRecording {
            integration.stopRecording()
            integration.updateShortcut()
        }
    }

    @objc private func showPreferences() {
        workspace.selectedSection = .settings
        showSettings()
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
        let newFileItem = appMenu.addItem(withTitle: "New File…", action: #selector(newFile), keyEquivalent: "")
        newFileItem.target = self
        let settings = appMenu.addItem(withTitle: "Settings…", action: #selector(showPreferences), keyEquivalent: ",")
        settings.target = self
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit New Here", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        menu.addItem(appItem)
        let fileItem = NSMenuItem()
        let fileMenu = NSMenu(title: "File")
        let create = fileMenu.addItem(withTitle: "New File…", action: #selector(newFile), keyEquivalent: "n")
        create.target = self
        fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        fileItem.submenu = fileMenu
        menu.addItem(fileItem)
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
        guard !processing else { return }
        requests.append(.manual(action))
        processNext()
    }

    func selectDestination() {
        guard !processing else { return }
        processing = true
        workspace.isBusy = true
        workspace.activity = "Choosing a folder…"
        if let directory = chooseFolder() { workspace.directory = directory }
        finishRequest()
    }

    func revealLastCreated() {
        guard let url = workspace.lastCreatedURL else { return }
        NSWorkspace.shared.activateFileViewerSelecting([url])
    }

    func openLastCreated() {
        guard !processing, let url = workspace.lastCreatedURL else { return }
        requests.append(.open(url))
        processNext()
    }

    private func openCreatedFile(_ url: URL) {
        do {
            guard let access = try folderAccess.authorize(url.deletingLastPathComponent()) else {
                finishRequest()
                return
            }
            // Keep the Store bookmark's scope alive until the asynchronous open ends.
            NSWorkspace.shared.open(url, configuration: NSWorkspace.OpenConfiguration()) { [self] _, error in
                DispatchQueue.main.async { [self] in
                    defer { access.stop(); finishRequest() }
                    guard let error else { return }
                    NSApp.activate(ignoringOtherApps: true)
                    let alert = NSAlert()
                    alert.alertStyle = .warning
                    alert.messageText = "Your file was saved, but couldn’t be opened"
                    alert.informativeText = "\(url.lastPathComponent) was saved in \(url.deletingLastPathComponent().path). Open it with a compatible app.\n\n\(error.localizedDescription)"
                    alert.addButton(withTitle: "Show in Finder")
                    alert.addButton(withTitle: "OK")
                    if alert.runModal() == .alertFirstButtonReturn {
                        NSWorkspace.shared.activateFileViewerSelecting([url])
                    }
                }
            }
        } catch {
            showError(error, title: "Couldn't open the saved file")
            finishRequest()
        }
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
        panel.directoryURL = workspace.directory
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
        for action in CreationAction.allCases {
            if action == .word || action == .text { picker.menu?.addItem(.separator()) }
            let ext = action == .image && UserDefaults.standard.string(forKey: "imageFormat") == "jpg" ? "jpg" : action.fileExtension
            picker.addItem(withTitle: "\(action.title) (.\(ext))")
            picker.lastItem?.representedObject = action.rawValue
            picker.lastItem?.toolTip = action.description
            picker.lastItem?.image = NSImage(systemSymbolName: action.symbol, accessibilityDescription: nil)
        }
        picker.setAccessibilityLabel("File type")
        alert.accessoryView = picker
        guard alert.runModal() == .alertFirstButtonReturn else { return nil }
        return (picker.selectedItem?.representedObject as? String).flatMap(CreationAction.init(rawValue:))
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
        let values = try? selected.resourceValues(forKeys: [.isDirectoryKey, .isPackageKey])
        let isFolder = (values?.isDirectory ?? selected.hasDirectoryPath) && values?.isPackage != true
        let directory = isFolder ? selected : selected.deletingLastPathComponent()
        requests.append(.service(directory))
        processNext()
    }

    private func processNext() {
        guard !processing, !requests.isEmpty else { return }
        processing = true
        workspace.isBusy = true
        let request = requests.removeFirst()
        if case .open = request { workspace.activity = "Opening your file…" }
        else { workspace.activity = "Creating your file…" }
        DispatchQueue.main.async { [self] in
            switch request {
            case .open(let url):
                openCreatedFile(url)
            case .create(let creation):
                create(creation)
                finishRequest()
            case .manual(let action):
                if let directory = workspace.directory ?? chooseFolder() {
                    workspace.directory = directory
                    create(CreationRequest(action: action, directory: directory))
                }
                finishRequest()
            case .service(let directory):
                if let action = chooseAction(in: directory) {
                    create(CreationRequest(action: action, directory: directory))
                }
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

    private func finishRequest() {
        processing = false
        workspace.isBusy = false
        processNext()
    }

    private func create(_ request: CreationRequest) {
        NSApp.activate(ignoringOtherApps: true)
        do {
            guard let access = try folderAccess.authorize(request.directory) else { return }
            defer { access.stop() }
            let directory = access.directory
            try FileCreator.validate(directory: directory)
            let ext = request.action == .image ? (UserDefaults.standard.string(forKey: "imageFormat") == "jpg" ? "jpg" : "png") : request.action.fileExtension
            let image = request.action == .image ? try ClipboardImage.read() : nil
            let data = try image?.data(format: ext) ?? request.action.contents(clipboardText: request.action == .clipboardMarkdown ? NSPasteboard.general.string(forType: .string) : nil)
            var name = try FileCreator.availableName(request.action.defaultName, extension: ext, in: directory)
            if UserDefaults.standard.bool(forKey: "askForName") {
                let prompt = FilenamePrompt(action: request.action, directory: directory, extension: ext,
                    suggestedName: (name as NSString).deletingPathExtension, image: image)
                guard let enteredName = prompt.run() else { return }
                name = enteredName
            }
            let url = try FileCreator.create(data: data, name: name, extension: ext, in: directory, unique: true)
            workspace.lastCreatedURL = url
            NSWorkspace.shared.activateFileViewerSelecting([url])
            if UserDefaults.standard.bool(forKey: "openAfterCreation") { requests.insert(.open(url), at: 0) }
        } catch { showError(error) }
    }

    private func showError(_ error: Error, title: String = "Couldn't create the file") {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.alertStyle = .warning
        alert.messageText = title
        alert.informativeText = error.localizedDescription
        alert.addButton(withTitle: "OK")
        alert.runModal()
    }
}
