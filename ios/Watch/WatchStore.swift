import Foundation
import WatchConnectivity
import WidgetKit

/// Receives the prayer times and reading position from the iPhone and keeps them for offline use.
final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = WatchStore()

    @Published private(set) var payload: WatchPayload?

    override init() {
        super.init()
        payload = WatchShared.load()
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    /// Asks the phone for fresh data when it is reachable (the phone answers with a new context).
    func requestRefresh() {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated,
              WCSession.default.isReachable else { return }
        WCSession.default.sendMessage(["refresh": true], replyHandler: nil, errorHandler: nil)
    }

    private func accept(_ context: [String: Any]) {
        guard let data = context[WatchShared.contextKey] as? Data,
              let decoded = try? JSONDecoder().decode(WatchPayload.self, from: data) else { return }
        WatchShared.store(data)
        DispatchQueue.main.async {
            if self.payload != decoded {
                self.payload = decoded
                WidgetCenter.shared.reloadAllTimelines()
            }
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        accept(session.receivedApplicationContext)
        requestRefresh()
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        accept(applicationContext)
    }
}
