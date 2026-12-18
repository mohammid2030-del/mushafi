import SwiftUI
import WidgetKit

// MARK: - Day timeline (refreshes after midnight)

struct DayEntry: TimelineEntry { let date: Date }

struct DayProvider: TimelineProvider {
    func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) { completion(DayEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
        let now = Date()
        let midnight = WidgetText.nextMidnight(after: now)
        let second = WidgetText.nextMidnight(after: midnight)
        completion(Timeline(entries: [DayEntry(date: now), DayEntry(date: midnight), DayEntry(date: second)],
                            policy: .after(second.addingTimeInterval(60))))
    }
}

enum Hijri {
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .islamicUmmAlQura)
        calendar.timeZone = .current
        return calendar
    }
    static func day(_ date: Date) -> Int { calendar.component(.day, from: date) }
    static func month(_ date: Date) -> Int { calendar.component(.month, from: date) }
}

// MARK: - Moon phase

enum MoonPhase {
    static let synodic = 29.530588853

    /// 0 = new moon, 0.5 = full moon.
    static func fraction(_ date: Date) -> Double {
        let julian = date.timeIntervalSince1970 / 86_400 + 2_440_587.5
        let age = (julian - 2_451_550.1).truncatingRemainder(dividingBy: synodic)
        return (age < 0 ? age + synodic : age) / synodic
    }

    static func illumination(_ date: Date) -> Int {
        Int(((1 - cos(2 * Double.pi * fraction(date))) / 2 * 100).rounded())
    }

    /// Next moment the phase reaches `target` (0 = new, 0.5 = full).
    static func next(_ target: Double, after date: Date) -> Date {
        var delta = target - fraction(date)
        if delta <= 0.01 { delta += 1 }
        return date.addingTimeInterval(delta * synodic * 86_400)
    }

    static func name(_ date: Date) -> String {
        let f = fraction(date)
        switch f {
        case ..<0.03, 0.97...: return WidgetText.t("محاق")
        case ..<0.22: return WidgetText.t("هلال")
        case ..<0.28: return WidgetText.t("التربيع الأول")
        case ..<0.47: return WidgetText.t("أحدب متزايد")
        case ..<0.53: return WidgetText.t("بدر")
        case ..<0.72: return WidgetText.t("أحدب متناقص")
        case ..<0.78: return WidgetText.t("التربيع الأخير")
        default: return WidgetText.t("هلال متناقص")
        }
    }
}

/// The lit part of the moon for a phase fraction (northern-hemisphere view).
struct MoonLitShape: Shape {
    let fraction: Double

    func path(in rect: CGRect) -> Path {
        let r = min(rect.width, rect.height) / 2
        let c = CGPoint(x: rect.midX, y: rect.midY)
        let waxing = fraction <= 0.5
        let e = cos(2 * Double.pi * fraction)         // terminator x-scale
        let side: Double = waxing ? 1 : -1            // lit limb: right while waxing
        let steps = 48
        var points: [CGPoint] = []
        // Lit limb from top to bottom.
        for i in 0...steps {
            let phi = -Double.pi / 2 + Double.pi * Double(i) / Double(steps)
            points.append(CGPoint(x: c.x + CGFloat(side * cos(phi)) * r, y: c.y + CGFloat(sin(phi)) * r))
        }
        // Terminator from bottom back to top.
        for i in 0...steps {
            let phi = Double.pi / 2 - Double.pi * Double(i) / Double(steps)
            points.append(CGPoint(x: c.x + CGFloat(side * e * cos(phi)) * r, y: c.y + CGFloat(sin(phi)) * r))
        }
        var path = Path()
        path.addLines(points)
        path.closeSubpath()
        return path
    }
}

struct MoonDisc: View {
    let date: Date
    var lit: Color = Color(hex: 0xF4E7C3)
    var dark: Color = Color.white.opacity(0.12)
    var glow = true

    var body: some View {
        ZStack {
            Circle().fill(dark)
            MoonLitShape(fraction: MoonPhase.fraction(date)).fill(lit)
            Circle().stroke(lit.opacity(0.35), lineWidth: 0.6)
        }
        .aspectRatio(1, contentMode: .fit)
        .shadow(color: glow ? lit.opacity(0.35) : .clear, radius: 8)
    }
}

// MARK: - Ramadan and Islamic occasions

struct Occasion {
    let name: String
    let date: Date
    let days: Int
}

enum Occasions {
    private static let list: [(month: Int, day: Int, name: String)] = [
        (9, 1, "رمضان"), (10, 1, "عيد الفطر"), (12, 1, "عشر ذي الحجة"), (12, 9, "يوم عرفة"),
        (12, 10, "عيد الأضحى"), (1, 1, "رأس السنة الهجرية"), (1, 10, "يوم عاشوراء"),
    ]

    static func next(after date: Date) -> Occasion? { upcoming(after: date).first }

    static func upcoming(after date: Date) -> [Occasion] {
        let hijri = Hijri.calendar
        let gregorian = Calendar.current
        let today = gregorian.startOfDay(for: date)
        let year = hijri.component(.year, from: date)
        var result: [Occasion] = []
        for item in list {
            for y in [year, year + 1] {
                guard let start = hijri.date(from: DateComponents(year: y, month: item.month, day: item.day)) else { continue }
                let day = gregorian.startOfDay(for: start)
                guard day >= today else { continue }
                let days = gregorian.dateComponents([.day], from: today, to: day).day ?? 0
                result.append(Occasion(name: WidgetText.t(item.name), date: day, days: days))
                break
            }
        }
        return result.sorted { $0.days < $1.days }
    }

    /// Day of Ramadan and days left, or nil outside Ramadan.
    static func ramadan(_ date: Date) -> (day: Int, left: Int)? {
        let hijri = Hijri.calendar
        guard hijri.component(.month, from: date) == 9 else { return nil }
        let day = hijri.component(.day, from: date)
        let length = hijri.range(of: .day, in: .month, for: date)?.count ?? 30
        return (day, max(0, length - day))
    }
}
