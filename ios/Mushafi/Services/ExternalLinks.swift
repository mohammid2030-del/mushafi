import UIKit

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
    /// App Store rule 3.2.2: the donation is completed in Safari, never inside the app.
    static let ehsanDonation = "https://ehsan.sa/FastDonation/023544911AA3B6BE973774424665F484C3CFDFFF283D6D744E12A20EA020BFE8350C0E567D258DBD42EAE85D79436847"
    static var ehsanReturnPending = false

    static func openEhsanDonation() { open(ehsanDonation) }

    static func consumeEhsanReturn() -> Bool {
        defer { ehsanReturnPending = false }
        return ehsanReturnPending
    }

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
