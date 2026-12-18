import AppKit
import FinderSync

final class FinderSync: FIFinderSync {
    private var requests: [Int: CreationInvocation] = [:]
    override init() {
        super.init()
        // No badges or per-file observation work: the extension remains idle between menu actions.
        FIFinderSyncController.default().directoryURLs = [URL(fileURLWithPath: "/", isDirectory: true)]
    }

    override var toolbarItemName: String { "New Here" }
    override var toolbarItemToolTip: String { "Create a new file in this folder" }
    override var toolbarItemImage: NSImage { NSImage(systemSymbolName: "doc.badge.plus", accessibilityDescription: "New Here")! }

    override func menu(for menuKind: FIMenuKind) -> NSMenu? {
        let controller = FIFinderSyncController.default()
        let target = controller.targetedURL()
        guard target != nil || menuKind == .toolbarItemMenu else { return nil }
        let directory: URL?
        if let target {
            if menuKind == .contextualMenuForContainer || menuKind == .toolbarItemMenu {
                directory = target
            } else {
                let values = try? target.resourceValues(forKeys: [.isDirectoryKey, .isPackageKey])
                let isDirectory = (values?.isDirectory ?? target.hasDirectoryPath) && values?.isPackage != true
                directory = isDirectory ? target : target.deletingLastPathComponent()
            }
        } else {
            directory = nil
        }
        let actions = NSMenu(title: "New Here")
        requests.removeAll()
        for (index, action) in CreationAction.allCases.enumerated() {
            if action == .word || action == .text { actions.addItem(.separator()) }
            let item = NSMenuItem(title: action.title + "…", action: #selector(createFile(_:)), keyEquivalent: "")
            item.target = self
            item.image = NSImage(systemSymbolName: action.symbol, accessibilityDescription: nil)
            item.tag = index + 1
            requests[item.tag] = directory.map { .create(CreationRequest(action: action, directory: $0)) } ?? .toolbar(action)
            actions.addItem(item)
        }
        if menuKind == .toolbarItemMenu { return actions }
        let menu = NSMenu()
        let parent = NSMenuItem(title: "New Here", action: nil, keyEquivalent: "")
        parent.image = NSImage(systemSymbolName: "doc.badge.plus", accessibilityDescription: nil)
        parent.submenu = actions
        menu.addItem(parent)
        return menu
    }

    @objc private func createFile(_ sender: NSMenuItem) {
        guard let request = requests[sender.tag] else { return }
        NSWorkspace.shared.open(request.url)
    }
}
