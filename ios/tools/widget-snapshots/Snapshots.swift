// Renders every widget view to PNG on the iOS simulator, at the real point sizes of the
// iPhone widget slots, with the same fonts and the same clipping, so layouts can be checked
// without a device. Run by .github/workflows/widget-snapshots.yml (temporary).
import SwiftUI
import WidgetKit
import CoreText

struct Slot { let name: String; let size: CGSize }

@main
struct WidgetSnapshots {
    @MainActor static func main() {
        let args = CommandLine.arguments
        let out = URL(fileURLWithPath: args[1])
        let fonts = URL(fileURLWithPath: args[2])
        for file in ["quran.ttf", "reading-naskh.ttf", "ui-arabic.ttf"] {
            CTFontManagerRegisterFontsForURL(fonts.appendingPathComponent(file) as CFURL, .process, nil)
        }
        AppGroup.defaults.set("ar", forKey: "mushafi.uiLanguage")
        try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

        let prayer = PrayerProvider.sample()
        let day = DayEntry(date: Date())
        let verse = VerseEntry(date: Date(), verse: Verses.daily(at: Date()))
        let reading = ReadingEntry(date: Date(), state: ReadingState(page: 293, surah: "الكهف", juz: 15, started: true))

        // iPhone Pro Max (430 pt wide) and iPhone Pro (393 pt wide).
        let devices: [(String, CGFloat, CGFloat, CGFloat, CGFloat, CGFloat, CGFloat)] = [
            // name, small, medium width, large height, rect width, rect height, circle
            ("max", 170, 364, 382, 172, 76, 76),
            ("pro", 158, 338, 354, 160, 72, 72),
        ]
        for (device, small, mediumW, largeH, rectW, rectH, circle) in devices {
            let home: [(String, WidgetFamily, CGSize, AnyView)] = [
                ("s-next", .systemSmall, CGSize(width: small, height: small), AnyView(NextPrayerView(entry: prayer))),
                ("s-date", .systemSmall, CGSize(width: small, height: small), AnyView(DateView(entry: day))),
                ("s-occasion", .systemSmall, CGSize(width: small, height: small), AnyView(OccasionView(entry: day))),
                ("s-reading", .systemSmall, CGSize(width: small, height: small), AnyView(LastPageView(entry: reading))),
                ("m-times", .systemMedium, CGSize(width: mediumW, height: small), AnyView(PrayerTimesView(entry: prayer))),
                ("m-verse", .systemMedium, CGSize(width: mediumW, height: small), AnyView(VerseView(entry: verse))),
                ("m-adhkar", .systemMedium, CGSize(width: mediumW, height: small), AnyView(TimedAdhkarView(entry: prayer))),
                ("l-daily", .systemLarge, CGSize(width: mediumW, height: largeH), AnyView(DailyView(entry: prayer))),
            ]
            for dark in [true, false] {
                for (name, family, size, view) in home {
                    render(view, family: family, size: size, home: true, dark: dark,
                           to: out.appendingPathComponent("\(device)-home-\(dark ? "dark" : "light")-\(name).png"))
                }
            }
            let lock: [(String, WidgetFamily, AnyView)] = [
                ("r-next", .accessoryRectangular, AnyView(NextPrayerView(entry: prayer))),
                ("r-three", .accessoryRectangular, AnyView(ThreePrayersView(entry: prayer))),
                ("r-times", .accessoryRectangular, AnyView(PrayerTimesView(entry: prayer))),
                ("r-adhkar", .accessoryRectangular, AnyView(TimedAdhkarView(entry: prayer))),
                ("r-verse", .accessoryRectangular, AnyView(VerseView(entry: verse))),
                ("r-date", .accessoryRectangular, AnyView(DateView(entry: day))),
                ("r-reading", .accessoryRectangular, AnyView(LastPageView(entry: reading))),
                ("r-occasion", .accessoryRectangular, AnyView(OccasionView(entry: day))),
                ("c-next", .accessoryCircular, AnyView(NextPrayerView(entry: prayer))),
                ("c-date", .accessoryCircular, AnyView(DateView(entry: day))),
                ("c-occasion", .accessoryCircular, AnyView(OccasionView(entry: day))),
                ("c-moon", .accessoryCircular, AnyView(MoonView(entry: day))),
            ]
            for (name, family, view) in lock {
                let size = family == .accessoryCircular ? CGSize(width: circle, height: circle) : CGSize(width: rectW, height: rectH)
                render(view, family: family, size: size, home: false, dark: true,
                       to: out.appendingPathComponent("\(device)-lock-\(name).png"))
            }
        }
        print("done")
    }

    @MainActor static func render(_ view: AnyView, family: WidgetFamily, size: CGSize, home: Bool, dark: Bool, to url: URL) {
        let theme = MTheme(dark: dark)
        let content = view
            .environment(\.previewFamily, family)
            .environment(\.colorScheme, dark ? .dark : .light)
        let slot: AnyView
        if home {
            // iOS 17+ applies 16 pt content margins on iPhone and draws containerBackground behind.
            slot = AnyView(content
                .padding(16)
                .frame(width: size.width, height: size.height)
                .background(MThemeBackground(theme: theme))
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous)))
        } else {
            let circle = family == .accessoryCircular
            slot = AnyView(content
                .foregroundStyle(.white)
                .frame(width: size.width, height: size.height)
                .background(circle ? Color.white.opacity(0.14) : Color.clear)
                .clipShape(RoundedRectangle(cornerRadius: circle ? size.width / 2 : 10, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: circle ? size.width / 2 : 10, style: .continuous)
                    .stroke(Color.red.opacity(0.55), lineWidth: 0.5)))
        }
        let board = slot.padding(12)
            .background(home ? Color(red: 0.55, green: 0.42, blue: 0.33) : Color(red: 0.12, green: 0.15, blue: 0.22))
        let renderer = ImageRenderer(content: board)
        renderer.scale = 3
        if let data = renderer.uiImage?.pngData() { try? data.write(to: url) } else { print("render failed: \(url.lastPathComponent)") }
    }
}
