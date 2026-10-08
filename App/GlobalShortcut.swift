import AppKit
import Carbon

struct Shortcut: Equatable {
    var keyCode: UInt32
    var modifiers: UInt32
    var keyLabel: String

    static let standard = Shortcut(keyCode: UInt32(kVK_ANSI_N), modifiers: UInt32(controlKey | shiftKey), keyLabel: "N")

    static var saved: Shortcut {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: "shortcutKeyCode") != nil,
              let label = defaults.string(forKey: "shortcutKeyLabel") else { return .standard }
        let value = Shortcut(keyCode: UInt32(clamping: defaults.integer(forKey: "shortcutKeyCode")),
                             modifiers: UInt32(clamping: defaults.integer(forKey: "shortcutModifiers")), keyLabel: label)
        return value.isValid ? value : .standard
    }

    var isValid: Bool {
        let allowed = UInt32(controlKey | optionKey | shiftKey | cmdKey)
        return keyCode <= 127 && !keyLabel.isEmpty && modifiers & ~allowed == 0
            && modifiers & UInt32(controlKey | optionKey | cmdKey) != 0
            && !(keyCode == UInt32(kVK_ANSI_N) && modifiers == UInt32(cmdKey | shiftKey))
    }

    var display: String {
        (modifiers & UInt32(controlKey) != 0 ? "⌃" : "")
        + (modifiers & UInt32(optionKey) != 0 ? "⌥" : "")
        + (modifiers & UInt32(shiftKey) != 0 ? "⇧" : "")
        + (modifiers & UInt32(cmdKey) != 0 ? "⌘" : "") + keyLabel
    }

    func save() {
        let defaults = UserDefaults.standard
        defaults.set(Int(keyCode), forKey: "shortcutKeyCode")
        defaults.set(Int(modifiers), forKey: "shortcutModifiers")
        defaults.set(keyLabel, forKey: "shortcutKeyLabel")
    }

    init(keyCode: UInt32, modifiers: UInt32, keyLabel: String) {
        self.keyCode = keyCode; self.modifiers = modifiers; self.keyLabel = keyLabel
    }

    init?(event: NSEvent) {
        let flags = event.modifierFlags
        var mask: UInt32 = 0
        if flags.contains(.control) { mask |= UInt32(controlKey) }
        if flags.contains(.option) { mask |= UInt32(optionKey) }
        if flags.contains(.shift) { mask |= UInt32(shiftKey) }
        if flags.contains(.command) { mask |= UInt32(cmdKey) }
        let label = event.charactersIgnoringModifiers?.uppercased() ?? ""
        guard label.count == 1, let scalar = label.unicodeScalars.first,
              CharacterSet.alphanumerics.contains(scalar) else { return nil }
        self.init(keyCode: UInt32(event.keyCode), modifiers: mask, keyLabel: label)
        guard isValid else { return nil }
    }
}

final class GlobalShortcut {
    private var hotKey: EventHotKeyRef?
    private var handler: EventHandlerRef?
    private var handlerStatus: OSStatus = noErr
    var onInvoke: (() -> Void)?

    init() {
        var event = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        handlerStatus = InstallEventHandler(GetApplicationEventTarget(), { _, event, context in
            guard let context, let event else { return OSStatus(eventNotHandledErr) }
            var identifier = EventHotKeyID()
            let status = GetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil,
                                           MemoryLayout<EventHotKeyID>.size, nil, &identifier)
            guard status == noErr, identifier.signature == 0x4E484552, identifier.id == 1 else { return OSStatus(eventNotHandledErr) }
            let shortcut = Unmanaged<GlobalShortcut>.fromOpaque(context).takeUnretainedValue()
            DispatchQueue.main.async { shortcut.onInvoke?() }
            return noErr
        }, 1, &event, Unmanaged.passUnretained(self).toOpaque(), &handler)
    }

    @discardableResult
    func register(_ shortcut: Shortcut) -> OSStatus {
        unregister()
        guard handlerStatus == noErr else { return handlerStatus }
        guard shortcut.isValid else { return OSStatus(paramErr) }
        let identifier = EventHotKeyID(signature: 0x4E484552, id: 1)
        return RegisterEventHotKey(shortcut.keyCode, shortcut.modifiers, identifier, GetApplicationEventTarget(), 0, &hotKey)
    }

    func unregister() {
        if let hotKey { UnregisterEventHotKey(hotKey) }
        hotKey = nil
    }

    deinit {
        unregister()
        if let handler { RemoveEventHandler(handler) }
    }
}
