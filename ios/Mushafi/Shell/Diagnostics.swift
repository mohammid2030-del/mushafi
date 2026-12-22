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

    func count(_ name: String) { counts[name, default: 0] += 1 }

    func resetCounters() {
        counts = [:]
        since = Date()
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
        }
    }
}
#endif
