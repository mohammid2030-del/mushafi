import Foundation
import UIKit
import WatchConnectivity

/// Sends the Apple Watch app two weeks of prayer times and the last reading position.
/// The watch cannot calculate prayer times itself (the engine runs in JavaScriptCore), so the
/// phone sends ready times whenever it gets the chance: launch, foreground, background refresh,
/// and when the watch asks.
final class WatchBridge: NSObject, WCSessionDelegate {
    static let shared = WatchBridge()
    private var lastSent: Data?
    private let queue = DispatchQueue(label: "mushafi.watch")

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.push()
        }
    }

    func push(force: Bool = false) {
        guard WCSession.isSupported() else { return }
        queue.async {
            let session = WCSession.default
            guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled,
                  let data = Self.payload() else { return }
            if !force, data == self.lastSent { return }
            do {
                try session.updateApplicationContext([WatchShared.contextKey: data])
                self.lastSent = data
            } catch {}
        }
    }

    private static func millis(_ value: Any?) -> Double? {
        if let n = value as? NSNumber { return n.doubleValue }
        if let n = value as? Int64 { return Double(n) }
        return nil
    }

    static func payload() -> Data? {
        var payload = WatchPayload()
        let settings = PrayerSettings.load()
        if (settings.json["confirmed"] as? Bool) ?? false {
            payload.city = settings.string("city")
            let keys = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]
            for add in -1...13 {
                let day = PrayerCalculator.day(settings, now: Date(), add: add)
                guard let result = try? PrayerCalculator.calculate(settings, day) else { continue }
                let times = keys.compactMap { millis(result[$0]) }
                if times.count == keys.count { payload.days.append(WatchPrayerDay(date: day.key, times: times)) }
            }
            payload.iqama = keys.map { key in
                key == "sunrise" ? 0 : ((settings.row(key)["iqama"] as? Int) ?? (key == "maghrib" ? 10 : 20))
            }
        }
        let language = UiLanguage.current
        payload.language = language
        if let reading = WidgetStore.reading(), reading.started {
            // Arabic shows the bare name under «سورة»; other languages get the whole translated name.
            let surah = language == "ar" ? reading.surah : UiLanguage.text("سورة " + reading.surah)
            payload.reading = WatchReading(page: reading.page, surah: surah, juz: reading.juz)
        }
        return try? JSONEncoder().encode(payload)
    }

    // MARK: WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        push()
    }

    func sessionDidBecomeInactive(_ session: WCSession) {}

    func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }

    func sessionWatchStateDidChange(_ session: WCSession) {
        push(force: true)
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        push(force: true)
    }
}
