import UIKit
import SafariServices

/// Fixed allow-lists copied from MainActivity.java. Everything opens in Safari.
enum ExternalLinks {
    private static let sourceHosts: Set<String> = [
        "quran.com", "sunnah.com", "islamhouse.com", "dorar.net",
        "binbaz.org.sa", "www.diyanet.gov.tr", "saadalkhathlan.com",
        "www.haj.gov.sa", "haj.gov.sa", "www.nusuk.sa", "nusuk.sa",
    ]
    private static let supportBase = "https://mushafiapp.com/"
    static let supportEmail = "support@mushafiapp.com"

    static func openSource(_ text: String?) {
        guard let text, let url = URL(string: text), url.scheme == "https",
              let host = url.host, sourceHosts.contains(host) else { return }
        open(url)
    }

    static func openWeatherReference(_ kind: String?) {
        switch kind {
        case "source": open("https://api.met.no/")
        case "license": open("https://creativecommons.org/licenses/by/4.0/")
        default: break
        }
    }

    static func openRecitationReference(_ kind: String?) {
        switch kind {
        case "mp3quran": open("https://www.mp3quran.net/ar/api")
        case "complex": open("https://qurancomplex.gov.sa/quran-audios/")
        case "timing": open("https://github.com/QUD-Technologies/quranic-universal-audio")
        case "license": open("https://creativecommons.org/licenses/by/4.0/")
        default: break
        }
    }

    static func openSupportPage(_ page: String?) {
        guard let page, ["privacy", "support", "delete-account", "tiktok", "x"].contains(page) else { return }
        switch page {
        case "tiktok": open("https://www.tiktok.com/@mushafi.app.sa")
        case "x": open("https://x.com/mushafiapp_sa")
        default: open(supportBase + (page == "privacy" ? "privacy" : ""))
        }
    }

    /// Opens the user's mail app with a message to the developer already addressed and filled in.
    static func contactDeveloper(subject: String?, body: String?) {
        var parts = URLComponents()
        parts.scheme = "mailto"
        parts.path = supportEmail
        parts.queryItems = [
            URLQueryItem(name: "subject", value: String((subject ?? "").prefix(160))),
            URLQueryItem(name: "body", value: String((body ?? "").prefix(4000))),
        ]
        if let url = parts.url { open(url) }
    }

    /// «تبرّع عبر إحسان»: Ehsan's official FastDonation link for Mushafi users.
    /// It opens in Safari's own in-app sheet (SFSafariViewController), so the user never leaves Mushafi.
    /// Payment, Apple Pay and cookies stay inside Safari's process; Mushafi cannot read the page.
    static let ehsanDonation = "https://ehsan.sa/FastDonation/023544911AA3B6BE973774424665F484C3CFDFFF283D6D744E12A20EA020BFE8350C0E567D258DBD42EAE85D79436847"
    /// One-shot result for the page: "done" (Ehsan's return link), "back" (sheet closed after a while), or "".
    static var ehsanReturnKind = ""
    private static weak var ehsanSheet: SFSafariViewController?
    private static var ehsanOpenedAt = Date.distantPast
    private static let ehsanDelegate = EhsanSheetDelegate()

    static func openEhsanDonation(from presenter: UIViewController?, onReturn: @escaping () -> Void) {
        guard let url = URL(string: ehsanDonation) else { return }
        DispatchQueue.main.async {
            guard let presenter, ehsanSheet == nil else { return }
            let configuration = SFSafariViewController.Configuration()
            configuration.barCollapsingEnabled = true
            let sheet = SFSafariViewController(url: url, configuration: configuration)
            sheet.dismissButtonStyle = .close
            sheet.preferredControlTintColor = UIColor(red: 0.72, green: 0.57, blue: 0.30, alpha: 1)
            sheet.modalPresentationStyle = .fullScreen
            ehsanDelegate.onClose = {
                // Closed by the user: greet them back only if they stayed long enough to donate.
                if ehsanReturnKind.isEmpty, Date().timeIntervalSince(ehsanOpenedAt) >= 15 { ehsanReturnKind = "back" }
                onReturn()
            }
            sheet.delegate = ehsanDelegate
            ehsanSheet = sheet
            ehsanOpenedAt = Date()
            presenter.present(sheet, animated: true)
        }
    }

    /// Ehsan sent the user back with mushafi-app://ehsan/done: close the sheet and report «done».
    static func ehsanDone(then: @escaping () -> Void) {
        ehsanReturnKind = "done"
        DispatchQueue.main.async {
            if let sheet = ehsanSheet { sheet.dismiss(animated: true, completion: then) } else { then() }
        }
    }

    static func consumeEhsanReturnKind() -> String {
        defer { ehsanReturnKind = "" }
        return ehsanReturnKind
    }

    static func consumeEhsanReturn() -> Bool { consumeEhsanReturnKind() == "done" }

    static func openAppSettings() {
        if let url = URL(string: UIApplication.openSettingsURLString) { open(url) }
    }

    private static func open(_ text: String) {
        if let url = URL(string: text) { open(url) }
    }

    private static func open(_ url: URL) {
        DispatchQueue.main.async { UIApplication.shared.open(url) }
    }
}

private final class EhsanSheetDelegate: NSObject, SFSafariViewControllerDelegate {
    var onClose: (() -> Void)?
    func safariViewControllerDidFinish(_ controller: SFSafariViewController) { onClose?() }
}
