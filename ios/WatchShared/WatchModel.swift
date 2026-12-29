import Foundation

/// What the iPhone sends to the watch (WatchConnectivity application context).
/// The watch cannot run the prayer calculation (it needs JavaScriptCore), so the phone sends
/// two weeks of ready times; the watch and its complications read them offline.
struct WatchPrayerDay: Codable, Equatable {
    var date: String          // yyyy-MM-dd in the prayer settings' time zone
    var times: [Double]       // ms since 1970: fajr, sunrise, dhuhr, asr, maghrib, isha
}

struct WatchReading: Codable, Equatable {
    var page: Int
    var surah: String
    var juz: Int
}

struct WatchPayload: Codable, Equatable {
    var version = 1
    var city = ""
    var days: [WatchPrayerDay] = []
    var iqama: [Int] = [20, 0, 20, 20, 10, 20]
    var reading: WatchReading?
    var language: String?     // the interface language on the phone; nil from an older phone app
}

enum WatchShared {
    static let group = "group.com.mushafi.app"
    static let payloadKey = "watch.payload"
    static let contextKey = "payload"
    static let names = ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"]
    static let prayerIndexes = [0, 2, 3, 4, 5]

    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static func load() -> WatchPayload? {
        guard let data = defaults.data(forKey: payloadKey) else { return nil }
        return try? JSONDecoder().decode(WatchPayload.self, from: data)
    }

    static func store(_ data: Data) {
        defaults.set(data, forKey: payloadKey)
    }

    struct Slot: Equatable {
        let index: Int        // into `names`
        let date: Date
        var name: String { WatchText.t(WatchShared.names[index]) }
    }

    /// Every prayer (no sunrise) of the days the phone sent, in order.
    static func slots(_ payload: WatchPayload) -> [Slot] {
        payload.days.flatMap { day in
            prayerIndexes.compactMap { i in
                i < day.times.count ? Slot(index: i, date: Date(timeIntervalSince1970: day.times[i] / 1000)) : nil
            }
        }.sorted { $0.date < $1.date }
    }

    /// The next adhan after `now`, and the adhan before it (for the progress ring).
    static func next(_ payload: WatchPayload, now: Date) -> (slot: Slot, previous: Date)? {
        let all = slots(payload)
        guard let i = all.firstIndex(where: { $0.date > now }) else { return nil }
        let previous = i > 0 ? all[i - 1].date : all[i].date.addingTimeInterval(-6 * 3600)
        return (all[i], previous)
    }

    /// Today's six times (fajr…isha with sunrise) for the watch's own calendar day.
    static func today(_ payload: WatchPayload, now: Date) -> [Slot] {
        let calendar = Calendar.current
        for day in payload.days {
            guard let fajr = day.times.first else { continue }
            if calendar.isDate(Date(timeIntervalSince1970: fajr / 1000), inSameDayAs: now) {
                return day.times.enumerated().map { Slot(index: $0.offset, date: Date(timeIntervalSince1970: $0.element / 1000)) }
            }
        }
        return []
    }

    static func clock(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "h:mm"
        return f.string(from: date)
    }

    static func progress(_ previous: Date, _ target: Date, now: Date) -> Double {
        let total = target.timeIntervalSince(previous)
        guard total > 0 else { return 0 }
        return min(1, max(0, now.timeIntervalSince(previous) / total))
    }
}
