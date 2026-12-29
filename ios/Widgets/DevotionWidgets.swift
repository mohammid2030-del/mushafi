import SwiftUI
import WidgetKit

// MARK: - Content

struct DevotionItem {
    let id: String
    let title: String
    let text: String
    let reference: String
    let count: Int
    let groups: [String]
}

enum Devotions {
    static let all: [DevotionItem] = {
        guard let data = SharedResources.json("widget-devotions") as? [String: Any],
              let items = data["items"] as? [[String: Any]] else { return [] }
        return items.compactMap { item in
            guard let id = item["id"] as? String, let text = item["text"] as? String else { return nil }
            return DevotionItem(id: id, title: item["title"] as? String ?? "", text: text,
                                reference: item["reference"] as? String ?? "",
                                count: item["count"] as? Int ?? 0,
                                groups: item["groups"] as? [String] ?? [])
        }
    }()

    static func group(_ id: String) -> [DevotionItem] { all.filter { $0.groups.contains(id) } }
}

struct Verse {
    let key: String
    let text: String
    let translation: String
    let surah: String

    var ayahNumber: String {
        WidgetText.number(Int(key.split(separator: ":").last ?? "") ?? 0)
    }
}

enum Verses {
    static func daily(at date: Date) -> Verse? {
        guard let data = SharedResources.json("widget-daily-verses") as? [String: Any],
              let order = data["order"] as? [String], !order.isEmpty,
              let ar = data["ar"] as? [String: String] else { return nil }
        let key = order[WidgetText.dailyIndex(order.count, at: date)]
        let en = data["en"] as? [String: String] ?? [:]
        let names = data[WidgetText.arabicScript ? "surah" : "surahEn"] as? [String: String] ?? [:]
        var surah = names[key] ?? ""
        if !["ar", "en"].contains(WidgetText.language), let arabic = (data["surah"] as? [String: String])?[key] {
            let named = WidgetText.t("سورة " + arabic)
            if named != "سورة " + arabic { surah = named }
        }
        return Verse(key: key, text: ar[key] ?? "", translation: en[key] ?? "", surah: surah)
    }
}

// MARK: - Daily verse

struct VerseEntry: TimelineEntry {
    let date: Date
    let verse: Verse?
}

struct VerseProvider: TimelineProvider {
    func placeholder(in context: Context) -> VerseEntry { VerseEntry(date: Date(), verse: Verses.daily(at: Date())) }
    func getSnapshot(in context: Context, completion: @escaping (VerseEntry) -> Void) { completion(placeholder(in: context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<VerseEntry>) -> Void) {
        let now = Date()
        let midnight = WidgetText.nextMidnight(after: now)
        completion(Timeline(entries: [VerseEntry(date: now, verse: Verses.daily(at: now)),
                                      VerseEntry(date: midnight, verse: Verses.daily(at: midnight))],
                            policy: .after(midnight.addingTimeInterval(60))))
    }
}

// MARK: - Adhkar for the time of day (morning / evening / sleep)

enum AdhkarPeriod: String {
    case morning, evening, sleep

    static func at(_ entry: PrayerEntry) -> AdhkarPeriod {
        if entry.configured, let previous = entry.previous {
            switch previous.key {
            case "fajr", "dhuhr": return .morning
            case "asr", "maghrib": return .evening
            default: return .sleep
            }
        }
        let hour = Calendar.current.component(.hour, from: entry.date)
        switch hour {
        case 4..<15: return .morning
        case 15..<20: return .evening
        default: return .sleep
        }
    }

    var title: String {
        switch self {
        case .morning: return WidgetText.t("أذكار الصباح")
        case .evening: return WidgetText.t("أذكار المساء")
        case .sleep: return WidgetText.t("أذكار النوم")
        }
    }

    func item(at date: Date) -> DevotionItem? {
        let items = Devotions.group(rawValue)
        guard !items.isEmpty else { return nil }
        return items[WidgetText.slotIndex(items.count, hours: 2, at: date)]
    }
}

// MARK: - Last read page

struct ReadingEntry: TimelineEntry {
    let date: Date
    let state: ReadingState?
}

struct ReadingProvider: TimelineProvider {
    func placeholder(in context: Context) -> ReadingEntry {
        ReadingEntry(date: Date(), state: ReadingState(page: 1, surah: "الفاتحة", juz: 1, started: true))
    }
    func getSnapshot(in context: Context, completion: @escaping (ReadingEntry) -> Void) {
        completion(ReadingEntry(date: Date(), state: WidgetStore.reading() ?? placeholder(in: context).state))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ReadingEntry>) -> Void) {
        // The app reloads this widget whenever the reading position changes.
        completion(Timeline(entries: [ReadingEntry(date: Date(), state: WidgetStore.reading())], policy: .never))
    }
}
