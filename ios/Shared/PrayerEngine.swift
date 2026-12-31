import Foundation
import JavaScriptCore

// Port of PrayerSettings.java, PrayerRegion.java, PrayerCalculator.java and
// PrayerRemoteSource.java. Astronomy runs the bundled adhan.min.js (Batoul Apps) — the
// same library family Android and the web UI use — inside JavaScriptCore.

enum PrayerError: Error { case invalid(String) }

/// One validated configuration shared by the screen, notifications and widgets.
struct PrayerSettings {
    static let keys = ["fajr", "dhuhr", "asr", "maghrib", "isha"]
    static let names = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"]
    /// Same list as prayer-times.js and PrayerSettings.java; every voice but the last two has Resources/Sounds/adhan_<voice>.caf.
    static let voices = [
        "afasy", "nafees", "mansour", "mustafa", "mulla", "hadrawi", "raml", "majed",
        "naif", "hassan", "najdi", "bukhari", "omar", "sami", "rajab", "afifi",
        "qazzaz", "abdulbasit", "husary", "minshawi", "toubar", "rifat", "mustafa_i", "qatami",
        "dosari", "yamani", "zamil", "luhaidan", "ghazi", "announce", "silent"
    ]
    static let methods = ["AUTO", "UMM_AL_QURA", "MUSLIM_WORLD_LEAGUE", "EGYPTIAN", "KARACHI", "DUBAI", "KUWAIT", "QATAR", "SINGAPORE", "NORTH_AMERICA"]

    private(set) var json: [String: Any]

    init(_ input: [String: Any]) throws {
        var out: [String: Any] = ["version": 1]
        out["confirmed"] = Self.bool(input, "confirmed", false)
        out["enabled"] = Self.bool(input, "enabled", false)
        let city = ((input["city"] as? String) ?? "الرياض").trimmingCharacters(in: .whitespacesAndNewlines)
        guard (1...80).contains(city.count) else { throw PrayerError.invalid("city") }
        out["city"] = city
        let lat = Self.double(input, "latitude") ?? 24.7136
        let lon = Self.double(input, "longitude") ?? 46.6753
        guard lat.isFinite, abs(lat) <= 89, lon.isFinite, abs(lon) <= 180 else { throw PrayerError.invalid("coordinates") }
        out["latitude"] = lat
        out["longitude"] = lon
        let zone = (input["timezone"] as? String) ?? "Asia/Riyadh"
        guard TimeZone(identifier: zone) != nil else { throw PrayerError.invalid("timezone") }
        out["timezone"] = zone
        var method = (input["method"] as? String) ?? "UMM_AL_QURA"
        let automatic = Self.bool(input, "autoMethod", input["method"] == nil || method == "AUTO")
        guard Self.methods.contains(method) else { throw PrayerError.invalid("method") }
        if method == "AUTO" { method = "UMM_AL_QURA" }
        out["autoMethod"] = automatic
        out["method"] = automatic ? PrayerRegion.method(zone: zone) : method
        out["onlineSource"] = Self.bool(input, "onlineSource", true)
        let asr = (input["asr"] as? String) ?? "SHAFI"
        guard asr == "SHAFI" || asr == "HANAFI" else { throw PrayerError.invalid("asr") }
        out["asr"] = asr
        let ramadan = (input["ramadan"] as? String) ?? "auto"
        guard ["auto", "on", "off"].contains(ramadan) else { throw PrayerError.invalid("ramadan") }
        out["ramadan"] = ramadan
        out["duhaOffset"] = try Self.bounded(input, "duhaOffset", 15, 10, 30)
        out["zawalOffset"] = try Self.bounded(input, "zawalOffset", 10, 5, 20)
        out["reminderMinutes"] = try Self.bounded(input, "reminderMinutes", 5, 1, 15)
        var voice = (input["voice"] as? String) ?? "afasy"
        if voice == "ali_mulla" { voice = "afasy" }
        guard Self.voices.contains(voice) else { throw PrayerError.invalid("voice") }
        out["voice"] = voice

        let offsets = (input["offsets"] as? [String: Any]) ?? [:]
        let rows = (input["prayers"] as? [String: Any]) ?? [:]
        let defaults = [PrayerRegion.fajrIqama(zone: zone), 20, 20, 10, 20]
        var prayers: [String: Any] = [:]
        var tune: [String: Any] = [:]
        for (i, key) in Self.keys.enumerated() {
            let row = (rows[key] as? [String: Any]) ?? [:]
            let iqama = try Self.bounded(row, "iqama", defaults[i], 0, 120)
            prayers[key] = [
                "iqama": iqama,
                "adhan": Self.bool(row, "adhan", true),
                "reminder": Self.bool(row, "reminder", true),
                "atIqama": Self.bool(row, "atIqama", true),
            ] as [String: Any]
            tune[key] = try Self.bounded(offsets, key, 0, -30, 30)
        }
        // The Fajr iqama follows the country until the person sets it.
        // Settings from before this rule: 20 was the default, anything else a choice.
        var fajr = (prayers["fajr"] as? [String: Any]) ?? [:]
        let fajrIqama = (fajr["iqama"] as? Int) ?? defaults[0]
        let given = (rows["fajr"] as? [String: Any])?["iqama"] != nil
        let auto = Self.bool(input, "fajrIqamaAuto", !given || fajrIqama == 20) && (fajrIqama == 20 || fajrIqama == 25)
        if auto {
            fajr["iqama"] = defaults[0]
            prayers["fajr"] = fajr
        }
        out["fajrIqamaAuto"] = auto
        tune["sunrise"] = try Self.bounded(offsets, "sunrise", 0, -30, 30)
        out["prayers"] = prayers
        out["offsets"] = tune
        json = out
    }

    // MARK: Accessors

    var enabled: Bool { (json["enabled"] as? Bool ?? false) && (json["confirmed"] as? Bool ?? false) }
    var timezone: TimeZone { TimeZone(identifier: string("timezone")) ?? .current }
    var latitude: Double { (json["latitude"] as? Double) ?? 24.7136 }
    var longitude: Double { (json["longitude"] as? Double) ?? 46.6753 }
    var voice: String { string("voice") }
    func string(_ key: String) -> String { json[key] as? String ?? "" }
    func int(_ key: String) -> Int { (json[key] as? Int) ?? 0 }
    func row(_ key: String) -> [String: Any] { ((json["prayers"] as? [String: Any])?[key] as? [String: Any]) ?? [:] }
    func offset(_ key: String) -> Int { ((json["offsets"] as? [String: Any])?[key] as? Int) ?? 0 }

    mutating func set(_ key: String, _ value: Any) { json[key] = value }

    /// The same settings moved onto a device fix or a chosen city (`latitude`, `longitude`, `timezone`, `city`).
    /// Unchanged when the fix is incomplete or out of range.
    func placed(at fix: [String: Any]) -> PrayerSettings {
        guard let latitude = fix["latitude"] as? Double, let longitude = fix["longitude"] as? Double else { return self }
        var out = json
        out["latitude"] = latitude
        out["longitude"] = longitude
        out["timezone"] = fix["timezone"] as? String ?? TimeZone.current.identifier
        out["city"] = fix["city"] as? String ?? "موقعي الحالي"   // only a chosen city has a name
        out["confirmed"] = true
        return (try? PrayerSettings(out)) ?? self   // also picks the regional method when it is automatic
    }

    // MARK: Persistence (App Group, so widgets read the same settings)

    private static let storageKey = "prayer.settings"

    static func load() -> PrayerSettings {
        let defaults = AppGroup.defaults
        var settings: PrayerSettings
        if let text = defaults.string(forKey: storageKey), let object = parse(text), let valid = try? PrayerSettings(object) {
            settings = valid
        } else {
            settings = try! PrayerSettings([:])   // defaults are always valid
        }
        if !defaults.bool(forKey: "prayer.asrIqama20_v1") {
            if (settings.row("asr")["iqama"] as? Int) == 15 {
                var prayers = settings.json["prayers"] as? [String: Any] ?? [:]
                var asr = prayers["asr"] as? [String: Any] ?? [:]
                asr["iqama"] = 20
                prayers["asr"] = asr
                settings.json["prayers"] = prayers
            }
            defaults.set(true, forKey: "prayer.asrIqama20_v1")
            settings.save()
        }
        if !defaults.bool(forKey: "prayer.regional_method_v1") {
            if settings.string("method") == "UMM_AL_QURA" {
                settings.json["autoMethod"] = true
                settings.json["method"] = PrayerRegion.method(zone: settings.string("timezone"))
            }
            defaults.set(true, forKey: "prayer.regional_method_v1")
            settings.save()
        }
        return settings
    }

    func save() {
        AppGroup.defaults.set(Self.serialize(json), forKey: Self.storageKey)
    }

    // MARK: Helpers

    static func parse(_ text: String) -> [String: Any]? {
        guard let data = text.data(using: .utf8) else { return nil }
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }

    static func serialize(_ object: Any) -> String {
        guard JSONSerialization.isValidJSONObject(object),
              let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    private static func bool(_ object: [String: Any], _ key: String, _ fallback: Bool) -> Bool {
        guard let value = object[key] as? NSNumber, CFGetTypeID(value) == CFBooleanGetTypeID() else { return fallback }
        return value.boolValue
    }

    private static func double(_ object: [String: Any], _ key: String) -> Double? {
        guard let value = object[key] as? NSNumber, CFGetTypeID(value) != CFBooleanGetTypeID() else { return nil }
        return value.doubleValue
    }

    private static func bounded(_ object: [String: Any], _ key: String, _ fallback: Int, _ min: Int, _ max: Int) throws -> Int {
        guard let raw = object[key] else { return fallback }
        guard let number = raw as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else { throw PrayerError.invalid(key) }
        let d = number.doubleValue
        guard d.isFinite, d == d.rounded(), d >= Double(min), d <= Double(max) else { throw PrayerError.invalid(key) }
        return Int(d)
    }
}

/// The calculation of each country (PrayerRegion.java).
enum PrayerRegion {
    static func method(_ settings: PrayerSettings) -> String {
        let chosen = settings.string("method")
        return ((settings.json["autoMethod"] as? Bool) == true || chosen == "AUTO") ? method(zone: settings.string("timezone")) : chosen
    }

    /// Minutes between the Fajr adhan and its iqama until the person sets their own:
    /// 25 in Saudi Arabia (Ministry of Islamic Affairs), 20 elsewhere.
    static func fajrIqama(zone: String) -> Int { zone == "Asia/Riyadh" ? 25 : 20 }

    /// (longitude, latitude): the same outline as EHSAN_SAUDI in home-layout.js and PrayerRegion.java.
    private static let saudi: [(Double, Double)] = [(34.95, 29.36), (36.07, 29.19), (36.75, 29.87), (37.5, 30), (37.67, 30.33), (37, 31.5), (39.2, 32.15), (40.4, 31.95), (42.08, 31.1), (44.72, 29.2), (46.55, 29.1), (47.7, 28.53), (48.45, 28.55), (48.9, 27.9), (49.9, 27.1), (50.35, 26.6), (50.3, 25.9), (50.6, 25.2), (50.9, 24.65), (51.35, 24.5), (51.6, 24.25), (52.58, 22.94), (55.2, 22.7), (55.67, 22), (55, 20), (52, 19), (49.12, 18.62), (48.18, 18.17), (47, 16.95), (46.37, 17.23), (45.4, 17.33), (44, 17.4), (43.3, 17.55), (43.2, 16.6), (42.78, 16.37), (41.6, 16.5), (40.5, 18.5), (38.8, 21.5), (37.5, 24), (36.6, 25.2), (35.9, 26.5), (35, 27.8), (34.75, 28.5), (34.85, 29)]

    static func inSaudi(latitude: Double, longitude: Double) -> Bool {
        var inside = false
        var j = saudi.count - 1
        for i in saudi.indices {
            let (xi, yi) = saudi[i], (xj, yj) = saudi[j]
            if (yi > latitude) != (yj > latitude) {
                let edge: Double = (xj - xi) * (latitude - yi) / (yj - yi) + xi
                if longitude < edge { inside.toggle() }
            }
            j = i
        }
        return inside
    }

    /// Who sets the times of each country, found by its time zone: method shown, country, AlAdhan method, Fajr angle, Isha angle (or minus minutes after Maghrib), minutes added to the plain calculation, minutes added to what AlAdhan sends (it already has some of its own); first match wins. Left to itself AlAdhan takes the authority nearest on the map: Qom for Mosul, France for Berlin.
    /// The same rows are in prayer-times.js and PrayerRegion.java (qa/unit/prayer-regions.cjs).
    private static let rows = """
    UMM_AL_QURA - 4 18.5 -90 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Riyadh,Asia/Aden,Africa/Addis_Ababa,Africa/Asmara,Africa/Djibouti,Africa/Mogadishu
    DUBAI - 16 18.2 18.2 0,-3,3,3,3,0 0,0,0,0,0,0 Asia/Dubai
    KUWAIT - 9 18 17.5 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Kuwait
    QATAR - 10 18 -90 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Qatar,Asia/Bahrain
    KARACHI OM 1 18 18 0,0,6,6,5,0 0,0,6,6,5,0 Asia/Muscat
    MUSLIM_WORLD_LEAGUE IQ 3 18 17 0,0,5,4,3,0 0,0,5,4,3,0 Asia/Baghdad
    MUSLIM_WORLD_LEAGUE JO 23 18 18 0,0,0,0,5,0 0,0,0,0,0,0 Asia/Amman,Asia/Hebron,Asia/Gaza,Asia/Jerusalem,Asia/Damascus,Asia/Beirut
    MUSLIM_WORLD_LEAGUE TR 13 18 17 0,-7,5,4,7,0 0,0,0,0,0,0 Europe/Istanbul,Asia/Istanbul,Asia/Nicosia,Asia/Famagusta
    MUSLIM_WORLD_LEAGUE IR 7 17.7 14 0,0,0,0,17,0 0,0,0,0,0,0 Asia/Tehran
    EGYPTIAN - 5 19.5 17.5 0,0,1,0,0,0 0,0,0,0,0,0 Africa/Cairo,Africa/Khartoum
    MUSLIM_WORLD_LEAGUE TN 18 18 18 0,0,7,0,0,0 0,0,7,0,0,0 Africa/Tunis
    MUSLIM_WORLD_LEAGUE TN 18 18 18 0,0,1,0,0,0 0,0,0,0,0,0 Africa/Tripoli
    MUSLIM_WORLD_LEAGUE DZ 19 18 17 0,0,0,0,3,0 0,0,0,0,3,0 Africa/Algiers
    MUSLIM_WORLD_LEAGUE MA 21 19 17 0,0,5,0,5,0 0,0,0,0,0,0 Africa/Casablanca,Africa/El_Aaiun
    MUSLIM_WORLD_LEAGUE PT 22 18 -77 0,0,5,0,3,3 0,0,0,0,0,0 Europe/Lisbon,Atlantic/Madeira
    MUSLIM_WORLD_LEAGUE RU 14 16 15 0,0,1,0,0,0 0,0,0,0,0,0 Europe/Moscow,Europe/Kaliningrad,Europe/Samara,Europe/Volgograd,Europe/Kirov,Europe/Saratov,Europe/Astrakhan,Europe/Ulyanovsk,Asia/Yekaterinburg,Asia/Omsk,Asia/Novosibirsk
    KARACHI - 1 18 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Karachi,Asia/Dhaka,Asia/Kolkata,Asia/Calcutta,Asia/Kabul,Asia/Kathmandu,Asia/Colombo
    SINGAPORE ID 20 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Jakarta,Asia/Pontianak,Asia/Makassar,Asia/Jayapura
    SINGAPORE MY 17 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Kuala_Lumpur,Asia/Kuching
    SINGAPORE - 11 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Singapore,Asia/Brunei
    NORTH_AMERICA - 2 15 15 0,0,1,0,0,0 0,0,0,0,0,0 America/*
    MUSLIM_WORLD_LEAGUE - 3 18 17 0,0,5,0,3,0 0,0,5,0,3,0 Europe/*
    MUSLIM_WORLD_LEAGUE - 3 18 17 0,0,1,0,0,0 0,0,1,0,0,0 *
    """

    struct Region {
        let method: String, id: Int, fajr: Double, isha: Double, add: [Int], online: [Int], zones: [String]

        init?(_ row: String) {
            let c = row.split(separator: " ").map(String.init)
            guard c.count == 8, let id = Int(c[2]), let fajr = Double(c[3]), let isha = Double(c[4]) else { return nil }
            method = c[0]
            self.id = id
            self.fajr = fajr
            self.isha = isha
            add = c[5].split(separator: ",").compactMap { Int($0) }
            online = c[6].split(separator: ",").compactMap { Int($0) }
            zones = c[7].split(separator: ",").map(String.init)
            guard add.count == 6, online.count == 6 else { return nil }
        }

        func holds(_ zone: String) -> Bool {
            zones.contains { $0.hasSuffix("*") ? zone.hasPrefix(String($0.dropLast())) : $0 == zone }
        }
    }

    private static let regions: [Region] = rows.split(separator: "\n").compactMap { Region(String($0)) }

    static func region(_ zone: String) -> Region { regions.first { $0.holds(zone) } ?? regions[regions.count - 1] }

    static func automatic(_ settings: PrayerSettings) -> Bool {
        (settings.json["autoMethod"] as? Bool) == true || settings.string("method") == "AUTO"
    }

    static func method(zone: String) -> String { region(zone).method }
}

/// adhan.min.js inside JavaScriptCore. Thread-safe through a serial queue.
final class PrayerAstronomy {
    static let shared = PrayerAstronomy()

    private let queue = DispatchQueue(label: "mushafi.prayer.astronomy")
    private var context: JSContext?
    private var function: JSValue?

    private static let methodNames = [
        "UMM_AL_QURA": "UmmAlQura", "MUSLIM_WORLD_LEAGUE": "MuslimWorldLeague", "EGYPTIAN": "Egyptian",
        "KARACHI": "Karachi", "DUBAI": "Dubai", "KUWAIT": "Kuwait", "QATAR": "Qatar",
        "SINGAPORE": "Singapore", "NORTH_AMERICA": "NorthAmerica",
    ]

    private static let helper = """
    var mushafiPrayerTimes = function (lat, lon, y, m, d, method, madhab, adj, region) {
      var params = region.length ? new adhan.CalculationParameters('Other', region[0], Math.max(0, region[1]), Math.max(0, -region[1])) : adhan.CalculationMethod[method]();
      if (region.length) { ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (k, i) { params.methodAdjustments[k] = region[i + 2]; }); }
      params.highLatitudeRule = adhan.HighLatitudeRule.TwilightAngle;
      params.madhab = madhab === 'HANAFI' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
      for (var k in adj) { params.adjustments[k] = adj[k]; }
      var t = new adhan.PrayerTimes(new adhan.Coordinates(lat, lon), new Date(y, m - 1, d, 12), params);
      return [+t.fajr, +t.sunrise, +t.dhuhr, +t.asr, +t.maghrib, +t.isha];
    };
    """

    private init() {}

    private func prepare() -> JSValue? {
        if let function { return function }
        guard let url = SharedResources.url("adhan.min", "js"),
              let source = try? String(contentsOf: url, encoding: .utf8),
              let context = JSContext() else { return nil }
        context.evaluateScript(source)
        context.evaluateScript(Self.helper)
        self.context = context
        function = context.objectForKeyedSubscript("mushafiPrayerTimes")
        return function
    }

    /// Returns [fajr, sunrise, dhuhr, asr, maghrib, isha] in epoch milliseconds.
    func times(latitude: Double, longitude: Double, year: Int, month: Int, day: Int,
               method: String, madhab: String, adjustments: [String: Int], region: PrayerRegion.Region?) -> [Double]? {
        queue.sync {
            guard let fn = prepare(), let name = Self.methodNames[method] else { return nil }
            let own: [Double] = region.map { [$0.fajr, $0.isha] + $0.add.map(Double.init) } ?? []
            let result = fn.call(withArguments: [latitude, longitude, year, month, day, name, madhab, adjustments, own])
            guard let values = result?.toArray() as? [NSNumber], values.count == 6 else { return nil }
            let doubles = values.map { $0.doubleValue }
            return doubles.allSatisfy({ $0.isFinite }) ? doubles : nil
        }
    }
}

/// PrayerCalculator.java.
enum PrayerCalculator {
    static let minute: Int64 = 60_000
    static let dayKeys = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]

    struct Day {
        let year: Int, month: Int, day: Int
        var key: String { String(format: "%04ld-%02ld-%02ld", year, month, day) }
    }

    static func day(_ settings: PrayerSettings, now: Date, add: Int) -> Day {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = settings.timezone
        let shifted = calendar.date(byAdding: .day, value: add, to: now) ?? now
        let c = calendar.dateComponents([.year, .month, .day], from: shifted)
        return Day(year: c.year ?? 2000, month: c.month ?? 1, day: c.day ?? 1)
    }

    /// Umm al-Qura month 9, evaluated at noon UTC of the civil date (same as the web UI).
    static func isRamadan(_ day: Day) -> Bool {
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(identifier: "UTC")!
        guard let date = utc.date(from: DateComponents(year: day.year, month: day.month, day: day.day, hour: 12)) else { return false }
        var hijri = Calendar(identifier: .islamicUmmAlQura)
        hijri.timeZone = TimeZone(identifier: "UTC")!
        return hijri.component(.month, from: date) == 9
    }

    static func calculate(_ settings: PrayerSettings, _ day: Day) throws -> [String: Any] {
        if let remote = PrayerSource.day(settings, day) { return remote }
        let method = PrayerRegion.method(settings)
        var adjustments: [String: Int] = [:]
        for key in ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] { adjustments[key] = settings.offset(key) }
        let mode = settings.string("ramadan")
        let extra = mode == "on" || (mode == "auto" && isRamadan(day))
        if method == "UMM_AL_QURA" && extra { adjustments["isha", default: 0] += 30 }
        guard let times = PrayerAstronomy.shared.times(latitude: settings.latitude, longitude: settings.longitude,
                                                       year: day.year, month: day.month, day: day.day,
                                                       method: method, madhab: settings.string("asr"),
                                                       adjustments: adjustments,
                                                       region: PrayerRegion.automatic(settings) ? PrayerRegion.region(settings.string("timezone")) : nil) else {
            throw PrayerError.invalid("No valid ordered solar times for these coordinates/date")
        }
        var result: [String: Any] = ["date": day.key, "ramadanAdjustment": extra && method == "UMM_AL_QURA"]
        var previous: Int64 = 0
        for (i, key) in dayKeys.enumerated() {
            let value = Int64(times[i])
            guard value > previous else { throw PrayerError.invalid("No valid ordered solar times for these coordinates/date") }
            previous = value
            result[key] = value
        }
        try PrayerSource.apply(settings, day, &result)
        result["duha"] = (result["sunrise"] as! Int64) + Int64(settings.int("duhaOffset")) * minute
        result["duhaEnd"] = (result["dhuhr"] as! Int64) - Int64(settings.int("zawalOffset")) * minute
        return result
    }

    static func snapshot(_ settings: PrayerSettings, now: Date) throws -> [String: Any] {
        var days: [[String: Any]] = []
        for n in -1...2 { days.append(try calculate(settings, day(settings, now: now, add: n))) }
        return ["now": Int64(now.timeIntervalSince1970 * 1000), "settings": settings.json, "days": days]
    }
}

/// PrayerRemoteSource.java: validated AlAdhan monthly cache. Calculations never block on the network.
enum PrayerSource {
    private static let cacheKey = "prayer.sourceCache"
    private static let remoteNames = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]
    private static var busy = false
    private static var attempted = Date.distantPast

    static var cache: [String: Any] {
        guard let text = AppGroup.string(cacheKey), let object = PrayerSettings.parse(text) else { return [:] }
        return object
    }

    private static func profile(_ s: PrayerSettings) -> String {
        (PrayerRegion.automatic(s) ? "AUTO:\(wantedId(s))" : s.string("method")) + "|" + s.string("asr") + "|" + s.string("timezone")
    }

    /// A table saved before AUTO named its method still serves where the service had picked the right one.
    private static func earlier(_ data: [String: Any], _ s: PrayerSettings) -> Bool {
        guard PrayerRegion.automatic(s),
              (data["profile"] as? String) == "AUTO|" + s.string("asr") + "|" + s.string("timezone"),
              let days = data["days"] as? [String: Any], !days.isEmpty else { return false }
        let wanted = wantedId(s)
        return days.values.allSatisfy { (($0 as? [String: Any])?["methodId"] as? Int) == wanted }
    }

    private static func matches(_ data: [String: Any], _ s: PrayerSettings) -> Bool {
        guard (s.json["onlineSource"] as? Bool) ?? true, profile(s) == (data["profile"] as? String) || earlier(data, s) else { return false }
        let lat = s.latitude, lon = s.longitude
        let a = (lat - ((data["latitude"] as? Double) ?? 999)) * .pi / 180
        let b = (lon - ((data["longitude"] as? Double) ?? 999)) * .pi / 180
        let km = sqrt(a * a + pow(b * cos(lat * .pi / 180), 2)) * 6371
        return km <= 5   // a small move of the automatic location keeps the same saved table
    }

    /// AUTO asks for the method of the country itself; without one the service takes the authority nearest on the map.
    private static func wantedId(_ s: PrayerSettings) -> Int {
        PrayerRegion.automatic(s) ? PrayerRegion.region(s.string("timezone")).id : methodId(s.string("method"))
    }

    private static func methodId(_ method: String) -> Int {
        switch method {
        case "UMM_AL_QURA": return 4
        case "EGYPTIAN": return 5
        case "KARACHI": return 1
        case "DUBAI": return 16
        case "KUWAIT": return 9
        case "QATAR": return 10
        case "SINGAPORE": return 11
        case "NORTH_AMERICA": return 2
        default: return 3
        }
    }

    static func day(_ settings: PrayerSettings, _ day: PrayerCalculator.Day) -> [String: Any]? {
        var result: [String: Any] = ["date": day.key]
        guard (try? apply(settings, day, &result)) != nil, (result["source"] as? String) == "aladhan" else { return nil }
        result["duha"] = (result["sunrise"] as! Int64) + Int64(settings.int("duhaOffset")) * PrayerCalculator.minute
        result["duhaEnd"] = (result["dhuhr"] as! Int64) - Int64(settings.int("zawalOffset")) * PrayerCalculator.minute
        return result
    }

    static func apply(_ settings: PrayerSettings, _ day: PrayerCalculator.Day, _ result: inout [String: Any]) throws {
        let current = cache
        result["source"] = "offline"
        result["sourceMethod"] = PrayerRegion.method(settings)
        guard matches(current, settings),
              let days = current["days"] as? [String: Any],
              let row = days[day.key] as? [String: Any] else { return }
        let method = (row["methodId"] as? Int) ?? 0
        var extra = false
        var values: [String: Int64] = [:]
        let own = PrayerRegion.automatic(settings) ? PrayerRegion.region(settings.string("timezone")).online : [0, 0, 0, 0, 0, 0]
        for (i, key) in PrayerCalculator.dayKeys.enumerated() {
            guard var at = (row[key] as? NSNumber)?.int64Value else { return }
            if key == "isha" && method == 4, let maghrib = (row["maghrib"] as? NSNumber)?.int64Value {
                let mode = settings.string("ramadan")
                extra = mode == "on" || (mode == "auto" && at - maghrib >= 110 * PrayerCalculator.minute)
                if mode != "auto" { at = maghrib + (extra ? 120 : 90) * PrayerCalculator.minute }
            }
            values[key] = at + Int64(settings.offset(key) + own[i]) * PrayerCalculator.minute
        }
        var previous: Int64 = 0
        for key in PrayerCalculator.dayKeys {
            guard let at = values[key], at > previous else { throw PrayerError.invalid("unordered source times") }
            previous = at
        }
        for (key, value) in values { result[key] = value }
        result["ramadanAdjustment"] = extra
        result["source"] = "aladhan"
        result["sourceMethod"] = (row["methodName"] as? String) ?? ""
        result["sourceMethodId"] = method
        result["sourceUpdated"] = (current["fetchedAt"] as? NSNumber)?.int64Value ?? 0
    }

    /// True when the saved table holds every day from yesterday to `ahead` days from now.
    private static func covers(_ data: [String: Any], _ settings: PrayerSettings, _ now: Date, _ ahead: Int) -> Bool {
        guard let days = data["days"] as? [String: Any] else { return false }
        for n in -1...ahead where days[PrayerCalculator.day(settings, now: now, add: n).key] == nil { return false }
        return true
    }

    /// The AlAdhan times are downloaded once for a whole year (this month + 11) and saved on the phone.
    /// Every device on the same settings reads the same saved table, so times never shift between
    /// scheduling and delivery. A new download happens only when the location / method / Asr school /
    /// time zone changes, or when fewer than 40 saved days remain (about once a year).
    static func refresh(_ settings: PrayerSettings, completion: ((Bool) -> Void)? = nil) {
        guard (settings.json["confirmed"] as? Bool) == true, (settings.json["onlineSource"] as? Bool) ?? true else {
            completion?(false); return
        }
        let now = Date()
        let saved = cache
        let same = matches(saved, settings)
        if same && covers(saved, settings, now, 40) { completion?(false); return }
        // Missing the coming days: retry soon; only the far end of the year missing: retry every 6 hours.
        let urgent = !same || !covers(saved, settings, now, 2)
        guard !busy, now.timeIntervalSince(attempted) >= (urgent ? 30 : 6 * 3600) else { completion?(false); return }
        busy = true
        attempted = now

        var months: [String] = []
        let first = PrayerCalculator.day(settings, now: now, add: -1)
        months.append("\(first.year)/\(first.month)")
        let today = PrayerCalculator.day(settings, now: now, add: 0)
        for i in 0..<12 {
            let index = today.month - 1 + i
            let month = "\(today.year + index / 12)/\(index % 12 + 1)"
            if !months.contains(month) { months.append(month) }
        }
        let requested = settings
        let previous: [String: Any]? = same ? saved : nil
        DispatchQueue.global(qos: .utility).async {
            var rows: [String: Any] = (previous?["days"] as? [String: Any]) ?? [:]
            var changed = false
            var query = "latitude=\(requested.latitude)&longitude=\(requested.longitude)&school=\(requested.string("asr") == "HANAFI" ? 1 : 0)"
            query += "&timezonestring=" + (requested.string("timezone").addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")
            query += "&method=\(wantedId(requested))"
            for month in months {
                let parts = month.split(separator: "/").compactMap { Int($0) }
                guard parts.count == 2 else { break }
                let prefix = String(format: "%04ld-%02ld-", parts[0], parts[1])
                if previous != nil, rows[prefix + "01"] != nil, rows[prefix + "28"] != nil { continue }   // already saved
                guard let url = URL(string: "https://api.aladhan.com/v1/calendar/\(month)?\(query)&iso8601=true"),
                      let payload = fetch(url),
                      let parsed = try? parseCalendar(payload, requested, month) else { break }
                rows.merge(parsed) { _, new in new }
                changed = true
            }
            // Drop days older than last month so the table stays about one year long.
            let cutoff = PrayerCalculator.day(requested, now: Date(), add: -35).key
            for key in rows.keys where key < cutoff { rows[key] = nil; changed = true }
            var updated = false
            if changed, !rows.isEmpty {
                let result: [String: Any] = [
                    "profile": profile(requested),
                    "latitude": (previous?["latitude"] as? Double) ?? requested.latitude,
                    "longitude": (previous?["longitude"] as? Double) ?? requested.longitude,
                    "fetchedAt": Int64(Date().timeIntervalSince1970 * 1000), "days": rows,
                ]
                if matches(result, PrayerSettings.load()) {
                    AppGroup.set(PrayerSettings.serialize(result), cacheKey)
                    updated = true
                }
            }
            DispatchQueue.main.async {
                busy = false
                completion?(updated)
            }
        }
    }

    private static func fetch(_ url: URL) -> [String: Any]? {
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("Mushafi-Prayer/1", forHTTPHeaderField: "User-Agent")
        let semaphore = DispatchSemaphore(value: 0)
        var output: [String: Any]?
        URLSession.shared.dataTask(with: request) { data, response, _ in
            if let http = response as? HTTPURLResponse, http.statusCode == 200, let data, data.count <= 524_288 {
                output = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            }
            semaphore.signal()
        }.resume()
        _ = semaphore.wait(timeout: .now() + 15)
        return output
    }

    static func parseCalendar(_ payload: [String: Any], _ requested: PrayerSettings, _ month: String) throws -> [String: Any] {
        let target = month.split(separator: "/").compactMap { Int($0) }
        guard target.count == 2, (1...12).contains(target[1]) else { throw PrayerError.invalid("month") }
        let year = target[0], number = target[1]
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(identifier: "UTC")!
        guard let first = utc.date(from: DateComponents(year: year, month: number, day: 1)),
              let length = utc.range(of: .day, in: .month, for: first)?.count,
              (payload["code"] as? Int) == 200,
              let data = payload["data"] as? [[String: Any]], data.count == length else { throw PrayerError.invalid("calendar") }
        let school = requested.string("asr") == "HANAFI" ? "HANAFI" : "STANDARD"
        let prefix = String(format: "%04ld-%02ld-", year, number)
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        var rows: [String: Any] = [:]
        for entry in data {
            guard let meta = entry["meta"] as? [String: Any],
                  let method = meta["method"] as? [String: Any],
                  let times = entry["timings"] as? [String: Any],
                  let gregorian = (entry["date"] as? [String: Any])?["gregorian"] as? [String: Any],
                  let raw = gregorian["date"] as? String,
                  raw.range(of: "^[0-9]{2}-[0-9]{2}-[0-9]{4}$", options: .regularExpression) != nil else { throw PrayerError.invalid("date") }
            let parts = raw.split(separator: "-").map(String.init)
            let key = parts[2] + "-" + parts[1] + "-" + parts[0]
            guard key.hasPrefix(prefix), rows[key] == nil else { throw PrayerError.invalid("duplicate date") }
            guard let mLat = (meta["latitude"] as? NSNumber)?.doubleValue, let mLon = (meta["longitude"] as? NSNumber)?.doubleValue,
                  abs(mLat - requested.latitude) <= 0.001, abs(mLon - requested.longitude) <= 0.001 else { throw PrayerError.invalid("coordinates") }
            guard let zone = meta["timezone"] as? String, let tz = TimeZone(identifier: zone),
                  zone == requested.string("timezone") || tz.secondsFromGMT() == requested.timezone.secondsFromGMT() else { throw PrayerError.invalid("zone") }
            guard (meta["school"] as? String) == school else { throw PrayerError.invalid("school") }
            guard let id = method["id"] as? Int, (0...99).contains(id),
                  id == wantedId(requested) else { throw PrayerError.invalid("method") }
            var row: [String: Any] = [:]
            var previous: Int64 = 0
            for (j, name) in remoteNames.enumerated() {
                guard let clock = times[name] as? String, clock.hasPrefix(key + "T"), let date = iso.date(from: clock) else { throw PrayerError.invalid("time") }
                var at = Int64(date.timeIntervalSince1970 * 1000)
                if j == remoteNames.count - 1 && at <= previous { at += 86_400_000 }
                guard at > previous else { throw PrayerError.invalid("unordered") }
                previous = at
                row[PrayerCalculator.dayKeys[j]] = at
            }
            guard let name = method["name"] as? String, !name.isEmpty, name.count <= 200 else { throw PrayerError.invalid("method name") }
            row["methodId"] = id
            row["methodName"] = name
            rows[key] = row
        }
        return rows
    }
}
