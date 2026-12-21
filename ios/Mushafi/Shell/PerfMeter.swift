#if MUSHAFI_INTERNAL
import UIKit

/// Internal test builds only: this code is compiled with -DMUSHAFI_INTERNAL alone, so App Store builds do not contain it.
/// More › «اختبار سلاسة الواجهة» asks for one measurement of at most 30 s. A CADisplayLink in the app records each screen
/// refresh it is given and how late it came. Limit: WKWebView draws in its own processes, so a page that stalls does not
/// show here as a late app frame (only a busy app main thread does, e.g. a synchronous bridge call); the page measures its
/// own frames with requestAnimationFrame next to this. The link exists only while a measurement runs, asks for no frame
/// rate of its own (so it does not change the screen's rate), and nothing is kept or sent anywhere.
final class PerfMeter: NSObject {
    static let shared = PerfMeter()
    var onResult: ((String) -> Void)?

    private var link: CADisplayLink?
    private var deltas: [Double] = []      // ms between refreshes given to the app
    private var periods: [Double] = []     // ms the system planned for each (targetTimestamp - timestamp)
    private var last: CFTimeInterval = 0
    private var started: CFTimeInterval = 0
    private var stopWork: DispatchWorkItem?

    func start(seconds: Double) {
        guard link == nil else { return }
        deltas.removeAll(keepingCapacity: true); periods.removeAll(keepingCapacity: true)
        last = 0; started = CACurrentMediaTime()
        let l = CADisplayLink(target: self, selector: #selector(tick(_:)))
        l.add(to: .main, forMode: .common); link = l
        let work = DispatchWorkItem { [weak self] in self?.finish() }
        stopWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + min(30, max(5, seconds)), execute: work)
    }

    func stop() { if link != nil { finish() } }

    @objc private func tick(_ l: CADisplayLink) {
        if last > 0, deltas.count < 30 * 130 { deltas.append((l.timestamp - last) * 1000); periods.append((l.targetTimestamp - l.timestamp) * 1000) }
        last = l.timestamp
    }

    private func finish() {
        stopWork?.cancel(); stopWork = nil
        link?.invalidate(); link = nil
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
