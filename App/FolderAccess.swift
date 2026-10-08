import AppKit

/// Retains access only to folders the user chooses in the system folder picker.
final class FolderAccess {
    struct Access {
        let directory: URL
        let scope: URL?
        func stop() { scope?.stopAccessingSecurityScopedResource() }
    }

    func remember(_ directory: URL) {
        #if APP_STORE
        guard let bookmark = try? directory.bookmarkData(options: .withSecurityScope,
            includingResourceValuesForKeys: nil, relativeTo: nil) else { return }
        var saved = UserDefaults.standard.dictionary(forKey: "folderBookmarks") as? [String: Data] ?? [:]
        saved[directory.standardizedFileURL.path] = bookmark
        UserDefaults.standard.set(saved, forKey: "folderBookmarks")
        #endif
    }

    func authorize(_ directory: URL) throws -> Access? {
        #if APP_STORE
        let requested = directory.standardizedFileURL
        let saved = UserDefaults.standard.dictionary(forKey: "folderBookmarks") as? [String: Data] ?? [:]
        for bookmark in saved.values {
            var stale = false
            guard let scope = try? URL(resolvingBookmarkData: bookmark, options: .withSecurityScope,
                relativeTo: nil, bookmarkDataIsStale: &stale) else { continue }
            let root = scope.standardizedFileURL.path
            guard requested.path == root || requested.path.hasPrefix(root == "/" ? root : root + "/") else { continue }
            guard scope.startAccessingSecurityScopedResource() else { continue }
            if stale { remember(scope) }
            return Access(directory: requested, scope: scope)
        }
        let panel = NSOpenPanel()
        panel.title = "Allow New Here to create files in this folder"
        panel.message = "Choose \(requested.lastPathComponent) or a parent folder. New Here remembers your choice for future files."
        panel.prompt = "Allow Folder"
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.directoryURL = requested
        guard panel.runModal() == .OK, let selected = panel.url else { return nil }
        let root = selected.standardizedFileURL.path
        guard requested.path == root || requested.path.hasPrefix(root == "/" ? root : root + "/") else {
            throw NSError(domain: "NewHere", code: 1, userInfo: [NSLocalizedDescriptionKey:
                "Choose the requested destination folder or one of its parent folders."])
        }
        remember(selected)
        let started = selected.startAccessingSecurityScopedResource()
        return Access(directory: requested, scope: started ? selected : nil)
        #else
        return Access(directory: directory, scope: nil)
        #endif
    }
}
