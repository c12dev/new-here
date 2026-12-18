import AppKit
import Carbon

let original = Shortcut.standard
precondition(original.display == "⌃⇧N" && original.isValid)
precondition(!Shortcut(keyCode: UInt32(kVK_ANSI_N), modifiers: 0, keyLabel: "N").isValid)
precondition(!Shortcut(keyCode: UInt32(kVK_ANSI_N), modifiers: UInt32(cmdKey | shiftKey), keyLabel: "N").isValid)
precondition(!Shortcut(keyCode: 999, modifiers: UInt32(controlKey), keyLabel: "N").isValid)

let first = GlobalShortcut()
// Do not compete with the installed app's default shortcut during validation.
// Acquire one uncommon combination, then test real conflicts against that key.
let candidates: [(Int, String)] = [(kVK_ANSI_N, "N"), (kVK_ANSI_M, "M"), (kVK_ANSI_B, "B")]
let acquired = candidates.lazy.map { key, label in
    Shortcut(keyCode: UInt32(key), modifiers: UInt32(controlKey | optionKey | shiftKey | cmdKey), keyLabel: label)
}.first { first.register($0) == noErr }
guard let acquired else { fatalError("No isolated shortcut was available for the integration harness.") }
var invoked = false
first.onInvoke = { invoked = true }
var event: EventRef?
precondition(CreateEvent(nil, OSType(kEventClassKeyboard), UInt32(kEventHotKeyPressed), 0, 0, &event) == noErr)
var identifier = EventHotKeyID(signature: 0x4E484552, id: 1)
precondition(SetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), MemoryLayout<EventHotKeyID>.size, &identifier) == noErr)
precondition(SendEventToEventTarget(event, GetApplicationEventTarget()) == noErr)
ReleaseEvent(event)
let deadline = Date().addingTimeInterval(1)
while !invoked && Date() < deadline { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }
precondition(invoked, "A registered hot-key event must invoke the creation callback")
let second = GlobalShortcut()
precondition(second.register(acquired) != noErr, "A conflicting registration must fail")
first.unregister()
precondition(second.register(acquired) == noErr, "Releasing a shortcut must make it available again")
second.unregister()

let application = NSApplication.shared
let previousEnabled = UserDefaults.standard.object(forKey: "shortcutEnabled")
defer {
    if let previousEnabled { UserDefaults.standard.set(previousEnabled, forKey: "shortcutEnabled") }
    else { UserDefaults.standard.removeObject(forKey: "shortcutEnabled") }
}
UserDefaults.standard.set(false, forKey: "shortcutEnabled")
let integration = FinderIntegration()
var cancelled = 0
integration.beginRecording { accepted in precondition(!accepted); cancelled += 1 }
precondition(integration.isRecording)
integration.stopRecording()
precondition(!integration.isRecording && cancelled == 1)
integration.beginRecording { accepted in precondition(!accepted); cancelled += 1 }
integration.updateShortcut()
precondition(!integration.isRecording && cancelled == 2 && integration.shortcutStatus == "Shortcut is off.")
integration.beginRecording { accepted in precondition(!accepted); cancelled += 1 }
NotificationCenter.default.post(name: NSApplication.didResignActiveNotification, object: application)
precondition(!integration.isRecording && cancelled == 3)
print("Shortcut validation, event dispatch, conflict detection, release, and recorder cancellation passed")
