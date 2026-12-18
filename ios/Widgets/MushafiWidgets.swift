import SwiftUI
import WidgetKit

// Home Screen and Lock Screen widgets for مصحفي.
// Prayer times come from the same PrayerSettings / PrayerCalculator code the app uses,
// reading the settings the app stores in the shared App Group.
//
// Files:
//   MushafiWidgets.swift      – bundle, theme, fonts, shared helpers
//   WidgetViews.swift         – every Home Screen and Lock Screen widget
//   PrayerWidgets.swift       – prayer timeline provider
//   CalendarWidgets.swift     – Hijri date, moon phase, occasions
//   DevotionWidgets.swift     – daily verse, timed adhkar, last page data

@main
struct MushafiWidgetBundle: WidgetBundle {
    var body: some Widget {
        NextPrayerWidget()
        PrayerTimesWidget()
        ThreePrayersWidget()
        DailyWidget()
        TimedAdhkarWidget()
        DailyVerseWidget()
        MoreMushafiWidgets().body
    }
}

struct MoreMushafiWidgets: WidgetBundle {
    var body: some Widget {
        DateWidget()
        LastPageWidget()
        OccasionWidget()
        MoonWidget()
        if #available(iOSApplicationExtension 16.2, *) {
            MushafiLiveActivity()
        }
    }
}

// MARK: - Theme

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255,
                  opacity: opacity)
    }
}

/// Gold on dark brown, or deep gold on sand; follows the device's light / dark mode.
struct MTheme {
    let dark: Bool

    var ink: Color { dark ? Color(hex: 0xF5EEDF) : Color(hex: 0x2A241C) }
    var muted: Color { ink.opacity(dark ? 0.6 : 0.58) }
    var gold: Color { dark ? Color(hex: 0xE3C27A) : Color(hex: 0x8F7240) }
    var goldFill: LinearGradient {
        LinearGradient(colors: dark ? [Color(hex: 0xF6E2A8), Color(hex: 0xD2AB5E)] : [Color(hex: 0xB39159), Color(hex: 0x6F5530)],
                       startPoint: .top, endPoint: .bottom)
    }
    var highlight: Color { gold.opacity(0.16) }
    var highlightEdge: Color { gold.opacity(dark ? 0.45 : 0.4) }
    var track: Color { dark ? Color.white.opacity(0.12) : ink.opacity(0.1) }
    var line: Color { dark ? Color.white.opacity(0.1) : ink.opacity(0.1) }
}

struct MThemeBackground: View {
    let theme: MTheme
    var body: some View {
        if theme.dark {
            ZStack {
                LinearGradient(colors: [Color(hex: 0x1D1711), Color(hex: 0x120E0A)], startPoint: .top, endPoint: .bottom)
                RadialGradient(colors: [Color(hex: 0x3A2E1F), .clear], center: UnitPoint(x: 0.85, y: 0), startRadius: 0, endRadius: 260)
            }
        } else {
            ZStack {
                LinearGradient(colors: [Color(hex: 0xF7F3EC), Color(hex: 0xEBE4D7)], startPoint: .top, endPoint: .bottom)
                LinearGradient(colors: [Color(hex: 0xD6BE92, opacity: 0.6), .clear], startPoint: .topTrailing, endPoint: .center)
            }
        }
    }
}

extension View {
    /// Home Screen container (iOS 17 requires containerBackground).
    @ViewBuilder func homeContainer(_ theme: MTheme) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { MThemeBackground(theme: theme) }
        } else {
            padding(15)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(MThemeBackground(theme: theme))
        }
    }

    /// Lock Screen container: the system draws the material, we only satisfy iOS 17.
    @ViewBuilder func accessoryContainer() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { Color.clear }
        } else {
            self
        }
    }

    /// Direction, locale (Western digits, as in the rest of the app) and deep link shared by every widget.
    func widgetChrome(_ link: String) -> some View {
        self
            .environment(\.layoutDirection, WidgetText.layout)
            .environment(\.locale, WidgetText.locale)
            .widgetURL(URL(string: "mushafi-app://open/\(link)"))
    }
}

extension WidgetFamily {
    var isAccessory: Bool {
        switch self {
        case .accessoryCircular, .accessoryRectangular, .accessoryInline: return true
        default: return false
        }
    }
}

// MARK: - Fonts (bundled with the extension, registered through UIAppFonts)

enum WidgetFont {
    /// Amiri Quran – verses, duas and calligraphic headings.
    static func quran(_ size: CGFloat) -> Font { .custom("AmiriQuran-Regular", size: size) }
    /// Noto Naskh Arabic – remembrance text.
    static func naskh(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        Font.custom("NotoNaskhArabic-Regular", size: size).weight(weight)
    }
    /// Interface text: Noto Sans Arabic for Arabic/Urdu, the system font otherwise.
    static func ui(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        WidgetText.arabicScript
            ? Font.custom("NotoSansArabic-Regular", size: size).weight(weight)
            : .system(size: size, weight: weight, design: .rounded)
    }
    /// Numbers and clocks.
    static func number(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

// MARK: - Text helpers

enum WidgetText {
    static var language: String { UiLanguage.current }
    static var arabicScript: Bool { language == "ar" || language == "ur" }
    static var locale: Locale { Locale(identifier: language + "@numbers=latn") }
    static var layout: LayoutDirection { UiLanguage.isRTL ? .rightToLeft : .leftToRight }
    static func t(_ arabic: String, _ args: CustomStringConvertible...) -> String { UiLanguage.text(in: language, arabic, args) }

    static func time(_ date: Date, zone: TimeZone) -> String {
        let f = DateFormatter()
        f.locale = locale
        f.timeZone = zone
        f.timeStyle = .short
        f.dateStyle = .none
        return f.string(from: date)
    }

    /// Clock without the AM/PM marker, for tight layouts.
    static func shortTime(_ date: Date, zone: TimeZone) -> String {
        let f = DateFormatter()
        f.locale = locale
        f.timeZone = zone
        f.setLocalizedDateFormatFromTemplate("hmm")
        let text = f.string(from: date)
        return text
            .replacingOccurrences(of: f.amSymbol, with: "")
            .replacingOccurrences(of: f.pmSymbol, with: "")
            .trimmingCharacters(in: .whitespaces)
    }

    static func number(_ value: Int) -> String {
        let f = NumberFormatter()
        f.locale = locale
        return f.string(from: NSNumber(value: value)) ?? String(value)
    }

    static func formatted(_ date: Date, _ calendar: Calendar.Identifier, _ template: String) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: calendar)
        f.locale = locale
        f.setLocalizedDateFormatFromTemplate(template)
        return f.string(from: date)
    }

    /// Arabic weekday name regardless of interface language (used for calligraphy).
    static func arabicWeekday(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "ar")
        f.dateFormat = "EEEE"
        return f.string(from: date)
    }

    /// Day index shared with Android: (year × 366 + day of year) mod count.
    static func dailyIndex(_ count: Int, at date: Date = Date()) -> Int {
        guard count > 0 else { return 0 }
        let calendar = Calendar(identifier: .gregorian)
        let year = calendar.component(.year, from: date)
        let day = calendar.ordinality(of: .day, in: .year, for: date) ?? 1
        return (year * 366 + day) % count
    }

    /// Changes every `hours` hours (used for rotating duas and remembrance).
    static func slotIndex(_ count: Int, hours: Int, at date: Date = Date()) -> Int {
        guard count > 0 else { return 0 }
        let calendar = Calendar.current
        let hour = calendar.component(.hour, from: date)
        return (dailyIndex(10_000, at: date) * (24 / max(1, hours)) + hour / max(1, hours)) % count
    }

    static func nextMidnight(after date: Date = Date()) -> Date {
        let calendar = Calendar.current
        return calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: date))?.addingTimeInterval(1) ?? date.addingTimeInterval(3600)
    }

    /// Start of the next `hours`-hour slot.
    static func nextSlot(hours: Int, after date: Date = Date()) -> Date {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: date)
        let hour = calendar.component(.hour, from: date)
        let next = (hour / hours + 1) * hours
        return calendar.date(byAdding: .hour, value: next, to: start)?.addingTimeInterval(1) ?? date.addingTimeInterval(3600)
    }
}
