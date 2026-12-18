import SwiftUI
import WidgetKit

// MARK: - Timeline

struct PrayerTime: Hashable {
    let key: String
    let name: String
    let at: Date
    /// Sunrise is listed with the prayers but never counted as one.
    let isPrayer: Bool

    var icon: String {
        switch key {
        case "fajr": return "sun.haze.fill"
        case "sunrise": return "sunrise.fill"
        case "dhuhr": return "sun.max.fill"
        case "asr": return "sun.min.fill"
        case "maghrib": return "sunset.fill"
        default: return "moon.stars.fill"
        }
    }
}

struct PrayerEntry: TimelineEntry {
    let date: Date
    let configured: Bool
    let city: String
    let zone: TimeZone
    /// Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha of the prayer day that holds `next`.
    let today: [PrayerTime]
    let next: PrayerTime?
    let previous: PrayerTime?
    let following: PrayerTime?

    /// Within 30 minutes after an adhan.
    var sinceAdhan: PrayerTime? {
        guard let previous, date.timeIntervalSince(previous.at) < PrayerEntry.afterWindow else { return nil }
        return previous
    }

    static let afterWindow: TimeInterval = 30 * 60

    /// Interval used by progress rings: previous adhan → next adhan.
    var interval: ClosedRange<Date>? {
        guard let next else { return nil }
        let start = previous?.at ?? next.at.addingTimeInterval(-6 * 3600)
        return start < next.at ? start...next.at : nil
    }
}

struct PrayerProvider: TimelineProvider {
    /// Also refresh 30 minutes after each adhan (prayer counter, adhkar period).
    var afterAdhan = false

    func placeholder(in context: Context) -> PrayerEntry { Self.sample() }
    func getSnapshot(in context: Context, completion: @escaping (PrayerEntry) -> Void) {
        let live = Self.entries(afterAdhan: afterAdhan).first
        completion(context.isPreview && live?.configured != true ? Self.sample() : (live ?? Self.sample()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<PrayerEntry>) -> Void) {
        let entries = Self.entries(afterAdhan: afterAdhan)
        let refresh = entries.last.map { $0.date.addingTimeInterval(60) } ?? Date().addingTimeInterval(3600)
        completion(Timeline(entries: entries, policy: .after(refresh)))
    }

    static let rowKeys = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]
    static func rowName(_ key: String) -> String {
        switch key {
        case "fajr": return WidgetText.t("الفجر")
        case "sunrise": return WidgetText.t("الشروق")
        case "dhuhr": return WidgetText.t("الظهر")
        case "asr": return WidgetText.t("العصر")
        case "maghrib": return WidgetText.t("المغرب")
        default: return WidgetText.t("العشاء")
        }
    }

    static func sample(now: Date = Date()) -> PrayerEntry {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: now)
        let minutes = [4 * 60 + 38, 6 * 60 + 1, 11 * 60 + 41, 14 * 60 + 47, 17 * 60 + 13, 18 * 60 + 43]
        var rows = zip(rowKeys, minutes).map { key, minute in
            PrayerTime(key: key, name: rowName(key), at: start.addingTimeInterval(Double(minute) * 60), isPrayer: key != "sunrise")
        }
        if !rows.contains(where: { $0.isPrayer && $0.at > now }) {
            rows = rows.map { PrayerTime(key: $0.key, name: $0.name, at: $0.at.addingTimeInterval(86_400), isPrayer: $0.isPrayer) }
        }
        let prayers = rows.filter(\.isPrayer)
        let next = prayers.first { $0.at > now }
        let previous = prayers.last { $0.at <= now }
        let following = next.flatMap { n in prayers.first { $0.at > n.at } }
        return PrayerEntry(date: now, configured: true, city: WidgetText.t("مكة المكرمة"), zone: .current,
                           today: rows, next: next, previous: previous, following: following)
    }

    /// One entry now, one at every adhan (and 30 min after it), and one after midnight.
    static func entries(now: Date = Date(), afterAdhan: Bool = false) -> [PrayerEntry] {
        let settings = PrayerSettings.load()
        let zone = settings.timezone
        let city = settings.string("city")
        let empty = [PrayerEntry(date: now, configured: false, city: city, zone: zone, today: [], next: nil, previous: nil, following: nil)]
        guard (settings.json["confirmed"] as? Bool) == true else { return empty }

        var days: [[PrayerTime]] = []
        for add in -1...2 {
            guard let day = try? PrayerCalculator.calculate(settings, PrayerCalculator.day(settings, now: now, add: add)) else { continue }
            let rows: [PrayerTime] = rowKeys.compactMap { key in
                guard let ms = day[key] as? Int64 else { return nil }
                return PrayerTime(key: key, name: rowName(key), at: Date(timeIntervalSince1970: TimeInterval(ms) / 1000), isPrayer: key != "sunrise")
            }
            if !rows.isEmpty { days.append(rows) }
        }
        let prayers = days.flatMap { $0 }.filter(\.isPrayer)
        guard !prayers.isEmpty else { return empty }

        let horizon = now.addingTimeInterval(86_400)
        var moments: Set<Date> = [now, WidgetText.nextMidnight(after: now)]
        for prayer in prayers {
            if prayer.at > now && prayer.at < horizon { moments.insert(prayer.at) }
            let after = prayer.at.addingTimeInterval(PrayerEntry.afterWindow)
            if afterAdhan && after > now && after < horizon { moments.insert(after) }
        }
        return moments.sorted().map { moment in
            let next = prayers.first { $0.at > moment }
            let previous = prayers.last { $0.at <= moment }
            let following = next.flatMap { n in prayers.first { $0.at > n.at } }
            let list = days.first { day in day.contains { $0.isPrayer && $0.at > moment } } ?? days.last ?? []
            return PrayerEntry(date: moment, configured: true, city: city, zone: zone,
                               today: list, next: next, previous: previous, following: following)
        }
    }
}
