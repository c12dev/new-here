import AppKit
import Carbon

enum FinderFolder {
    static func permission(ask: Bool = false) -> OSStatus {
        let target = NSAppleEventDescriptor(bundleIdentifier: "com.apple.finder")
        return AEDeterminePermissionToAutomateTarget(target.aeDesc, AEEventClass(kAECoreSuite), AEEventID(kAEGetData), ask)
    }

    static func permissionDescription(_ status: OSStatus) -> String {
        switch status {
        case noErr: return "Finder access is allowed."
        case OSStatus(errAEEventWouldRequireUserConsent): return "Finder access has not been requested."
        case OSStatus(errAEEventNotPermitted): return "Finder access is off. Allow it in System Settings → Privacy & Security → Automation."
        default: return "Finder access is unavailable. You can still choose a folder."
        }
    }

    static func current() -> URL? {
        guard permission() == noErr else { return nil }
        let source = """
        with timeout of 2 seconds
            tell application "Finder"
                if (count of Finder windows) is 0 then return ""
                return POSIX path of (target of front Finder window as alias)
            end tell
        end timeout
        """
        var error: NSDictionary?
        guard let result = NSAppleScript(source: source)?.executeAndReturnError(&error), error == nil,
              let path = result.stringValue, path.hasPrefix("/"), !path.contains("\0") else { return nil }
        return URL(fileURLWithPath: path, isDirectory: true)
    }
}

final class FinderIntegration: ObservableObject {
    @Published var shortcut = Shortcut.saved
    @Published var shortcutStatus = ""
    @Published var finderStatus = ""
    @Published var requestingPermission = false
    private let hotKey = GlobalShortcut()
    private var keyMonitor: Any?

    func configure(onInvoke: @escaping () -> Void) {
        hotKey.onInvoke = onInvoke
        updateShortcut()
        refreshFinderPermission()
    }

    func updateShortcut() {
        guard UserDefaults.standard.bool(forKey: "shortcutEnabled") else {
            hotKey.unregister(); shortcutStatus = "Shortcut is off."; return
        }
        let status = hotKey.register(shortcut)
        shortcutStatus = status == noErr ? "Ready while New Here is running." : "This shortcut is unavailable. Record another combination or retry."
    }

    func saveShortcut(_ value: Shortcut) {
        shortcut = value; value.save(); updateShortcut()
    }

    func beginRecording(completion: @escaping (Bool) -> Void) {
        stopRecording()
        hotKey.unregister()
        keyMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            guard let self else { return event }
            if event.keyCode == UInt16(kVK_Escape) {
                self.stopRecording(); self.updateShortcut(); completion(false); return nil
            }
            guard let value = Shortcut(event: event) else {
                self.shortcutStatus = "Use a letter or number with Control, Option, or Command. Command–Shift–N stays with Finder."
                return nil
            }
            self.stopRecording(); self.saveShortcut(value); completion(true)
            return nil
        }
    }

    func stopRecording() {
        if let keyMonitor { NSEvent.removeMonitor(keyMonitor) }
        keyMonitor = nil
    }

    func refreshFinderPermission() {
        DispatchQueue.global(qos: .userInitiated).async {
            let status = FinderFolder.permission()
            DispatchQueue.main.async { self.finderStatus = FinderFolder.permissionDescription(status) }
        }
    }

    func requestFinderPermission() {
        guard !requestingPermission else { return }
        requestingPermission = true
        DispatchQueue.global(qos: .userInitiated).async {
            let status = FinderFolder.permission(ask: true)
            DispatchQueue.main.async {
                self.finderStatus = FinderFolder.permissionDescription(status)
                self.requestingPermission = false
            }
        }
    }

    func resolveFolder(completion: @escaping (URL?) -> Void) {
        guard UserDefaults.standard.bool(forKey: "useFinderFolder") else { completion(nil); return }
        DispatchQueue.global(qos: .userInitiated).async {
            let folder = FinderFolder.current()
            DispatchQueue.main.async { completion(folder) }
        }
    }

    deinit { stopRecording() }
}
