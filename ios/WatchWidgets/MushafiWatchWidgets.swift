import SwiftUI
import WidgetKit

@main
struct MushafiWatchWidgets: WidgetBundle {
    var body: some Widget {
        NextPrayerComplication()
    }
}

struct PrayerEntry: TimelineEntry {
    let date: Date
    let name: String?
    let target: Date
    let previous: Date
}

struct PrayerProvider: TimelineProvider {
    func placeholder(in context: Context) -> PrayerEntry {
        PrayerEntry(date: .now, name: nil, target: .now, previous: .now)
    }

    func getSnapshot(in context: Context, completion: @escaping (PrayerEntry) -> Void) {
        completion(entries(from: .now, limit: 1).first ?? placeholder(in: context))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PrayerEntry>) -> Void) {
        let list = entries(from: .now, limit: 60)
        let reload = list.last?.date.addingTimeInterval(60) ?? .now.addingTimeInterval(3600)
        completion(Timeline(entries: list.isEmpty ? [PrayerEntry(date: .now, name: nil, target: .now, previous: .now)] : list,
                            policy: .after(reload)))
    }

    /// One entry every 15 minutes (the ring moves) plus one at every adhan (the name changes).
    private func entries(from start: Date, limit: Int) -> [PrayerEntry] {
        guard let payload = WatchShared.load() else { return [] }
        var out: [PrayerEntry] = []
        var moment = start
        while out.count < limit, let next = WatchShared.next(payload, now: moment) {
            out.append(PrayerEntry(date: moment, name: next.slot.name, target: next.slot.date, previous: next.previous))
            let step = moment.addingTimeInterval(15 * 60)
            moment = step < next.slot.date ? step : next.slot.date.addingTimeInterval(1)
        }
        return out
    }
}

struct NextPrayerComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiNextPrayer", provider: PrayerProvider()) { entry in
            ComplicationView(entry: entry)
                .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName(WatchText.t("الصلاة القادمة"))
        .description(WatchText.t("الصلاة القادمة ووقتها من مصحفي."))
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}

private let gold = Color(red: 0.914, green: 0.773, blue: 0.486)

struct ComplicationView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PrayerEntry

    private var progress: Double { WatchShared.progress(entry.previous, entry.target, now: entry.date) }

    var body: some View {
        if let name = entry.name {
            switch family {
            case .accessoryCircular:
                Gauge(value: progress) {
                    Text(name)
                } currentValueLabel: {
                    VStack(spacing: 0) {
                        Text(name).font(.system(size: 10, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.6)
                        Text(WatchShared.clock(entry.target)).font(.system(size: 13, weight: .bold, design: .rounded))
                    }
                }
                .gaugeStyle(.accessoryCircularCapacity)
                .tint(gold)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text(WatchText.t("مصحفي") + " · " + WatchText.t("الصلاة القادمة")).font(.system(size: 11)).foregroundStyle(gold)
                    Text("\(name) \(WatchShared.clock(entry.target))").font(.system(size: 16, weight: .bold, design: .rounded))
                    Text(timerInterval: entry.date...max(entry.date, entry.target), countsDown: true)
                        .font(.system(size: 13, design: .rounded))
                        .monospacedDigit()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case .accessoryCorner:
                Text(WatchShared.clock(entry.target))
                    .font(.system(size: 16, weight: .bold, design: .rounded))
                    .widgetLabel {
                        Gauge(value: progress) { Text(name) }
                            .tint(gold)
                    }
            default:
                Text("\(name) \(WatchShared.clock(entry.target))")
            }
        } else {
            switch family {
            case .accessoryInline: Text(WatchText.t("مصحفي"))
            case .accessoryRectangular:
                HStack(spacing: 6) {
                    Image(systemName: "moon.stars.fill").font(.title3).foregroundStyle(gold)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(WatchText.t("مصحفي")).font(.system(size: 16, weight: .bold))
                        Text(WatchText.t("الصلاة · المسبحة · الأذكار")).font(.system(size: 11)).foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case .accessoryCorner:
                Image(systemName: "moon.stars.fill").font(.title3).foregroundStyle(gold)
                    .widgetLabel { Text(WatchText.t("مصحفي")) }
            default:
                ZStack {
                    AccessoryWidgetBackground()
                    Image(systemName: "moon.stars.fill").font(.title3).foregroundStyle(gold)
                }
            }
        }
    }
}
