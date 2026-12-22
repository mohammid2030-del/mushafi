#if MUSHAFI_INTERNAL
import UIKit
import os

/// Internal test builds only: this file is compiled with -DMUSHAFI_INTERNAL alone, so App Store builds do not contain it.
/// More › «اختبار سلاسة الواجهة» › «تشخيص iOS». Trials, each OFF until the tester switches it on (and nothing here
/// changes what the app does while they are off), plus readings for the report: the app's own memory, the device's
/// heat and Low Power Mode, and counters for the work being studied. Nothing is kept beyond this device's
/// UserDefaults, and nothing is sent anywhere. Only documented Apple interfaces are used.
final class Diagnostics: NSObject {
    static let shared = Diagnostics()

    // MARK: - Trials (all off by default)

    enum Trial: String, CaseIterable {
        /// LaunchCurtain: once the opening has faded out, its WKWebView (and so its page in WebKit's process) is let go;
        /// the next opening (after 10 minutes away) makes a new one.
        case releaseSplash = "MushafiDiagReleaseSplash"
        /// SurahPlayer: while the app is in the background, a periodic tick that changes nothing but the playing position
        /// reaches the page at most every 5 s. Status, track and verse changes still go at once, and the latest state
        /// goes at once on return to the foreground. Audio, the lock screen, Now Playing and Live Activities are untouched.
        case playerBackground = "MushafiDiagPlayerBackground"
        /// PerfMeter: ask the measuring CADisplayLink for the screen's top rate (preferredFrameRateRange). On iPhone
        /// the system keeps apps at 60 Hz unless Info.plist has CADisableMinimumFrameDurationOnPhone (it does not).
        case linkHighRate = "MushafiDiagLinkHighRate"
    }

    func isOn(_ trial: Trial) -> Bool { UserDefaults.standard.bool(forKey: trial.rawValue) }

    func set(_ name: String, _ on: Bool) {
        guard let trial = Trial.allCases.first(where: { $0.name == name }) else { return }
        UserDefaults.standard.set(on, forKey: trial.rawValue)
    }

    // MARK: - Counters (since the last reset, this run of the app only)

    private var counts: [String: Int] = [:]
    private var since = Date()
    private var heldPlayerSnapshot = false
    private var lastPlayerDelivery = Date.distantPast
    private var lastPlayerKey = "", lastPlayerStatus = ""
    /// How long the last rebuilt opening took from being made to its drawing being ready (trial releaseSplash).
    var lastSplashRebuildMs: Int?

    func count(_ name: String) { counts[name, default: 0] += 1 }

    func resetCounters() {
        counts = [:]
        since = Date()
        lastSplashRebuildMs = nil
    }

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// Called by SurahPlayer.publish for every snapshot. Returns false when the snapshot is held back from the page
    /// (only with the trial on, only for a periodic tick in the background that changes nothing but the position).
    func playerShouldDeliver(fromTick: Bool, key: String, status: String) -> Bool {
        let background = UIApplication.shared.applicationState == .background
        let changed = key != lastPlayerKey || status != lastPlayerStatus
        if fromTick && background && !changed && isOn(.playerBackground) && Date().timeIntervalSince(lastPlayerDelivery) < 5 {
            heldPlayerSnapshot = true
            count("player.bg.held")
            return false
        }
        count(background ? (fromTick ? "player.bg.tick" : "player.bg.other") : (fromTick ? "player.fg.tick" : "player.fg.other"))
        lastPlayerDelivery = Date()
        lastPlayerKey = key
        lastPlayerStatus = status
        heldPlayerSnapshot = false
        return true
    }

    /// Back in the foreground the page gets the latest state at once, if one was held back.
    @objc private func becameActive() {
        guard heldPlayerSnapshot else { return }
        heldPlayerSnapshot = false
        count("player.resumeDelivery")
        let player = SurahPlayer.shared
        player.onState?(player.snapshot)
        lastPlayerDelivery = Date()
    }

    // MARK: - Readings

    /// The app process only (the UI process). WKWebView's pages run in separate WebKit processes (web content,
    /// networking, GPU) whose memory is NOT included here and cannot be read from inside the app.
    static func memory() -> [String: Any] {
        var info = task_vm_info_data_t()
        var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<integer_t>.size)
        let result = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
                task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
            }
        }
        let mb = { (bytes: UInt64) in (Double(bytes) / 1_048_576 * 10).rounded() / 10 }
        var out: [String: Any] = [
            "availableMB": mb(UInt64(os_proc_available_memory())),
            "deviceMB": mb(ProcessInfo.processInfo.physicalMemory),
            "scope": "app-process-only",
        ]
        if result == KERN_SUCCESS { out["appFootprintMB"] = mb(info.phys_footprint) }
        return out
    }

    /// 0 nominal, 1 fair, 2 serious, 3 critical (ProcessInfo.ThermalState).
    static func thermal() -> Int {
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: return 0
        case .fair: return 1
        case .serious: return 2
        case .critical: return 3
        @unknown default: return -1
        }
    }

    /// What decides the screen rate an app may get: the top rate, the device kind, Low Power Mode, and whether the
    /// Info.plist key that lets iPhone apps above 60 Hz is present.
    static func display() -> [String: Any] {
        [
            "maxHz": UIScreen.main.maximumFramesPerSecond,
            "idiom": UIDevice.current.userInterfaceIdiom == .pad ? "pad" : "phone",
            "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled,
            "plistHighRate": (Bundle.main.object(forInfoDictionaryKey: "CADisableMinimumFrameDurationOnPhone") as? Bool) ?? false,
            "thermal": thermal(),
        ]
    }

    func stateJSON() -> String {
        var trials: [String: Bool] = [:]
        for trial in Trial.allCases { trials[trial.name] = isOn(trial) }
        var out: [String: Any] = [
            "trials": trials,
            "counters": counts,
            "counterSeconds": (Date().timeIntervalSince(since) * 10).rounded() / 10,
            "memory": Self.memory(),
            "display": Self.display(),
        ]
        if let ms = lastSplashRebuildMs { out["splashRebuildMs"] = ms }
        guard let data = try? JSONSerialization.data(withJSONObject: out), let text = String(data: data, encoding: .utf8) else { return "{}" }
        return text
    }

    static func memoryJSON() -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: memory()), let text = String(data: data, encoding: .utf8) else { return "{}" }
        return text
    }
}

extension Diagnostics.Trial {
    /// The name the page uses.
    var name: String {
        switch self {
        case .linkHighRate: return "linkHighRate"
        case .playerBackground: return "playerBackground"
        case .releaseSplash: return "releaseSplash"
        }
    }
}
#endif
