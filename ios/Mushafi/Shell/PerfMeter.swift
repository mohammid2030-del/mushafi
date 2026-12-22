#if MUSHAFI_INTERNAL
import UIKit

/// Internal test builds only: this code is compiled with -DMUSHAFI_INTERNAL alone, so App Store builds do not contain it.
/// More › «اختبار سلاسة الواجهة» asks for one measurement of at most 30 s. A CADisplayLink in the app records each screen
/// refresh it is given and how late it came. Limit: WKWebView draws in its own processes, so a page that stalls does not
/// show here as a late app frame (only a busy app main thread does, e.g. a synchronous bridge call); the page measures its
/// own frames with requestAnimationFrame next to this. The link exists only while a measurement runs, asks for no frame
/// rate of its own (so it does not change the screen's rate) unless the tester switches on the trial «طلب أعلى معدل»
/// (Diagnostics.Trial.linkHighRate), and nothing is kept or sent anywhere.
/// What it reports is the cadence of callbacks the app was given, not frames the screen displayed: iOS gives an iPhone app
/// at most 60 Hz unless Info.plist has CADisableMinimumFrameDurationOnPhone, so a 120 Hz iPhone can show 60 here
/// while the system itself scrolls at 120. It also records the device's heat (ProcessInfo.thermalState) and Low Power
/// Mode at the start and end, and the app process's memory (not the web content's: WebKit runs pages in its own processes).
final class PerfMeter: NSObject {
    static let shared = PerfMeter()
    var onResult: ((String) -> Void)?

    private var link: CADisplayLink?
    private var deltas: [Double] = []      // ms between refreshes given to the app
    private var periods: [Double] = []     // ms the system planned for each (targetTimestamp - timestamp)
    private var last: CFTimeInterval = 0
    private var started: CFTimeInterval = 0
    private var stopWork: DispatchWorkItem?
    private var startInfo: [String: Any] = [:]
    private var requested: [String: Int]?
    private var thermalChanges = 0

    func start(seconds: Double) {
        guard link == nil else { return }
        deltas.removeAll(keepingCapacity: true); periods.removeAll(keepingCapacity: true)
        last = 0; started = CACurrentMediaTime()
        let l = CADisplayLink(target: self, selector: #selector(tick(_:)))
        requested = nil
        if Diagnostics.shared.isOn(.linkHighRate) {
            // the documented request (iOS 15+): the system may still give less (Low Power Mode, heat, the iPhone limit above)
            let top = Float(UIScreen.main.maximumFramesPerSecond)
            l.preferredFrameRateRange = CAFrameRateRange(minimum: min(80, top), maximum: top, preferred: top)
            requested = ["min": Int(min(80, top)), "max": Int(top), "preferred": Int(top)]
        }
        thermalChanges = 0
        startInfo = ["thermal": Diagnostics.thermal(), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled, "memory": Diagnostics.memory()]
        NotificationCenter.default.addObserver(self, selector: #selector(thermalChanged), name: ProcessInfo.thermalStateDidChangeNotification, object: nil)
        l.add(to: .main, forMode: .common); link = l
        let work = DispatchWorkItem { [weak self] in self?.finish() }
        stopWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + min(30, max(5, seconds)), execute: work)
    }

    func stop() { if link != nil { finish() } }

    @objc private func thermalChanged() { DispatchQueue.main.async { self.thermalChanges += 1 } }

    @objc private func tick(_ l: CADisplayLink) {
        if last > 0, deltas.count < 30 * 130 { deltas.append((l.timestamp - last) * 1000); periods.append((l.targetTimestamp - l.timestamp) * 1000) }
        last = l.timestamp
    }

    private func finish() {
        stopWork?.cancel(); stopWork = nil
        link?.invalidate(); link = nil
        NotificationCenter.default.removeObserver(self, name: ProcessInfo.thermalStateDidChangeNotification, object: nil)
        let elapsed = CACurrentMediaTime() - started
        onResult?(summary(elapsed))
    }

    private func pct(_ sorted: [Double], _ p: Double) -> Double {
        sorted.isEmpty ? 0 : sorted[min(sorted.count - 1, Int(Double(sorted.count) * p))]
    }

    private func summary(_ elapsed: Double) -> String {
        let sorted = deltas.sorted()
        let period = periods.isEmpty ? 1000.0 / Double(UIScreen.main.maximumFramesPerSecond) : periods.sorted()[periods.count / 2]
        var slow = 0, missed = 0
        for d in deltas where d > period * 1.5 { slow += 1; missed += max(0, Int((d / period).rounded()) - 1) }
        let r = { (v: Double) in (v * 100).rounded() / 100 }
        let out: [String: Any] = [
            "source": "CADisplayLink",
            "seconds": r(elapsed),
            "frames": deltas.count + (last > 0 ? 1 : 0),
            "fps": r(elapsed > 0 ? Double(deltas.count) / elapsed : 0),
            "refreshHz": r(period > 0 ? 1000 / period : 0),
            "budgetMs": r(period),
            "p50": r(pct(sorted, 0.5)), "p95": r(pct(sorted, 0.95)), "p99": r(pct(sorted, 0.99)),
            "worst": r(sorted.last ?? 0),
            "slow": slow, "missedVsyncs": missed,
            "device": Self.deviceInfo(),
            // the cadence of the callbacks themselves (median gap): what the app was given, not what the screen showed
            "linkCadenceHz": r(sorted.isEmpty ? 0 : 1000 / max(0.001, pct(sorted, 0.5))),
            "linkRequested": requested ?? NSNull(),
            "display": Diagnostics.display(),
            "thermalStateStart": startInfo["thermal"] ?? -1, "thermalStateEnd": Diagnostics.thermal(), "thermalChanges": thermalChanges,
            "lowPowerStart": startInfo["lowPower"] ?? false, "lowPowerEnd": ProcessInfo.processInfo.isLowPowerModeEnabled,
            "memoryStart": startInfo["memory"] ?? NSNull(), "memoryEnd": Diagnostics.memory(),
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: out), let text = String(data: data, encoding: .utf8) else { return "{}" }
        return text
    }

    /// iOS version, model identifier, the screen's top rate, Low Power Mode (which holds the screen at 60 Hz). No identifiers of the person.
    static func deviceInfo() -> [String: Any] {
        var sys = utsname(); uname(&sys)
        let machine = withUnsafePointer(to: &sys.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
        return [
            "os": "iOS " + UIDevice.current.systemVersion,
            "model": machine,
            "maxHz": UIScreen.main.maximumFramesPerSecond,
            "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled,
        ]
    }

    static func deviceInfoJSON() -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: deviceInfo()), let text = String(data: data, encoding: .utf8) else { return "" }
        return text
    }
}
#endif
