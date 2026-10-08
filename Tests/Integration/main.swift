import AppKit
import Carbon

let original = Shortcut.standard
precondition(original.display == "⌃⇧N" && original.isValid)
precondition(!Shortcut(keyCode: UInt32(kVK_ANSI_N), modifiers: 0, keyLabel: "N").isValid)
precondition(!Shortcut(keyCode: UInt32(kVK_ANSI_N), modifiers: UInt32(cmdKey | shiftKey), keyLabel: "N").isValid)
precondition(!Shortcut(keyCode: 999, modifiers: UInt32(controlKey), keyLabel: "N").isValid)

let first = GlobalShortcut()
let acquired = first.register(original)
guard acquired == noErr else { fatalError("Default shortcut could not be registered: \(acquired). Quit any running New Here test build before running this harness.") }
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
precondition(second.register(original) != noErr, "A conflicting registration must fail")
first.unregister()
precondition(second.register(original) == noErr, "Releasing a shortcut must make it available again")
second.unregister()
print("Shortcut validation, event dispatch, conflict detection, and release passed")
