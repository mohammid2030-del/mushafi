import ActivityKit
import Foundation
import UIKit

/// Starts, updates and ends the Dynamic Island / Lock Screen activities (views: Widgets/LiveActivityWidgets.swift).
///
/// Without a push server an activity can only be *started* while the app is open, so the prayer and
/// iftar activities are (re)started each time the app becomes active, and moved on to the next prayer
/// whenever the app gets time: foreground, background refresh, or a tap on a button in the activity.
/// Between those moments the countdowns keep ticking by themselves (system timers).
final class LiveActivityCenter {
    static let shared = LiveActivityCenter()

    private let store = AppGroup.defaults
    private static let prayerKey = "live.prayer"
    private static let iftarKey = "live.iftar"
    private static let tasbeehKey = "live.tasbeeh"
    private static let prayedKey = "live.prayedAt"
    private var observing = false

    struct TasbeehStep: Codable { var phrase: String; var goal: Int }
    struct TasbeehSession: Codable {
        var title: String
        var wird: String
        var steps: [TasbeehStep]
        var step: Int
        var count: Int
        var added: Int
        var completed: Bool
    }

    /// iOS 16.2+ draws these activities (isStale, ActivityContent).
    static var available: Bool {
        if #available(iOS 16.2, *) { return true }
        return false
    }

    // MARK: Lifecycle

    func start() {
        guard Self.available, !observing else { return }
        observing = true
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.refresh()
        }
        refresh()
    }

    // MARK: Page bridge

    func statusJSON() -> String {
        var enabled = false
        var tasbeeh = false
        if #available(iOS 16.2, *) {
            enabled = ActivityAuthorizationInfo().areActivitiesEnabled
            tasbeeh = !Self.running("tasbeeh").isEmpty && session() != nil
        }
        let settings = PrayerSettings.load()
        let today = PrayerCalculator.day(settings, now: Date(), add: 0)
        let out: [String: Any] = [
            "supported": Self.available,
            "enabled": enabled,
            "prayer": store.bool(forKey: Self.prayerKey),
            "iftar": store.bool(forKey: Self.iftarKey),
            "tasbeeh": tasbeeh,
            "ramadan": PrayerCalculator.isRamadan(today),
        ]
        return PrayerSettings.serialize(out)
    }

    func setPrayer(_ on: Bool) -> String {
        store.set(on, forKey: Self.prayerKey)
        refresh()
        return statusJSON()
    }

    func setIftar(_ on: Bool) -> String {
        store.set(on, forKey: Self.iftarKey)
        refresh()
        return statusJSON()
    }

    // MARK: Prayer & iftar

    func refresh() {
        guard #available(iOS 16.2, *) else { return }
        Task { @MainActor in
            await self.sync(kind: "prayer", wanted: self.store.bool(forKey: Self.prayerKey) ? self.prayerState() : nil)
            await self.sync(kind: "iftar", wanted: self.store.bool(forKey: Self.iftarKey) ? self.iftarState() : nil)
            if self.session() == nil { await self.endAll("tasbeeh") }
        }
    }

    private struct Event { let key: String; let index: Int; let at: Date; let day: [String: Any] }

    private func events(_ settings: PrayerSettings) -> [Event] {
        guard let snap = try? PrayerCalculator.snapshot(settings, now: Date()),
              let days = snap["days"] as? [[String: Any]] else { return [] }
        var out: [Event] = []
        for day in days {
            for (i, key) in PrayerSettings.keys.enumerated() {
                guard let ms = (day[key] as? NSNumber)?.doubleValue ?? (day[key] as? Int64).map(Double.init) else { continue }
                out.append(Event(key: key, index: i, at: Date(timeIntervalSince1970: ms / 1000), day: day))
            }
        }
        return out.sorted { $0.at < $1.at }
    }

    private func iqamaMinutes(_ settings: PrayerSettings, _ key: String) -> Int {
        (settings.row(key)["iqama"] as? Int) ?? (key == "maghrib" ? 10 : 20)
    }

    @available(iOS 16.2, *)
    private func prayerState() -> (MushafiActivityAttributes.ContentState, Date)? {
        let settings = PrayerSettings.load()
        guard (settings.json["confirmed"] as? Bool) ?? false else { return nil }
        let list = events(settings)
        let now = Date()
        let prayed = store.double(forKey: Self.prayedKey)
        // The prayer whose iqama has not passed yet (and was not marked as prayed), else the next adhan.
        guard let idx = list.firstIndex(where: { e in
            let iqama = e.at.addingTimeInterval(Double(iqamaMinutes(settings, e.key)) * 60 + 5 * 60)
            let done = abs(e.at.timeIntervalSince1970 - prayed) < 60
            return e.at > now || (iqama > now && !done)
        }) else { return nil }
        let e = list[idx]
        if e.at <= now, abs(e.at.timeIntervalSince1970 - prayed) < 60 { return nil }
        let start = idx > 0 ? list[idx - 1].at : e.at.addingTimeInterval(-6 * 3600)
        var s = MushafiActivityAttributes.ContentState()
        s.name = PrayerSettings.names[e.index]
        s.key = e.key
        s.start = start
        s.target = e.at
        s.iqama = e.at.addingTimeInterval(Double(iqamaMinutes(settings, e.key)) * 60)
        s.city = settings.string("city")
        s.muted = PrayerMute.muted(e.key, at: Int64(e.at.timeIntervalSince1970 * 1000))
        s.slots = list.filter { ($0.day["date"] as? String) == (e.day["date"] as? String) }
            .map { MushafiActivityAttributes.Slot(name: PrayerSettings.names[$0.index], time: $0.at) }
        return (s, e.at)
    }

    @available(iOS 16.2, *)
    private func iftarState() -> (MushafiActivityAttributes.ContentState, Date)? {
        let settings = PrayerSettings.load()
        guard (settings.json["confirmed"] as? Bool) ?? false else { return nil }
        let now = Date()
        let today = PrayerCalculator.day(settings, now: now, add: 0)
        guard PrayerCalculator.isRamadan(today),
              let day = try? PrayerCalculator.calculate(settings, today),
              let tomorrow = try? PrayerCalculator.calculate(settings, PrayerCalculator.day(settings, now: now, add: 1)),
              let fajr = Self.date(day["fajr"]), let maghrib = Self.date(day["maghrib"]),
              let nextFajr = Self.date(tomorrow["fajr"]) else { return nil }
        // From Fajr until an hour after Maghrib.
        guard now >= fajr.addingTimeInterval(-30 * 60), now <= maghrib.addingTimeInterval(3600) else { return nil }
        var s = MushafiActivityAttributes.ContentState()
        s.name = "المغرب"
        s.key = "maghrib"
        s.start = fajr
        s.target = maghrib
        s.iqama = maghrib
        s.suhoor = nextFajr
        s.city = settings.string("city")
        var hijri = Calendar(identifier: .islamicUmmAlQura)
        hijri.timeZone = settings.timezone
        s.ramadanDay = hijri.component(.day, from: now)
        return (s, maghrib)
    }

    private static func date(_ value: Any?) -> Date? {
        if let n = value as? NSNumber { return Date(timeIntervalSince1970: n.doubleValue / 1000) }
        if let n = value as? Int64 { return Date(timeIntervalSince1970: Double(n) / 1000) }
        return nil
    }

    // MARK: Prayer buttons

    @MainActor
    func muteNextAdhan() async {
        guard #available(iOS 16.2, *), let current = prayerState() else { return }
        let state = current.0
        PrayerMute.toggle(state.key, at: Int64(state.target.timeIntervalSince1970 * 1000))
        await sync(kind: "prayer", wanted: prayerState())
    }

    @MainActor
    func prayerDone() async {
        guard #available(iOS 16.2, *), let current = prayerState() else { return }
        store.set(current.0.target.timeIntervalSince1970, forKey: Self.prayedKey)
        await sync(kind: "prayer", wanted: prayerState())
    }

    // MARK: Tasbeeh

    func session() -> TasbeehSession? {
        guard let data = store.data(forKey: Self.tasbeehKey) else { return nil }
        return try? JSONDecoder().decode(TasbeehSession.self, from: data)
    }

    private func save(_ s: TasbeehSession?) {
        if let s, let data = try? JSONEncoder().encode(s) { store.set(data, forKey: Self.tasbeehKey) }
        else { store.removeObject(forKey: Self.tasbeehKey) }
    }

    /// From the page: {title, wird, steps:[{phrase, goal}], step, count}. Starts or replaces the activity.
    func tasbeehStart(_ json: String?) {
        guard #available(iOS 16.2, *), let json, let object = PrayerSettings.parse(json) else { return }
        let steps: [TasbeehStep] = ((object["steps"] as? [[String: Any]]) ?? []).compactMap { row in
            guard let phrase = row["phrase"] as? String, !phrase.isEmpty else { return nil }
            return TasbeehStep(phrase: String(phrase.prefix(160)), goal: max(0, min(100_000, (row["goal"] as? Int) ?? 0)))
        }
        guard !steps.isEmpty else { return }
        let step = max(0, min(steps.count - 1, (object["step"] as? Int) ?? 0))
        let count = max(0, (object["count"] as? Int) ?? 0)
        let previous = session()
        let s = TasbeehSession(title: String(((object["title"] as? String) ?? "").prefix(60)),
                               wird: (object["wird"] as? String) ?? "",
                               steps: steps, step: step, count: count,
                               added: previous?.added ?? 0,
                               completed: steps[step].goal > 0 && count >= steps[step].goal)
        save(s)
        Task { @MainActor in await self.syncTasbeeh(allowStart: true) }
    }

    func tasbeehStop() {
        save(nil)
        guard #available(iOS 16.2, *) else { return }
        Task { @MainActor in await self.endAll("tasbeeh") }
    }

    /// The page takes the counts made from the activity (and the current position) when it opens.
    func tasbeehConsume() -> String {
        guard var s = session() else { return "{}" }
        let added = s.added
        s.added = 0
        save(s)
        let out: [String: Any] = ["active": true, "wird": s.wird, "step": s.step, "count": s.count, "added": added,
                                  "phrase": s.steps[s.step].phrase]
        return PrayerSettings.serialize(out)
    }

    @MainActor
    func tasbeehCount() async {
        guard var s = session() else { return }
        if s.completed { await tasbeehNext(); return }
        s.count += 1
        s.added += 1
        let goal = s.steps[s.step].goal
        if goal > 0 && s.count >= goal { s.completed = true }
        save(s)
        await syncTasbeeh(allowStart: false)
    }

    @MainActor
    func tasbeehReset() async {
        guard var s = session() else { return }
        s.count = 0
        s.completed = false
        save(s)
        await syncTasbeeh(allowStart: false)
    }

    @MainActor
    func tasbeehNext() async {
        guard var s = session() else { return }
        s.step = s.steps.count > 1 ? (s.step + 1) % s.steps.count : s.step
        s.count = 0
        s.completed = false
        save(s)
        await syncTasbeeh(allowStart: false)
    }

    @available(iOS 16.2, *)
    private func tasbeehState(_ s: TasbeehSession) -> MushafiActivityAttributes.ContentState {
        var st = MushafiActivityAttributes.ContentState()
        let step = s.steps[s.step]
        st.phrase = step.phrase
        st.goal = step.goal
        st.count = s.count
        st.completed = s.completed
        var label = s.title.isEmpty ? UiLanguage.text("المسبحة") : s.title
        if s.steps.count > 1 { label += " · \(UiLanguage.number(s.step + 1))/\(UiLanguage.number(s.steps.count))" }
        st.label = label
        st.nextPhrase = s.steps.count > 1 ? s.steps[(s.step + 1) % s.steps.count].phrase : ""
        return st
    }

    @MainActor
    private func syncTasbeeh(allowStart: Bool) async {
        guard #available(iOS 16.2, *) else { return }
        guard let s = session() else { await endAll("tasbeeh"); return }
        let content = ActivityContent(state: tasbeehState(s), staleDate: nil, relevanceScore: 80)
        if let current = Self.running("tasbeeh").first {
            await current.update(content)
        } else if allowStart {
            _ = try? Activity.request(attributes: MushafiActivityAttributes(kind: "tasbeeh"), content: content, pushType: nil)
        }
    }

    // MARK: ActivityKit helpers

    @available(iOS 16.2, *)
    private static func running(_ kind: String) -> [Activity<MushafiActivityAttributes>] {
        Activity<MushafiActivityAttributes>.activities.filter {
            $0.attributes.kind == kind && ($0.activityState == .active || $0.activityState == .stale)
        }
    }

    @available(iOS 16.2, *)
    @MainActor
    private func sync(kind: String, wanted: (MushafiActivityAttributes.ContentState, Date)?) async {
        let list = Self.running(kind)
        guard let wanted else {
            for a in list { await a.end(nil, dismissalPolicy: .immediate) }
            return
        }
        let state = wanted.0, stale = wanted.1
        let content = ActivityContent(state: state, staleDate: stale, relevanceScore: kind == "iftar" ? 60 : 50)
        if let first = list.first {
            if first.content.state != state || first.content.staleDate != stale { await first.update(content) }
            for extra in list.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
        } else if UIApplication.shared.applicationState == .active {
            _ = try? Activity.request(attributes: MushafiActivityAttributes(kind: kind), content: content, pushType: nil)
        }
    }

    @available(iOS 16.2, *)
    @MainActor
    private func endAll(_ kind: String) async {
        for a in Self.running(kind) { await a.end(nil, dismissalPolicy: .immediate) }
    }
}
