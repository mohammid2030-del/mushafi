import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif
#if canImport(AppIntents)
import AppIntents
#endif

/// Dynamic Island / Lock Screen Live Activities shared by the app (which starts and updates them)
/// and the widget extension (which draws them).
///
/// Three kinds, one attributes type:
///   • prayer  – countdown to the next adhan, then to the iqama
///   • iftar   – Ramadan: countdown from Fajr to Maghrib, then the iftar dua
///   • tasbeeh – a counter with a +1 button (iOS 17+) that works without opening the app
#if canImport(ActivityKit)
@available(iOS 16.1, *)
struct MushafiActivityAttributes: ActivityAttributes {
    /// "prayer", "iftar" or "tasbeeh"
    var kind: String

    struct Slot: Codable, Hashable {
        var name: String
        var time: Date
    }

    struct ContentState: Codable, Hashable {
        // prayer / iftar
        var name: String = ""
        var key: String = ""
        var start: Date = Date()
        var target: Date = Date()
        var iqama: Date = Date()
        var city: String = ""
        var slots: [Slot] = []
        var ramadanDay: Int = 0
        var suhoor: Date = Date()
        var muted: Bool = false
        // tasbeeh
        var phrase: String = ""
        var count: Int = 0
        var goal: Int = 0
        var label: String = ""
        var nextPhrase: String = ""
        var completed: Bool = false
    }
}
#endif

/// Deep links the activity buttons open (handled by AppRouter: mushafi-app://open/<route>).
enum LiveActivityLinks {
    static let reader = URL(string: "mushafi-app://open/reader")!
    static let prayer = URL(string: "mushafi-app://open/prayer")!
    static let evening = URL(string: "mushafi-app://open/adhkar-evening")!
    static let sebha = URL(string: "mushafi-app://open/sebha")!
}

// MARK: - Buttons (iOS 17+). They run inside the app process, even when the app is closed.

#if canImport(AppIntents)
@available(iOS 17.0, *)
struct TasbeehCountIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "تسبيحة"
    static var isDiscoverable: Bool = false
    init() {}
    func perform() async throws -> some IntentResult {
        #if MUSHAFI_APP
        await LiveActivityCenter.shared.tasbeehCount()
        #endif
        return .result()
    }
}

@available(iOS 17.0, *)
struct TasbeehResetIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "تصفير"
    static var isDiscoverable: Bool = false
    init() {}
    func perform() async throws -> some IntentResult {
        #if MUSHAFI_APP
        await LiveActivityCenter.shared.tasbeehReset()
        #endif
        return .result()
    }
}

@available(iOS 17.0, *)
struct TasbeehNextIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "الذكر التالي"
    static var isDiscoverable: Bool = false
    init() {}
    func perform() async throws -> some IntentResult {
        #if MUSHAFI_APP
        await LiveActivityCenter.shared.tasbeehNext()
        #endif
        return .result()
    }
}

@available(iOS 17.0, *)
struct PrayerMuteIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "كتم الأذان"
    static var isDiscoverable: Bool = false
    init() {}
    func perform() async throws -> some IntentResult {
        #if MUSHAFI_APP
        await LiveActivityCenter.shared.muteNextAdhan()
        #endif
        return .result()
    }
}

@available(iOS 17.0, *)
struct PrayerDoneIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "صلّيت"
    static var isDiscoverable: Bool = false
    init() {}
    func perform() async throws -> some IntentResult {
        #if MUSHAFI_APP
        await LiveActivityCenter.shared.prayerDone()
        #endif
        return .result()
    }
}
#endif
