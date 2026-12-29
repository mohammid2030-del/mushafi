import Foundation

/// Texts of the watch app and its complications in the language chosen on the iPhone.
/// The phone sends the language with the prayer times; before that the watch follows its own language.
enum WatchText {
    private static let catalog: [String: [String: String]] = {
        guard let url = Bundle.main.url(forResource: "watch-strings", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return [:] }
        return (try? JSONDecoder().decode([String: [String: String]].self, from: data)) ?? [:]
    }()

    static func language(_ payload: WatchPayload? = WatchShared.load()) -> String {
        if let sent = payload?.language, sent == "ar" || catalog[sent] != nil { return sent }
        let base = Locale.preferredLanguages.first?.lowercased().split(separator: "-").first.map(String.init) ?? "ar"
        return base == "ar" || catalog[base] != nil ? base : "en"
    }

    static func isRTL(_ language: String) -> Bool { language == "ar" || language == "ur" }

    static func t(_ arabic: String, _ args: CustomStringConvertible...) -> String {
        var out = catalog[language()]?[arabic] ?? arabic
        for (index, value) in args.enumerated() { out = out.replacingOccurrences(of: "{\(index)}", with: value.description) }
        return out
    }
}
