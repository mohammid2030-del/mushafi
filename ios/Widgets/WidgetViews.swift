import SwiftUI
import WidgetKit

// The Home Screen and Lock Screen widgets.
//
// Home Screen: gold on dark brown, or deep gold on sand in light mode. Names in the Mushaf
// script (Amiri Quran), large numbers, no app icon.
// Lock Screen: plain white text in large type; the system draws the material.
//
// Widget kinds are kept from the previous version where a widget does the same job, so
// widgets people already placed update to the new design instead of disappearing.

// MARK: - Shared pieces

/// Lets the snapshot tool render a view as a given size outside WidgetKit.
private struct PreviewFamilyKey: EnvironmentKey { static let defaultValue: WidgetFamily? = nil }
extension EnvironmentValues {
    var previewFamily: WidgetFamily? {
        get { self[PreviewFamilyKey.self] }
        set { self[PreviewFamilyKey.self] = newValue }
    }
}

private func theme(_ scheme: ColorScheme) -> MTheme { MTheme(dark: scheme == .dark) }

/// Gold crescent and caption at the top of a Home Screen widget.
struct MHeader: View {
    let title: String
    let theme: MTheme
    var body: some View {
        HStack(spacing: 5) {
            Image(systemName: "moon.fill").font(.system(size: 11, weight: .semibold))
            Text(title).font(WidgetFont.ui(12.5, .heavy)).lineLimit(1)
            Spacer(minLength: 0)
        }
        .foregroundStyle(theme.gold)
        .widgetAccentable()
    }
}

/// Thin gold progress bar.
struct MBar: View {
    let value: Double
    let theme: MTheme
    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(theme.track)
                Capsule().fill(theme.goldFill)
                    .frame(width: max(5, proxy.size.width * min(1, max(0, value))))
                    .widgetAccentable()
            }
        }
        .frame(height: 5)
    }
}

/// Bar that fills by itself from the previous adhan to the next one.
struct MTimerBar: View {
    let range: ClosedRange<Date>?
    let theme: MTheme
    var body: some View {
        if let range {
            ProgressView(timerInterval: range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .progressViewStyle(.linear)
                .tint(theme.gold)
                .widgetAccentable()
        }
    }
}

/// Live countdown, Western digits, monospaced.
struct MTimer: View {
    let to: Date
    let size: CGFloat
    var alignment: TextAlignment = .leading
    var body: some View {
        Text(to, style: .timer)
            .font(WidgetFont.number(size, .heavy))
            .monospacedDigit()
            .multilineTextAlignment(alignment)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }
}

/// One prayer in a row or grid: name in the Mushaf script above its time.
struct MPrayerCell: View {
    let prayer: PrayerTime
    let current: Bool
    let zone: TimeZone
    let theme: MTheme
    var nameSize: CGFloat = 11.5
    var timeSize: CGFloat = 17
    var body: some View {
        VStack(spacing: 0) {
            Text(prayer.name).font(WidgetFont.ui(nameSize, .bold)).lineLimit(1).minimumScaleFactor(0.7)
            Text(WidgetText.shortTime(prayer.at, zone: zone)).font(WidgetFont.number(timeSize, .heavy))
                .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
        }
        .foregroundStyle(current ? theme.ink : theme.muted)
        .padding(.vertical, 3)
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity)
        .background(RoundedRectangle(cornerRadius: 11, style: .continuous)
            .fill(current ? theme.highlight : Color.clear))
        .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous)
            .stroke(current ? theme.highlightEdge : Color.clear, lineWidth: 0.8))
        .widgetAccentable(current)
    }
}

struct MNotConfigured: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if family.isAccessory {
            VStack(alignment: .leading, spacing: 1) {
                Image(systemName: "location.circle").font(.system(size: 15, weight: .semibold))
                Text(WidgetText.t("افتح مصحفي لتحديد الموقع")).font(WidgetFont.ui(12, .semibold)).lineLimit(2)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessoryContainer()
        } else {
            let t = theme(scheme)
            VStack(spacing: 8) {
                Image(systemName: "location.circle.fill").font(.title2).foregroundStyle(t.gold)
                Text(WidgetText.t("افتح مصحفي لمراجعة الموقع والمواقيت"))
                    .font(WidgetFont.ui(13, .bold)).foregroundStyle(t.ink)
                    .multilineTextAlignment(.center)
            }
            .homeContainer(t)
        }
    }
}

enum DateText {
    static func weekday(_ date: Date) -> String {
        WidgetText.arabicScript ? WidgetText.arabicWeekday(date) : WidgetText.formatted(date, .gregorian, "EEEE")
    }
    static func hijriDay(_ date: Date) -> String { WidgetText.number(Hijri.day(date)) }
    static func hijriMonth(_ date: Date) -> String { WidgetText.formatted(date, .islamicUmmAlQura, "MMMM") }
    static func hijriYear(_ date: Date) -> String { WidgetText.formatted(date, .islamicUmmAlQura, "y") }
    /// Day and month (and year) in reading order; the mark keeps «8 رجب» from flipping to «رجب 8».
    static func hijri(_ date: Date, year: Bool = false) -> String {
        let text = "\(hijriDay(date)) \(hijriMonth(date))" + (year ? " \(hijriYear(date))" : "")
        return UiLanguage.isRTL ? "\u{200F}" + text : text
    }
    static func gregorian(_ date: Date, year: Bool = true) -> String {
        WidgetText.formatted(date, .gregorian, year ? "dMMMMy" : "dMMMM")
    }
}

// MARK: - Next prayer (Home small · Lock rectangular and circular)

struct NextPrayerView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: PrayerEntry

    var body: some View {
        Group {
            if let next = entry.next, entry.configured {
                switch family {
                case .accessoryCircular: circular(next)
                case .accessoryRectangular: rectangular(next)
                default: small(next)
                }
            } else {
                MNotConfigured()
            }
        }
        .widgetChrome("prayer")
    }

    private func small(_ next: PrayerTime) -> some View {
        let t = theme(scheme)
        return VStack(alignment: .leading, spacing: 0) {
            MHeader(title: WidgetText.t("الصلاة القادمة"), theme: t)
            Spacer(minLength: 0)
            Text(next.name).font(WidgetFont.quran(46)).foregroundStyle(t.ink)
                .lineLimit(1).minimumScaleFactor(0.6)
            MTimer(to: next.at, size: 28).foregroundStyle(t.goldFill).widgetAccentable()
            Spacer(minLength: 2)
            HStack {
                Text(WidgetText.t("الأذان"))
                Spacer(minLength: 2)
                Text(WidgetText.time(next.at, zone: entry.zone)).monospacedDigit()
            }
            .font(WidgetFont.ui(12.5, .bold)).foregroundStyle(t.muted).lineLimit(1)
            MTimerBar(range: entry.interval, theme: t)
        }
        .homeContainer(t)
    }

    private func rectangular(_ next: PrayerTime) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text(next.name).font(WidgetFont.quran(22)).lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 2)
                Text(WidgetText.time(next.at, zone: entry.zone)).font(WidgetFont.ui(13, .bold))
                    .foregroundStyle(.secondary).lineLimit(1)
            }
            HStack(alignment: .firstTextBaseline) {
                Text(WidgetText.t("بعد")).font(WidgetFont.ui(13, .bold)).foregroundStyle(.secondary)
                Spacer(minLength: 2)
                MTimer(to: next.at, size: 21, alignment: .trailing).widgetAccentable()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessoryContainer()
    }

    private func circular(_ next: PrayerTime) -> some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Text(next.name).font(WidgetFont.quran(13)).lineLimit(1).minimumScaleFactor(0.6)
                Text(WidgetText.shortTime(next.at, zone: entry.zone)).font(WidgetFont.number(18, .heavy))
                    .lineLimit(1).minimumScaleFactor(0.6).widgetAccentable()
            }
            .padding(.horizontal, 4)
        }
        .accessoryContainer()
    }
}

struct NextPrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiNextPrayer", provider: PrayerProvider()) { entry in
            NextPrayerView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("الصلاة القادمة"))
        .description(WidgetText.t("اسم الصلاة القادمة والوقت المتبقي على الأذان"))
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

// MARK: - Today's prayer times (Home medium · Lock rectangular)

struct PrayerTimesView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: PrayerEntry

    var body: some View {
        Group {
            if let next = entry.next, entry.configured, !entry.today.isEmpty {
                if family == .accessoryRectangular { lock(next) } else { medium(next) }
            } else {
                MNotConfigured()
            }
        }
        .widgetChrome("prayer")
    }

    private func medium(_ next: PrayerTime) -> some View {
        let t = theme(scheme)
        return VStack(alignment: .leading, spacing: 0) {
            MHeader(title: WidgetText.t("مواقيت اليوم"), theme: t)
            HStack(alignment: .bottom) {
                Text(next.name).font(WidgetFont.quran(38)).foregroundStyle(t.ink).lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 4)
                VStack(alignment: .trailing, spacing: 0) {
                    Text(WidgetText.t("بعد")).font(WidgetFont.ui(12, .bold)).foregroundStyle(t.muted)
                    MTimer(to: next.at, size: 28, alignment: .trailing)
                        .foregroundStyle(t.goldFill).widgetAccentable()
                        .frame(maxWidth: 140, alignment: .trailing)
                }
            }
            Spacer(minLength: 0)
            HStack(spacing: 2) {
                ForEach(entry.today, id: \.self) { prayer in
                    MPrayerCell(prayer: prayer, current: prayer.key == next.key && prayer.at == next.at,
                                zone: entry.zone, theme: t)
                }
            }
        }
        .homeContainer(t)
    }

    /// Lock Screen: six times in a 3 × 2 grid, the next one at full strength.
    private func lock(_ next: PrayerTime) -> some View {
        let rows = [Array(entry.today.prefix(3)), Array(entry.today.dropFirst(3).prefix(3))]
        return VStack(spacing: 2) {
            ForEach(0..<rows.count, id: \.self) { index in
                HStack(spacing: 2) {
                    ForEach(rows[index], id: \.self) { prayer in
                        let current = prayer.key == next.key && prayer.at == next.at
                        VStack(spacing: 0) {
                            Text(prayer.name).font(WidgetFont.ui(11, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                            Text(WidgetText.shortTime(prayer.at, zone: entry.zone)).font(WidgetFont.number(15, .heavy))
                                .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                                .underline(current)
                        }
                        .frame(maxWidth: .infinity)
                        .opacity(current ? 1 : 0.62)
                        .widgetAccentable(current)
                    }
                }
            }
        }
        .accessoryContainer()
    }
}

struct PrayerTimesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiPrayerTimes", provider: PrayerProvider()) { entry in
            PrayerTimesView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("مواقيت اليوم"))
        .description(WidgetText.t("مواقيت الصلاة كاملة مع الوقت المتبقي على الصلاة القادمة"))
        .supportedFamilies([.systemMedium, .accessoryRectangular])
    }
}

// MARK: - Three prayers: previous, next and the one after (Lock rectangular)

struct ThreePrayersView: View {
    let entry: PrayerEntry

    var body: some View {
        Group {
            if let next = entry.next, entry.configured {
                let items = [entry.previous, next, entry.following].compactMap { $0 }
                HStack(spacing: 2) {
                    ForEach(items, id: \.self) { prayer in
                        let current = prayer == next
                        VStack(spacing: 0) {
                            Text(prayer.name).font(WidgetFont.ui(12.5, .heavy)).lineLimit(1).minimumScaleFactor(0.7)
                            Text(WidgetText.shortTime(prayer.at, zone: entry.zone)).font(WidgetFont.number(17, .heavy))
                                .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .padding(.vertical, 3)
                        .frame(maxWidth: .infinity)
                        .background(RoundedRectangle(cornerRadius: 11, style: .continuous)
                            .fill(current ? Color.white.opacity(0.28) : Color.clear))
                        .widgetAccentable(current)
                    }
                }
                .padding(4)
                .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(Color.white.opacity(0.12)))
                .accessoryContainer()
            } else {
                MNotConfigured()
            }
        }
        .widgetChrome("prayer")
    }
}

struct ThreePrayersWidget: Widget {
    var body: some WidgetConfiguration {
        // Kind kept from the previous Lock Screen prayer table.
        StaticConfiguration(kind: "MushafiPrayerTable", provider: PrayerProvider()) { entry in
            ThreePrayersView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("ثلاث صلوات"))
        .description(WidgetText.t("الصلاة السابقة والقادمة والتي بعدها"))
        .supportedFamilies([.accessoryRectangular])
    }
}

// MARK: - «يومي مع مصحفي» (Home large): date, prayer times and the verse of the day

struct DailyView: View {
    @Environment(\.colorScheme) private var scheme
    let entry: PrayerEntry

    var body: some View {
        Group {
            if let next = entry.next, entry.configured, !entry.today.isEmpty {
                content(next)
            } else {
                MNotConfigured()
            }
        }
        .widgetChrome("prayer")
    }

    private func content(_ next: PrayerTime) -> some View {
        let t = theme(scheme)
        let date = entry.date
        let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: 3)
        return VStack(alignment: .leading, spacing: 0) {
            MHeader(title: WidgetText.t("يومي مع مصحفي"), theme: t)
            HStack(alignment: .bottom) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(DateText.weekday(date)).font(WidgetFont.quran(38)).foregroundStyle(t.ink).lineLimit(1)
                    HStack(spacing: 4) {
                        Text(DateText.hijri(date, year: true)).foregroundStyle(t.ink)
                        Text("· \(DateText.gregorian(date, year: false))").foregroundStyle(t.muted)
                    }
                    .font(WidgetFont.ui(13.5, .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                }
                Spacer(minLength: 4)
                VStack(alignment: .trailing, spacing: 0) {
                    Text("\(next.name) \(WidgetText.t("بعد"))").font(WidgetFont.ui(12.5, .bold))
                        .foregroundStyle(t.muted).lineLimit(1)
                    MTimer(to: next.at, size: 32, alignment: .trailing)
                        .foregroundStyle(t.goldFill).widgetAccentable()
                        .frame(maxWidth: 160, alignment: .trailing)
                }
            }
            MTimerBar(range: entry.interval, theme: t).padding(.top, 8)
            LazyVGrid(columns: columns, spacing: 4) {
                ForEach(entry.today, id: \.self) { prayer in
                    MPrayerCell(prayer: prayer, current: prayer.key == next.key && prayer.at == next.at,
                                zone: entry.zone, theme: t, nameSize: 13, timeSize: 19)
                }
            }
            .padding(.top, 8)
            Rectangle().fill(t.line).frame(height: 1).padding(.top, 8)
            if let verse = Verses.daily(at: date) {
                Spacer(minLength: 0)
                Text("﴿\(verse.text)﴾").font(WidgetFont.quran(19)).foregroundStyle(t.ink)
                    .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.5)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
                    .environment(\.layoutDirection, .rightToLeft)
                Spacer(minLength: 0)
            }
        }
        .homeContainer(t)
    }
}

struct DailyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiDaily", provider: PrayerProvider()) { entry in
            DailyView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("يومي مع مصحفي"))
        .description(WidgetText.t("التاريخ ومواقيت الصلاة وآية اليوم في مكان واحد"))
        .supportedFamilies([.systemLarge])
    }
}

// MARK: - Adhkar for the time of day (Home medium · Lock rectangular)

struct TimedAdhkarView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: PrayerEntry

    private var countText: String? {
        guard let item = AdhkarPeriod.at(entry).item(at: entry.date), item.count > 1 else { return nil }
        guard WidgetText.arabicScript else { return "×\(WidgetText.number(item.count))" }
        switch item.count {
        case 2: return "مرتان"
        case 3...10: return "\(WidgetText.number(item.count)) مرات"
        default: return "\(WidgetText.number(item.count)) مرة"
        }
    }

    var body: some View {
        let period = AdhkarPeriod.at(entry)
        let item = period.item(at: entry.date)
        Group {
            if family == .accessoryRectangular {
                Text(item?.text ?? period.title)
                    .font(WidgetFont.naskh(16, .semibold)).lineLimit(2).minimumScaleFactor(0.6)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                    .environment(\.layoutDirection, .rightToLeft)
                    .accessoryContainer()
            } else {
                let t = theme(scheme)
                VStack(alignment: .leading, spacing: 0) {
                    MHeader(title: period.title, theme: t)
                    Spacer(minLength: 2)
                    Text(item?.text ?? "").font(WidgetFont.naskh(19)).foregroundStyle(t.ink)
                        .lineSpacing(3).lineLimit(3).minimumScaleFactor(0.6)
                        .environment(\.layoutDirection, .rightToLeft)
                    Spacer(minLength: 2)
                    HStack {
                        Text(WidgetText.t("يتجدد حسب وقت الصلاة")).foregroundStyle(t.muted)
                        Spacer(minLength: 2)
                        if let countText { Text(countText).foregroundStyle(t.gold).widgetAccentable() }
                    }
                    .font(WidgetFont.ui(12, .bold)).lineLimit(1)
                }
                .homeContainer(t)
            }
        }
        .widgetChrome("adhkar-\(period.rawValue)")
    }
}

struct TimedAdhkarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiTimedAdhkar", provider: PrayerProvider(afterAdhan: true)) { entry in
            TimedAdhkarView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("ذكر الوقت"))
        .description(WidgetText.t("أذكار الصباح والمساء والنوم حسب وقت الصلاة"))
        .supportedFamilies([.systemMedium, .accessoryRectangular])
    }
}

// MARK: - Verse of the day (Home medium · Lock rectangular)

struct VerseView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: VerseEntry

    var body: some View {
        Group {
            if let verse = entry.verse {
                if family == .accessoryRectangular {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("﴿\(verse.text)﴾").font(WidgetFont.quran(15)).lineLimit(2).minimumScaleFactor(0.6)
                            .widgetAccentable()
                        Text("\(verse.surah) \(verse.ayahNumber)").font(WidgetFont.ui(11, .bold)).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .environment(\.layoutDirection, .rightToLeft)
                    .accessoryContainer()
                } else {
                    let t = theme(scheme)
                    VStack(spacing: 0) {
                        MHeader(title: WidgetText.t("آية اليوم"), theme: t)
                        Spacer(minLength: 0)
                        Text("﴿\(verse.text)﴾").font(WidgetFont.quran(20)).foregroundStyle(t.ink)
                            .multilineTextAlignment(.center).lineSpacing(2).minimumScaleFactor(0.5)
                            .environment(\.layoutDirection, .rightToLeft)
                        Spacer(minLength: 0)
                        Text("\(verse.surah) · \(verse.ayahNumber)").font(WidgetFont.ui(12.5, .heavy))
                            .foregroundStyle(t.goldFill).lineLimit(1).widgetAccentable()
                    }
                    .homeContainer(t)
                }
            } else {
                Text(WidgetText.t("آية اليوم")).accessoryContainer()
            }
        }
        .widgetChrome("daily-verse")
    }
}

struct DailyVerseWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiDailyVerse", provider: VerseProvider()) { entry in
            VerseView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("آية اليوم"))
        .description(WidgetText.t("آية جديدة كل يوم بخط المصحف"))
        .supportedFamilies([.systemMedium, .accessoryRectangular])
    }
}

// MARK: - Date (Home small · Lock rectangular and circular)

struct DateView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: DayEntry

    var body: some View {
        let date = entry.date
        Group {
            switch family {
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    VStack(spacing: -2) {
                        Text(DateText.hijriDay(date)).font(WidgetFont.number(32, .heavy)).widgetAccentable()
                        Text(DateText.hijriMonth(date)).font(WidgetFont.quran(14)).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    .padding(.horizontal, 4)
                }
                .accessoryContainer()
            case .accessoryRectangular:
                HStack(alignment: .center) {
                    Text(DateText.weekday(date)).font(WidgetFont.quran(25)).lineLimit(1).minimumScaleFactor(0.6)
                    Spacer(minLength: 4)
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(DateText.hijri(date)).font(WidgetFont.ui(19, .heavy))
                            .lineLimit(1).minimumScaleFactor(0.7).widgetAccentable()
                        Text(DateText.gregorian(date, year: false)).font(WidgetFont.ui(12, .bold))
                            .foregroundStyle(.secondary).lineLimit(1)
                    }
                }
                .accessoryContainer()
            default:
                let t = theme(scheme)
                VStack(spacing: 0) {
                    MHeader(title: WidgetText.t("اليوم"), theme: t)
                    Spacer(minLength: 0)
                    Text(DateText.weekday(date)).font(WidgetFont.quran(50)).foregroundStyle(t.ink)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    HStack(spacing: 5) {
                        Text(DateText.hijriDay(date)).foregroundStyle(t.ink)
                        Text(DateText.hijriMonth(date)).foregroundStyle(t.goldFill).widgetAccentable()
                    }
                    .font(WidgetFont.ui(22, .heavy)).lineLimit(1).minimumScaleFactor(0.7)
                    Text(DateText.gregorian(date)).font(WidgetFont.ui(12.5, .bold)).foregroundStyle(t.muted)
                        .lineLimit(1).minimumScaleFactor(0.8).padding(.top, 2)
                    Spacer(minLength: 0)
                }
                .homeContainer(t)
            }
        }
        .widgetChrome("home")
    }
}

struct DateWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiDate", provider: DayProvider()) { entry in
            DateView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("التاريخ"))
        .description(WidgetText.t("اليوم والتاريخ الهجري والميلادي"))
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

// MARK: - Continue reading (Home small · Lock rectangular)

struct LastPageView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: ReadingEntry

    var body: some View {
        let state = entry.state
        let started = state?.started == true
        let surah = WidgetText.t("سورة {0}", state?.surah ?? WidgetText.t("الفاتحة"))
        let page = state?.page ?? 1
        let detail = WidgetText.t("صفحة {0} · الجزء {1}", WidgetText.number(page), WidgetText.number(state?.juz ?? 1))
        Group {
            if family == .accessoryRectangular {
                VStack(alignment: .leading, spacing: 0) {
                    Text(started ? surah : WidgetText.t("ابدأ القراءة")).font(WidgetFont.quran(22))
                        .lineLimit(1).minimumScaleFactor(0.6).widgetAccentable()
                    Text(detail).font(WidgetFont.ui(13, .bold)).foregroundStyle(.secondary).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessoryContainer()
            } else {
                let t = theme(scheme)
                let progress = Double(page) / 604
                VStack(alignment: .leading, spacing: 0) {
                    MHeader(title: WidgetText.t("متابعة القراءة"), theme: t)
                    Spacer(minLength: 0)
                    Text(started ? surah : WidgetText.t("ابدأ القراءة")).font(WidgetFont.quran(34)).foregroundStyle(t.ink)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(detail).font(WidgetFont.ui(14, .heavy)).foregroundStyle(t.ink)
                        .lineLimit(1).minimumScaleFactor(0.7)
                    Spacer(minLength: 2)
                    HStack {
                        Text(WidgetText.t("الختمة"))
                        Spacer(minLength: 2)
                        Text("\(WidgetText.number(Int((progress * 100).rounded())))%")
                    }
                    .font(WidgetFont.ui(12, .bold)).foregroundStyle(t.muted).lineLimit(1)
                    MBar(value: progress, theme: t).padding(.top, 4)
                }
                .homeContainer(t)
            }
        }
        .widgetChrome("reader")
    }
}

struct LastPageWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetStore.readingKind, provider: ReadingProvider()) { entry in
            LastPageView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("متابعة القراءة"))
        .description(WidgetText.t("ارجع إلى آخر صفحة قرأتها بلمسة"))
        .supportedFamilies([.systemSmall, .accessoryRectangular])
    }
}

// MARK: - Ramadan and occasions (Home small · Lock rectangular and circular)

struct OccasionView: View {
    @Environment(\.widgetFamily) private var systemFamily
    @Environment(\.previewFamily) private var previewFamily
    private var family: WidgetFamily { previewFamily ?? systemFamily }
    @Environment(\.colorScheme) private var scheme
    let entry: DayEntry

    private struct Model {
        let title: String
        let number: String?
        let caption: String
        let note: String
        let short: String
    }

    private var model: Model {
        let date = entry.date
        if let ramadan = Occasions.ramadan(date) {
            return Model(title: WidgetText.t("رمضان"), number: WidgetText.number(ramadan.day),
                         caption: WidgetText.t("من رمضان"),
                         note: "\(WidgetText.t("باقي")) \(WidgetText.number(ramadan.left))",
                         short: WidgetText.t("رمضان"))
        }
        guard let next = Occasions.next(after: date) else {
            return Model(title: WidgetText.t("المناسبات"), number: nil, caption: "", note: "", short: "")
        }
        let isRamadan = next.name == WidgetText.t("رمضان")
        if next.days == 0 {
            return Model(title: next.name, number: nil, caption: WidgetText.t("اليوم"), note: next.name, short: next.name)
        }
        return Model(title: isRamadan ? WidgetText.t("رمضان") : WidgetText.t("المناسبات"),
                     number: WidgetText.number(next.days),
                     caption: "\(WidgetText.t("يومًا على")) \(next.name)",
                     note: isRamadan ? WidgetText.t("اللهم بلّغنا رمضان") : DateText.gregorian(next.date, year: false),
                     short: next.name)
    }

    var body: some View {
        let m = model
        Group {
            switch family {
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    VStack(spacing: -2) {
                        Text(m.number ?? "✦").font(WidgetFont.number(28, .heavy)).lineLimit(1)
                            .minimumScaleFactor(0.6).widgetAccentable()
                        Text(m.short).font(WidgetFont.quran(13)).lineLimit(1).minimumScaleFactor(0.5)
                    }
                    .padding(.horizontal, 5)
                }
                .accessoryContainer()
            case .accessoryRectangular:
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(m.short).font(WidgetFont.quran(22)).lineLimit(1).minimumScaleFactor(0.6)
                        Text(m.number == nil ? m.caption : m.caption.replacingOccurrences(of: " \(m.short)", with: ""))
                            .font(WidgetFont.ui(12, .bold)).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer(minLength: 4)
                    if let number = m.number {
                        Text(number).font(WidgetFont.number(42, .heavy)).lineLimit(1).minimumScaleFactor(0.6)
                            .widgetAccentable()
                    }
                }
                .accessoryContainer()
            default:
                let t = theme(scheme)
                VStack(spacing: 0) {
                    MHeader(title: m.title, theme: t)
                    Spacer(minLength: 0)
                    if let number = m.number {
                        Text(number).font(WidgetFont.number(58, .heavy)).foregroundStyle(t.goldFill)
                            .lineLimit(1).minimumScaleFactor(0.6).widgetAccentable()
                    }
                    Text(m.caption).font(WidgetFont.ui(m.number == nil ? 22 : 15, .heavy)).foregroundStyle(t.ink)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(m.note).font(m.number == nil ? WidgetFont.quran(24) : WidgetFont.ui(12, .bold))
                        .foregroundStyle(m.number == nil ? AnyShapeStyle(t.goldFill) : AnyShapeStyle(t.muted))
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Spacer(minLength: 0)
                }
                .multilineTextAlignment(.center)
                .homeContainer(t)
            }
        }
        .widgetChrome("home")
    }
}

struct OccasionWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiOccasions", provider: DayProvider()) { entry in
            OccasionView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("رمضان والمناسبات"))
        .description(WidgetText.t("العدّ التنازلي لرمضان والأعياد والمناسبات"))
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

// MARK: - Moon (Lock circular)

struct MoonView: View {
    let entry: DayEntry
    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            MoonDisc(date: entry.date, lit: .white, dark: Color.white.opacity(0.22), glow: false)
                .padding(12)
                .widgetAccentable()
        }
        .accessoryContainer()
        .widgetChrome("home")
    }
}

struct MoonWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MushafiMoon", provider: DayProvider()) { entry in
            MoonView(entry: entry)
        }
        .configurationDisplayName(WidgetText.t("القمر"))
        .description(WidgetText.t("طور القمر الليلة"))
        .supportedFamilies([.accessoryCircular])
    }
}
