import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// Dynamic Island + Lock Screen views for MushafiActivityAttributes (see Shared/LiveActivityModel.swift).

private enum LA {
    static let gold = Color(red: 0.914, green: 0.773, blue: 0.486)
    static let goldDeep = Color(red: 0.788, green: 0.592, blue: 0.247)
    static let green = Color(red: 0.498, green: 0.82, blue: 0.604)
    static let muted = Color.white.opacity(0.62)
    static let chip = Color.white.opacity(0.14)
    static func t(_ s: String, _ args: CustomStringConvertible...) -> String { UiLanguage.text(in: UiLanguage.current, s, args) }
    static func clock(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: UiLanguage.current + "@numbers=latn")
        f.dateFormat = "h:mm"
        return f.string(from: date)
    }
}

@available(iOS 16.2, *)
struct MushafiLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MushafiActivityAttributes.self) { context in
            LockScreenActivityView(kind: context.attributes.kind, state: context.state, stale: context.isStale)
                .activityBackgroundTint(Color(red: 0.07, green: 0.055, blue: 0.04).opacity(0.86))
                .activitySystemActionForegroundColor(LA.gold)
                .environment(\.layoutDirection, UiLanguage.isRTL ? .rightToLeft : .leftToRight)
        } dynamicIsland: { context in
            let kind = context.attributes.kind, s = context.state, stale = context.isStale
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    ExpandedLeading(kind: kind, state: s, stale: stale)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    ExpandedTrailing(kind: kind, state: s, stale: stale)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    ExpandedBottom(kind: kind, state: s, stale: stale)
                }
            } compactLeading: {
                CompactLeading(kind: kind, state: s, stale: stale)
            } compactTrailing: {
                CompactTrailing(kind: kind, state: s, stale: stale)
            } minimal: {
                MinimalView(kind: kind, state: s, stale: stale)
            }
            .keylineTint(LA.gold)
            .widgetURL(kind == "tasbeeh" ? LiveActivityLinks.sebha : LiveActivityLinks.prayer)
        }
    }
}

// MARK: - Small pieces

@available(iOS 16.2, *)
private struct KindIcon: View {
    let kind: String
    var color: Color = LA.gold
    var size: CGFloat = 15
    var body: some View {
        Image(systemName: kind == "iftar" ? "moon.fill" : kind == "tasbeeh" ? "circle.hexagongrid.fill" : "moon.stars.fill")
            .font(.system(size: size, weight: .semibold))
            .foregroundStyle(color)
    }
}

private struct Ring: View {
    let progress: Double
    var size: CGFloat = 18
    var line: CGFloat = 3
    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.18), lineWidth: line)
            Circle().trim(from: 0, to: max(0.001, min(1, progress)))
                .stroke(LA.gold, style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: size, height: size)
    }
}

/// A countdown that the system keeps ticking by itself (no app updates needed).
private struct LACountdown: View {
    let end: Date
    var size: CGFloat = 15
    var color: Color = LA.gold
    var body: some View {
        let now = Date()
        let upper = max(end, now)
        Text(timerInterval: now...upper, countsDown: true, showsHours: upper.timeIntervalSince(now) >= 3600)
            .font(WidgetFont.number(size, .heavy))
            .monospacedDigit()
            .foregroundStyle(color)
            .multilineTextAlignment(.trailing)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            // Western digits, like the prayer times next to it.
            .environment(\.locale, Locale(identifier: UiLanguage.current + "@numbers=latn"))
    }
}

private struct Pill<Label: View>: View {
    var gold = false
    @ViewBuilder let label: () -> Label
    var body: some View {
        HStack(spacing: 5) { label() }
            .font(WidgetFont.ui(13, .semibold))
            .foregroundStyle(gold ? Color(red: 0.1, green: 0.07, blue: 0.03) : .white)
            .frame(maxWidth: .infinity, minHeight: 34)
            .background(
                Capsule().fill(gold
                    ? AnyShapeStyle(LinearGradient(colors: [Color(red: 0.953, green: 0.831, blue: 0.557), LA.goldDeep], startPoint: .top, endPoint: .bottom))
                    : AnyShapeStyle(LA.chip))
            )
    }
}

@available(iOS 16.1, *)
private extension MushafiActivityAttributes.ContentState {
    var progress: Double { goal > 0 ? Double(count) / Double(goal) : (count == 0 ? 0 : 1) }
    var countText: String { goal > 0 ? "\(count)/\(goal)" : "\(count)" }
}

// MARK: - Compact / minimal

@available(iOS 16.2, *)
private struct CompactLeading: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        switch kind {
        case "tasbeeh":
            Ring(progress: state.progress, size: 18, line: 3).padding(.leading, 2)
        default:
            HStack(spacing: 5) {
                KindIcon(kind: kind, color: stale && kind == "prayer" ? LA.green : LA.gold, size: 13)
                Text(kind == "iftar" ? LA.t(stale ? "تقبّل الله" : "إفطار") : LA.t(state.name))
                    .font(WidgetFont.ui(13, .bold)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.6)
            }
        }
    }
}

@available(iOS 16.2, *)
private struct CompactTrailing: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        switch kind {
        case "tasbeeh":
            Text(state.countText).font(WidgetFont.number(14)).monospacedDigit().foregroundStyle(LA.gold)
        case "iftar":
            if stale { KindIcon(kind: "iftar", size: 13) } else { LACountdown(end: state.target, size: 14).frame(maxWidth: 62) }
        default:
            LACountdown(end: stale ? state.iqama : state.target, size: 14, color: stale ? LA.green : LA.gold).frame(maxWidth: 56)
        }
    }
}

@available(iOS 16.2, *)
private struct MinimalView: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        if kind == "tasbeeh" { Ring(progress: state.progress, size: 20, line: 3) }
        else { KindIcon(kind: kind, color: stale && kind == "prayer" ? LA.green : LA.gold, size: 13) }
    }
}

// MARK: - Expanded

@available(iOS 16.2, *)
private struct ExpandedLeading: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        switch kind {
        case "tasbeeh":
            HStack(spacing: 5) {
                KindIcon(kind: "tasbeeh", size: 12)
                Text(state.label.isEmpty ? LA.t("المسبحة") : state.label)
                    .font(WidgetFont.ui(12, .semibold)).foregroundStyle(LA.muted).lineLimit(1)
            }
            .padding(.leading, 6).padding(.top, 4)
        default:
            let green = stale && kind == "prayer"
            HStack(spacing: 8) {
                RoundedRectangle(cornerRadius: 12).fill((green ? LA.green : LA.gold).opacity(0.16))
                    .frame(width: 40, height: 40)
                    .overlay(KindIcon(kind: kind, color: green ? LA.green : LA.gold, size: 19))
                VStack(alignment: .leading, spacing: 1) {
                    Text(caption).font(WidgetFont.ui(11, .semibold)).foregroundStyle(green ? LA.green : LA.muted).lineLimit(1)
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text(title).font(WidgetFont.ui(20, .heavy)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.7)
                        if !stale { Text(LA.clock(state.target)).font(WidgetFont.number(13)).foregroundStyle(LA.muted) }
                    }
                }
            }
            .padding(.leading, 4)
        }
    }
    private var caption: String {
        if kind == "iftar" { return state.ramadanDay > 0 ? LA.t("رمضان · اليوم {0}", UiLanguage.number(state.ramadanDay)) : LA.t("رمضان") }
        return stale ? LA.t("حان وقت صلاة {0}", LA.t(state.name)) : LA.t("الصلاة القادمة")
    }
    private var title: String {
        if kind == "iftar" { return stale ? LA.t("حان وقت الإفطار") : LA.t("الإفطار") }
        return stale ? LA.t("الإقامة بعد") : LA.t(state.name)
    }
}

@available(iOS 16.2, *)
private struct ExpandedTrailing: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        switch kind {
        case "tasbeeh":
            if #available(iOS 17.0, *) {
                Button(intent: TasbeehResetIntent()) {
                    Image(systemName: "arrow.counterclockwise").font(.system(size: 13, weight: .bold)).foregroundStyle(.white)
                        .frame(width: 30, height: 30).background(Circle().fill(LA.chip))
                }
                .buttonStyle(.plain).padding(.trailing, 6)
            }
        case "iftar" where stale:
            EmptyView()
        default:
            VStack(alignment: .trailing, spacing: 0) {
                Text(LA.t(kind == "iftar" ? "باقي" : "بعد")).font(WidgetFont.ui(11, .semibold)).foregroundStyle(LA.muted)
                LACountdown(end: stale ? state.iqama : state.target, size: 26, color: stale ? LA.green : LA.gold)
            }
            .padding(.trailing, 6)
        }
    }
}

@available(iOS 16.2, *)
private struct ExpandedBottom: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        switch kind {
        case "tasbeeh": TasbeehBody(state: state, compact: true)
        case "iftar": IftarBottom(state: state, stale: stale)
        default: PrayerBottom(state: state, stale: stale)
        }
    }
}

@available(iOS 16.2, *)
private struct PrayerBottom: View {
    let state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        VStack(spacing: 10) {
            if stale {
                if #available(iOS 17.0, *) {
                    Button(intent: PrayerDoneIntent()) { Pill(gold: true) { Image(systemName: "checkmark"); Text(LA.t("صلّيت")) } }.buttonStyle(.plain)
                } else {
                    Link(destination: LiveActivityLinks.prayer) { Pill(gold: true) { Text(LA.t("مواقيت الصلاة")) } }
                }
            } else {
                ProgressView(timerInterval: state.start...max(state.target, state.start), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                    .tint(LA.gold)
                HStack(spacing: 8) {
                    if #available(iOS 17.0, *) {
                        Button(intent: PrayerMuteIntent()) {
                            Pill { Image(systemName: state.muted ? "bell.slash.fill" : "bell.slash"); Text(LA.t(state.muted ? "الأذان مكتوم" : "كتم الأذان")) }
                        }.buttonStyle(.plain)
                    }
                    Link(destination: LiveActivityLinks.reader) { Pill { Image(systemName: "book"); Text(LA.t("افتح المصحف")) } }
                }
            }
        }
        .padding(.horizontal, 6).padding(.top, 4)
    }
}

@available(iOS 16.2, *)
private struct IftarBottom: View {
    let state: MushafiActivityAttributes.ContentState, stale: Bool
    var body: some View {
        if stale {
            VStack(spacing: 2) {
                Text("ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ\nوَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ")
                    .font(WidgetFont.naskh(18, .semibold)).foregroundStyle(.white)
                    .multilineTextAlignment(.center).lineSpacing(2)
                Text(LA.t("دعاء الإفطار · رواه أبو داود")).font(WidgetFont.ui(10)).foregroundStyle(LA.muted)
            }
            .frame(maxWidth: .infinity).padding(.top, 2)
        } else {
            VStack(spacing: 10) {
                ProgressView(timerInterval: state.start...max(state.target, state.start), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                    .tint(LA.gold)
                HStack(spacing: 8) {
                    Link(destination: LiveActivityLinks.reader) { Pill { Image(systemName: "book"); Text(LA.t("وِردي")) } }
                    Link(destination: LiveActivityLinks.evening) { Pill { Text(LA.t("أذكار المساء")) } }
                }
            }
            .padding(.horizontal, 6).padding(.top, 4)
        }
    }
}

/// Tasbeeh: the phrase, the count and the +1 button (or the "completed" state).
@available(iOS 16.2, *)
private struct TasbeehBody: View {
    let state: MushafiActivityAttributes.ContentState
    let compact: Bool
    var body: some View {
        if state.completed {
            VStack(spacing: 10) {
                HStack(spacing: 10) {
                    Circle().fill(LinearGradient(colors: [Color(red: 0.61, green: 0.89, blue: 0.70), Color(red: 0.25, green: 0.68, blue: 0.42)], startPoint: .top, endPoint: .bottom))
                        .frame(width: 44, height: 44)
                        .overlay(Image(systemName: "checkmark").font(.system(size: 20, weight: .heavy)).foregroundStyle(Color(red: 0.02, green: 0.13, blue: 0.06)))
                    VStack(alignment: .leading, spacing: 0) {
                        Text(LA.t("اكتمل · {0} مرة", UiLanguage.number(state.goal))).font(WidgetFont.ui(12, .bold)).foregroundStyle(LA.green)
                        Text(state.phrase).font(WidgetFont.naskh(18, .semibold)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    Spacer(minLength: 0)
                }
                HStack {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(LA.t(state.nextPhrase.isEmpty ? "دورة جديدة" : "الذكر التالي")).font(WidgetFont.ui(10)).foregroundStyle(LA.muted)
                        Text(state.nextPhrase.isEmpty ? state.phrase : state.nextPhrase).font(WidgetFont.naskh(16, .semibold)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    Spacer(minLength: 6)
                    if #available(iOS 17.0, *) {
                        Button(intent: TasbeehNextIntent()) { Pill(gold: true) { Text(LA.t("ابدأ")); Image(systemName: "chevron.left") }.frame(width: 84) }.buttonStyle(.plain)
                    } else {
                        Link(destination: LiveActivityLinks.sebha) { Pill(gold: true) { Text(LA.t("ابدأ")) }.frame(width: 84) }
                    }
                }
                .padding(.horizontal, 12).padding(.vertical, 8)
                .background(RoundedRectangle(cornerRadius: 16).fill(Color.white.opacity(0.08)))
            }
            .padding(.horizontal, 6)
        } else {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(state.phrase).font(WidgetFont.naskh(21, .semibold)).foregroundStyle(.white)
                        .lineLimit(2).minimumScaleFactor(0.55)
                    HStack(alignment: .firstTextBaseline, spacing: 3) {
                        Text("\(state.count)").font(WidgetFont.number(21, .bold)).foregroundStyle(LA.gold)
                        if state.goal > 0 { Text("/ \(state.goal)").font(WidgetFont.number(13)).foregroundStyle(LA.muted) }
                    }
                }
                Spacer(minLength: 0)
                plus
            }
            .padding(.horizontal, 6)
        }
    }

    @ViewBuilder private var plus: some View {
        let face = ZStack {
            Ring(progress: state.progress, size: 74, line: 5)
            Circle().fill(LinearGradient(colors: [Color(red: 0.953, green: 0.831, blue: 0.557), LA.goldDeep], startPoint: .top, endPoint: .bottom))
                .frame(width: 58, height: 58)
            Text("+1").font(WidgetFont.number(22, .heavy)).foregroundStyle(Color(red: 0.1, green: 0.07, blue: 0.03))
                .environment(\.layoutDirection, .leftToRight)
        }
        if #available(iOS 17.0, *) {
            Button(intent: TasbeehCountIntent()) { face }.buttonStyle(.plain)
        } else {
            Link(destination: LiveActivityLinks.sebha) { face }
        }
    }
}

// MARK: - Lock Screen

@available(iOS 16.2, *)
struct LockScreenActivityView: View {
    let kind: String, state: MushafiActivityAttributes.ContentState, stale: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 6) {
                Image(systemName: "moon.stars.fill").font(.system(size: 12)).foregroundStyle(LA.gold)
                Text(LA.t("مصحفي")).font(WidgetFont.ui(12, .bold)).foregroundStyle(LA.gold)
                Spacer()
                Text(header).font(WidgetFont.ui(11)).foregroundStyle(LA.muted).lineLimit(1)
            }
            switch kind {
            case "tasbeeh": TasbeehBody(state: state, compact: false)
                if !state.completed {
                    if #available(iOS 17.0, *) {
                        HStack(spacing: 8) {
                            Button(intent: TasbeehResetIntent()) { Pill { Image(systemName: "arrow.counterclockwise"); Text(LA.t("تصفير")) } }.buttonStyle(.plain)
                            Button(intent: TasbeehNextIntent()) { Pill { Text(LA.t("الذكر التالي")); Image(systemName: "chevron.left") } }.buttonStyle(.plain)
                        }
                    }
                }
            case "iftar": iftar
            default: prayer
            }
        }
        .padding(.horizontal, 16).padding(.vertical, 12)
    }

    private var header: String {
        switch kind {
        case "tasbeeh": return state.label
        case "iftar": return state.ramadanDay > 0 ? LA.t("رمضان · اليوم {0}", UiLanguage.number(state.ramadanDay)) : LA.t("رمضان")
        default: return state.city
        }
    }

    @ViewBuilder private var prayer: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 0) {
                Text(stale ? LA.t("حان وقت صلاة {0}", LA.t(state.name)) : LA.t("الصلاة القادمة"))
                    .font(WidgetFont.ui(13, .bold)).foregroundStyle(stale ? LA.green : LA.muted)
                Text(stale ? LA.t("الإقامة بعد") : LA.t(state.name)).font(WidgetFont.ui(25, .heavy)).foregroundStyle(.white)
                    .lineLimit(1).minimumScaleFactor(0.7)
            }
            Spacer()
            LACountdown(end: stale ? state.iqama : state.target, size: 32, color: stale ? LA.green : LA.gold)
        }
        if !stale {
            ProgressView(timerInterval: state.start...max(state.target, state.start), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .tint(LA.gold)
        }
        if stale {
            if #available(iOS 17.0, *) {
                Button(intent: PrayerDoneIntent()) { Pill(gold: true) { Image(systemName: "checkmark"); Text(LA.t("صلّيت")) } }.buttonStyle(.plain)
            }
        } else if !state.slots.isEmpty {
            HStack(spacing: 0) {
                ForEach(Array(state.slots.enumerated()), id: \.offset) { _, slot in
                    let on = slot.name == state.name
                    let passed = slot.time < state.target && !on
                    VStack(spacing: 2) {
                        Text(LA.t(slot.name)).font(WidgetFont.ui(12, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                        Text(LA.clock(slot.time)).font(WidgetFont.number(14, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .foregroundStyle(on ? LA.gold : .white)
                    .opacity(passed ? 0.5 : 1)
                    .frame(maxWidth: .infinity).padding(.vertical, 3)
                    .background(RoundedRectangle(cornerRadius: 10).fill(on ? LA.gold.opacity(0.2) : .clear))
                }
            }
        }
    }

    @ViewBuilder private var iftar: some View {
        if stale {
            VStack(spacing: 2) {
                Text(LA.t("حان وقت الإفطار · تقبّل الله صيامك")).font(WidgetFont.ui(13, .bold)).foregroundStyle(LA.gold)
                Text("ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ")
                    .font(WidgetFont.naskh(17, .semibold)).foregroundStyle(.white).multilineTextAlignment(.center)
                Text(LA.t("دعاء الإفطار · رواه أبو داود")).font(WidgetFont.ui(10)).foregroundStyle(LA.muted)
            }
            .frame(maxWidth: .infinity)
        } else {
            HStack {
                VStack(alignment: .leading, spacing: 0) {
                    Text(LA.t("باقي على الإفطار")).font(WidgetFont.ui(12, .semibold)).foregroundStyle(LA.muted)
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text(LA.t("المغرب")).font(WidgetFont.ui(24, .heavy)).foregroundStyle(.white)
                        Text(LA.clock(state.target)).font(WidgetFont.number(15)).foregroundStyle(LA.muted)
                    }
                }
                Spacer()
                LACountdown(end: state.target, size: 34)
            }
            ProgressView(timerInterval: state.start...max(state.target, state.start), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .tint(LA.gold)
            HStack {
                Text(LA.t("السحور حتى {0}", LA.clock(state.suhoor))).font(WidgetFont.ui(11)).foregroundStyle(LA.muted)
                Spacer()
            }
        }
    }
}
