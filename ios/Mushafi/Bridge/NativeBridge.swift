import UIKit
import WebKit
import CoreLocation
import StoreKit

/// iOS implementation of the Android `AndroidReader` JavaScript interface.
///
/// Only the methods listed in `syncMethods` / `asyncMethods` are exposed to the page; the
/// shared web code checks each one before use, so anything not ported keeps its existing
/// fallback. Method names and argument order match MainActivity.java exactly.
final class NativeBridge: NSObject, WKScriptMessageHandler {

    /// Methods that return a value to JavaScript.
    static var syncMethods: [String] {
        var list = [
            "appWindowInsets", "isSystemDark", "getUiLanguage",
            "prayerSnapshot", "savePrayerSettings", "setManualPlace", "syncDeviceState",
            "consumePrayerOpen", "consumeWidgetDaily", "consumeSurahOpen",
            "surahSnapshot", "surahDownloadedList",
            "initializeDailyReminderConsent", "setDailyReminderConsent", "dailyReminderKinds", "setDailyReminderKind", "setHijriOffset", "consumeFridayReminder", "consumeDailyReminderOpen",
            "saveKhatmaPlan", "khatmaStatus", "consumeKhatmaOpen",
            "automaticLocationSnapshot", "booksSaved", "fajrSave", "fajrStatus", "fajrConsumeLaunch", "setPrayerMute", "wakeStatus", "wakeConsumeLink", "hajjStepStatus", "radioSnapshot", "ehsanConsumeReturn", "ehsanConsumeReturnKind",
            "tajweedState", "ayahFinderAvailable",
        ]
        if CloudSync.isAvailable { list += ["cloudSnapshot", "cloudMatchesAck"] }
        if LiveActivityCenter.available { list += ["liveActivityStatus", "liveSetPrayer", "liveSetIftar", "liveTasbeehConsume"] }
        #if MUSHAFI_INTERNAL
        list += ["launchMinimum"]   // internal test builds only: the launch curtain's minimum, in ms
        list += ["perfDeviceInfo"]  // internal test builds only: More › «اختبار سلاسة الواجهة»
        list += ["diagState", "perfMemory"]  // internal test builds only: «تشخيص iOS» (Diagnostics.swift)
        #endif
        return list
    }

    /// Fire-and-forget methods; results come back through `window.on…` callbacks.
    static var asyncMethods: [String] {
        var list = [
            "startupReady", "startupFailed", "setLaunchWelcomed", "setAppTheme", "setStatusInk", "setUiLanguage", "setReading", "setStoryReading",
            "haptic", "copyText", "shareText", "setKeepAwakeReading",
            "openSourceUrl", "openWeatherReference", "openRecitationReference", "openSupportPage", "contactDeveloper", "openEhsanDonation",
            "exportAppBackup", "importAppBackup",
            "requestPrayerLocation", "requestQiblaLocation", "cancelPrayerLocation", "openLocationSettings",
            "startQibla", "startQiblaHeading", "stopQibla", "requestHomeWeather",
            "requestPrayerNotifications", "openPrayerSystemSettings", "previewPrayerVoice", "stopPrayerVoice",
            "testPrayerNotification", "openWidgets", "openLiveBroadcast",
            "openBook", "deleteBook", "reverseGeocode", "wakeRegister", "wakeCreateInvite", "wakeAcceptInvite", "wakePeers", "wakeRemovePeer", "wakeRing", "wakeCancel", "fajrKeepAwake", "fajrStopAlarm", "fajrRequestPermissions",
            "requestAppReview", "openAppReview", "surahDownload", "surahDownloadCancel", "surahDownloadDelete",
            "hajjStepPermission", "hajjStepsBegin", "hajjStepsEnd", "hajjStepsQuery", "hajjShareFile", "hajjSaveFile",
            "studioExport", "studioCancel", "studioImage", "studioShare", "studioGallery", "studioDelete",
            "surahPlay", "surahPlaySession", "surahSetMode", "surahPause", "surahResume", "surahStop", "surahSkip", "surahSeek",
            "radioPlay", "radioStop",
            "tajweedDownload", "tajweedCancel", "tajweedDelete",
            "ayahFinderStart", "ayahFinderDownload", "ayahFinderStop", "ayahFinderCancel", "ayahFinderSettings",
        ]
        if LiveActivityCenter.available { list += ["liveTasbeehStart", "liveTasbeehStop"] }
        #if MUSHAFI_INTERNAL
        list += ["setLaunchMinimum", "perfMeterStart", "perfMeterStop", "diagSet", "diagReset"]
        #endif
        if CloudSync.isAvailable {
            list += ["cloudSignIn", "cloudSignInApple", "cloudSignOut", "cloudPush", "cloudRetry", "cloudResolve",
                     "cloudDeleteAccount", "cloudDeletionAcknowledged", "challengeRequest"]
        }
        return list
    }

    weak var shell: WebShellViewController? {
        didSet { CloudSync.shared.presenter = shell; HajjNative.shared.presenter = shell }
    }

    private let location = LocationService()
    private let compass = CompassService()
    private let backups = BackupDocuments()
    private let prayer = PrayerService.shared
    private let surah = SurahPlayer.shared
    private var reading = false
    private var storyReading = false
    private var keepAwakeReading = true

    override init() {
        super.init()
        location.onResult = { [weak self] forQibla, payload in
            self?.shell?.callback(forQibla ? "onQiblaLocation" : "onPrayerLocation", payload)
        }
        AutomaticLocation.shared.onChange = { [weak self] in self?.shell?.callback("onAutomaticLocationChanged") }
        compass.onUpdate = { [weak self] payload in
            #if MUSHAFI_INTERNAL
            Diagnostics.shared.count("compass.update")
            #endif
            self?.shell?.callback("onNativeQibla", payload)
        }
        backups.onMessage = { [weak self] ok, message in self?.fileMessage(ok, message) }
        backups.onLoaded = { [weak self] text in self?.shell?.callback("onMushafiBackupLoaded", text) }
        prayer.onChange = { [weak self] in self?.shell?.callback("onPrayerNativeChanged") }
        prayer.onPreview = { [weak self] playing in self?.shell?.callback("onPrayerPreview", playing) }
        surah.onState = { [weak self] json in self?.shell?.callbackRaw("onNativeSurah", json) }
        RadioPlayer.shared.onState = { [weak self] json in self?.shell?.callbackRaw("onNativeRadio", json) }
        SurahDownloads.shared.emit = { [weak self] json in self?.shell?.callbackRaw("onSurahDownload", json) }
        CloudSync.shared.onState = { [weak self] json in self?.shell?.callbackRaw("onNativeCloud", json) }
        WakeClient.shared.onEvent = { [weak self] name, json in self?.shell?.callbackRaw(name, json) }
        HajjNative.shared.emit = { [weak self] name, json in self?.shell?.callbackRaw(name, json) }
        AyahFinder.shared.emit = { [weak self] json in self?.shell?.callbackRaw("onAyahFinder", json) }
        MushafTajweed.shared.emit = { [weak self] json in self?.shell?.callbackRaw("onMushafTajweed", json) }
        ChallengeClient.shared.onReply = { [weak self] payload in self?.shell?.callback("onChallengeResponse", payload) }
    }

    // MARK: - Entry points

    /// Async channel: `webkit.messageHandlers.mushafi.postMessage(JSON)`.
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              Self.isTrusted(message.frameInfo.securityOrigin),
              let text = message.body as? String,
              let call = Self.decode(text),
              Self.asyncMethods.contains(call.method) else { return }
        perform(call.method, call.args)
    }

    /// Sync channel: `window.prompt(marker, JSON)`; returns `{"v": value}` as JSON.
    func handleSync(_ text: String, from frame: WKFrameInfo) -> String? {
        guard frame.isMainFrame, Self.isTrusted(frame.securityOrigin),
              let call = Self.decode(text), Self.syncMethods.contains(call.method) else { return nil }
        let a = call.args
        let value: Any
        switch call.method {
        case "appWindowInsets": value = shell?.windowInsetsJSON ?? "{\"top\":0,\"bottom\":0,\"density\":1}"
        case "isSystemDark": value = shell?.isSystemDark ?? false
        case "getUiLanguage": value = UiLanguage.device
        case "prayerSnapshot": value = prayer.snapshotJSON()
        case "automaticLocationSnapshot": value = AutomaticLocation.shared.status()
        case "booksSaved": value = BookStore.json()
        case "setManualPlace":
            value = a.string(0).map({ AutomaticLocation.shared.setManual($0) }) == true ? prayer.snapshotJSON()
                : "{\"error\":\"تعذر حفظ الإعدادات؛ راجع القيم والموقع والمنطقة الزمنية\"}"
        case "savePrayerSettings": value = prayer.save(a.string(0))
        case "syncDeviceState": value = prayer.syncDeviceState(a.string(0))
        case "consumePrayerOpen": value = AppRouter.shared.consume("prayer")
        case "consumeWidgetDaily":
            value = AppRouter.shared.consume("daily-dhikr") ? "dhikr" : (AppRouter.shared.consume("daily-verse") ? "quran" : "")
        case "consumeSurahOpen": value = AppRouter.shared.consume("surah")
        case "initializeDailyReminderConsent": value = ReminderService.shared.initializeConsent()
        case "setDailyReminderConsent": value = ReminderService.shared.setConsent(a.bool(0))
        case "dailyReminderKinds": value = ReminderService.shared.kinds()
        case "setHijriOffset": value = ReminderService.shared.setHijriOffset(a.int(0))
        case "setDailyReminderKind": value = ReminderService.shared.setKind(a.string(0), a.bool(1))
        case "consumeFridayReminder": value = ReminderService.shared.consumeFriday()
        case "consumeDailyReminderOpen": value = ReminderService.shared.consumeDailyOpen()
        case "saveKhatmaPlan": value = ReminderService.shared.saveKhatma(a.string(0) ?? "")
        case "khatmaStatus": value = ReminderService.shared.khatmaStatus()
        case "consumeKhatmaOpen": value = ReminderService.shared.consumeKhatmaOpen()
        case "surahSnapshot": value = surah.snapshot
        case "surahDownloadedList": value = SurahDownloads.shared.list()
        case "setPrayerMute": value = PrayerMute.save(a.string(0))
        case "fajrSave": value = FajrCompanion.shared.save(a.string(0))
        case "fajrStatus": value = FajrCompanion.shared.status()
        case "fajrConsumeLaunch": value = FajrCompanion.shared.consumeLaunch()
        case "wakeStatus": value = WakeClient.shared.status()
        case "wakeConsumeLink": value = WakeClient.shared.consumeLink()
        case "ehsanConsumeReturn": value = ExternalLinks.consumeEhsanReturn()
        case "ehsanConsumeReturnKind": value = ExternalLinks.consumeEhsanReturnKind()
        case "hajjStepStatus": value = HajjNative.shared.status()
        case "radioSnapshot": value = RadioPlayer.shared.snapshot
        case "tajweedState": value = MushafTajweed.shared.state()
        case "ayahFinderAvailable": value = AyahFinder.available
        case "cloudSnapshot": value = CloudSync.shared.snapshotJSON()
        case "cloudMatchesAck": value = CloudSync.shared.matchesAck(a.string(0))
        case "liveActivityStatus": value = LiveActivityCenter.shared.statusJSON()
        case "liveSetPrayer": value = LiveActivityCenter.shared.setPrayer(a.bool(0))
        case "liveSetIftar": value = LiveActivityCenter.shared.setIftar(a.bool(0))
        case "liveTasbeehConsume": value = LiveActivityCenter.shared.tasbeehConsume()
        #if MUSHAFI_INTERNAL
        case "launchMinimum": value = Int((LaunchCurtain.savedMinimum ?? LaunchCurtain.duration) * 1000)
        case "perfDeviceInfo": value = PerfMeter.deviceInfoJSON()
        case "diagState": value = Diagnostics.shared.stateJSON()
        case "perfMemory": value = Diagnostics.memoryJSON()
        #endif
        default: return nil
        }
        guard let data = try? JSONSerialization.data(withJSONObject: ["v": value]) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func isTrusted(_ origin: WKSecurityOrigin) -> Bool {
        origin.protocol == AssetSchemeHandler.scheme && origin.host == AssetSchemeHandler.host && origin.port == 0
    }

    // MARK: - Dispatch

    private func perform(_ method: String, _ a: Args) {
        switch method {
        // Shell
        case "startupReady": shell?.pageReady()
        case "startupFailed": shell?.startupFailed(a.string(0) ?? "")
        #if MUSHAFI_INTERNAL
        case "setLaunchMinimum": LaunchCurtain.saveMinimum(milliseconds: a.double(0) ?? 0)
        case "perfMeterStart":
            PerfMeter.shared.onResult = { [weak self] json in self?.shell?.callbackRaw("onPerfMeter", json) }
            PerfMeter.shared.start(seconds: a.double(0) ?? 30)
        case "perfMeterStop": PerfMeter.shared.stop()
        case "diagSet": Diagnostics.shared.set(a.string(0) ?? "", a.bool(1))
        case "diagReset": Diagnostics.shared.resetCounters()
        #endif
        case "liveTasbeehStart": LiveActivityCenter.shared.tasbeehStart(a.string(0))
        case "liveTasbeehStop": LiveActivityCenter.shared.tasbeehStop()
        case "setLaunchWelcomed": LaunchCurtain.setWelcomed(a.bool(0))
        case "setStatusInk": shell?.darkSky = a.bool(0)
        case "setAppTheme": shell?.applyTheme(dark: a.bool(0))
        case "setUiLanguage": if let code = a.string(0) { UiLanguage.save(code); prayer.schedule(); ReminderService.shared.schedule(); FajrCompanion.shared.schedule() }
        case "setReading": reading = a.bool(0); updateIdleTimer(); shell?.readingMode = reading
        case "setStoryReading": storyReading = a.bool(0); updateIdleTimer()
        case "setKeepAwakeReading": keepAwakeReading = a.bool(0); updateIdleTimer()
        case "haptic":
            switch a.int(0) ?? 0 {
            case 3: UINotificationFeedbackGenerator().notificationOccurred(.success)
            case 2:
                let g = UIImpactFeedbackGenerator(style: .heavy); g.impactOccurred()
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.11) { g.impactOccurred() }
            default:
                let style: UIImpactFeedbackGenerator.FeedbackStyle = a.int(0) == 1 ? .medium : .light
                UIImpactFeedbackGenerator(style: style).impactOccurred()
            }
        case "copyText": if let text = a.string(0), text.count <= 200_000 { UIPasteboard.general.string = text }
        case "shareText": if let text = a.string(0), text.count <= 200_000 { shell?.share(text) }

        // App Store rating: the system prompt (Apple decides when it shows), or the review page
        case "requestAppReview":
            if let scene = shell?.view.window?.windowScene { SKStoreReviewController.requestReview(in: scene) }
        case "openAppReview":
            if let url = URL(string: "itms-apps://apps.apple.com/app/id6832528924?action=write-review") {
                UIApplication.shared.open(url, options: [:]) { ok in
                    if !ok, let web = URL(string: "https://apps.apple.com/app/id6832528924?action=write-review") { UIApplication.shared.open(web) }
                }
            }

        // مصحف التجويد
        case "tajweedDownload": MushafTajweed.shared.download()
        case "tajweedCancel": MushafTajweed.shared.cancel()
        case "tajweedDelete": MushafTajweed.shared.delete()

        // اكتشف الآية
        case "ayahFinderStart": AyahFinder.shared.start()
        case "ayahFinderDownload": AyahFinder.shared.download()
        case "ayahFinderStop": AyahFinder.shared.stop()
        case "ayahFinderSettings": ExternalLinks.openAppSettings()
        case "ayahFinderCancel": AyahFinder.shared.cancel()

        // Hajj & Umrah
        case "hajjStepPermission": HajjNative.shared.requestPermission()
        case "hajjStepsBegin": HajjNative.shared.begin()
        case "hajjStepsEnd": HajjNative.shared.end()
        case "hajjStepsQuery": HajjNative.shared.query()
        case "hajjShareFile", "hajjSaveFile": HajjNative.shared.share(a.string(0), mime: a.string(1), name: a.string(2))

        // استديو مصحفي
        case "studioExport": StudioExport.shared.export(a.string(0) ?? "")
        case "studioCancel": StudioExport.shared.cancel()
        case "studioImage": StudioExport.shared.image(a.string(0) ?? "", a.string(1) ?? "")
        case "studioShare": StudioExport.shared.share(a.string(0) ?? "")
        case "studioGallery": StudioExport.shared.gallery(a.string(0) ?? "")
        case "studioDelete": StudioExport.shared.delete(a.string(0) ?? "")

        // Links
        case "openSourceUrl": ExternalLinks.openSource(a.string(0))
        case "openWeatherReference": ExternalLinks.openWeatherReference(a.string(0))
        case "openRecitationReference": ExternalLinks.openRecitationReference(a.string(0))
        case "openSupportPage": ExternalLinks.openSupportPage(a.string(0))
        case "openEhsanDonation":
            ExternalLinks.openEhsanDonation(from: shell?.topPresenter) { [weak shell] in shell?.callbackRaw("ehsanCheckReturn", "") }
        case "contactDeveloper": ExternalLinks.contactDeveloper(subject: a.string(0), body: a.string(1))
        case "openLiveBroadcast":
            if let city = a.string(0), LiveBroadcastViewController.cities.contains(city) {
                SurahPlayer.shared.pause()
                shell?.present(LiveBroadcastViewController(city: city, dark: a.bool(1)), animated: true)
            }

        // Files
        case "exportAppBackup": backups.presenter = shell; backups.export(a.string(0))
        case "importAppBackup": backups.presenter = shell; backups.importBackup()

        // Location, qibla, weather
        case "requestPrayerLocation": location.request(forQibla: false)
        case "requestQiblaLocation": location.request(forQibla: true)
        case "cancelPrayerLocation": location.cancel()
        case "openLocationSettings": ExternalLinks.openAppSettings()
        case "openBook": openBook(a.string(0))
        case "deleteBook": BookStore.delete(a.string(0)); shell?.callback("onBooksChanged")
        case "startQibla", "startQiblaHeading": compass.start(orientation: shell?.currentOrientation ?? .portrait)
        case "stopQibla": compass.stop()
        case "requestHomeWeather":
            guard let lat = a.double(0), let lon = a.double(1), let key = a.string(2),
                  key.range(of: "^[0-9.,+-]{1,48}$", options: .regularExpression) != nil else { return }
            WeatherService.load(latitude: lat, longitude: lon, key: key) { [weak self] payload in
                self?.shell?.callback("onHomeWeather", payload)
            }

        // Prayer notifications
        case "requestPrayerNotifications": prayer.requestPermission()
        case "openPrayerSystemSettings": PrayerService.openSettings()
        case "previewPrayerVoice": surah.pause(); prayer.previewVoice(a.string(0))
        case "stopPrayerVoice": prayer.stopPreview()
        case "testPrayerNotification": if let problem = prayer.testNotification() { fileMessage(false, problem) }
        case "openWidgets": shell?.showWidgetHelp()

        case "reverseGeocode":
            guard let lat = a.double(0), let lon = a.double(1), abs(lat) <= 90, abs(lon) <= 180,
                  let key = a.string(3), key.count <= 60 else { return }
            let language = (a.string(2) ?? "ar").range(of: "^[a-z]{2}$", options: .regularExpression) != nil ? a.string(2)! : "ar"
            CLGeocoder().reverseGeocodeLocation(CLLocation(latitude: lat, longitude: lon), preferredLocale: Locale(identifier: language)) { [weak self] marks, _ in
                let mark = marks?.first
                let name = mark?.locality ?? mark?.subAdministrativeArea ?? mark?.administrativeArea ?? ""
                self?.shell?.callback("onCityName", ["key": key, "name": name])
            }
        // صحبة الفجر
        case "wakeRegister": WakeClient.shared.register()
        case "wakeCreateInvite": WakeClient.shared.createInvite()
        case "wakeAcceptInvite": WakeClient.shared.acceptInvite(a.string(0))
        case "wakePeers": WakeClient.shared.peers()
        case "wakeRemovePeer": WakeClient.shared.removePeer(a.string(0))
        case "wakeRing": WakeClient.shared.ring(a.string(0), token: a.string(1))
        case "wakeCancel": WakeClient.shared.cancel(a.string(0))
        case "fajrKeepAwake": FajrCompanion.shared.keepAwake(a.bool(0)); updateIdleTimer()
        case "fajrStopAlarm": FajrCompanion.shared.stopAlarm()
        case "fajrRequestPermissions":
            if PrayerService.shared.notificationsAuthorized { PrayerService.openSettings() } else { prayer.requestPermission() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in self?.shell?.callback("onFajrPermissions", true) }

        // Full-surah recitation
        case "surahPlay": prayer.stopPreview(); surah.play(reader: a.int(0) ?? 7, chapter: a.int(1) ?? 1, verse: a.int(2) ?? 0)
        case "surahPlaySession":
            prayer.stopPreview()
            surah.play(reader: a.int(0) ?? 7, chapter: a.int(1) ?? 1, verse: a.int(2) ?? 0, mode: a.string(4))
        case "surahSetMode": if let mode = a.string(0), ["continuous", "random", "single"].contains(mode) { surah.setMode(mode) }
        case "radioPlay":
            if let id = a.string(0), let url = a.string(1) {
                RadioPlayer.shared.play(id: id, url: url, title: a.string(2) ?? "", place: a.string(3) ?? "")
            }
        case "radioStop": RadioPlayer.shared.stop()
        case "surahPause": surah.pause()
        case "surahResume": surah.resume()
        case "surahStop": surah.stop()
        case "surahDownload": SurahDownloads.shared.start(reader: a.int(0) ?? 7, chapter: a.int(1) ?? 1)
        case "surahDownloadCancel": SurahDownloads.shared.cancel()
        case "surahDownloadDelete": SurahDownloads.shared.delete(reader: a.int(0) ?? 7, chapter: a.int(1) ?? 1)
        case "surahSkip": surah.skip(a.int(0) ?? 0)
        case "surahSeek":
            if let position = a.int(0), position >= 0, let token = a.string(1), token.count <= 80 { surah.seek(position, token: token) }

        // Account & sync
        case "cloudSignIn": CloudSync.shared.signIn("google")
        case "cloudSignInApple": CloudSync.shared.signIn("apple")
        case "cloudSignOut": CloudSync.shared.signOut()
        case "cloudPush":
            CloudSync.shared.push(a.string(0), revision: Int64(a.double(1) ?? -1), owner: a.string(2), baseline: a.string(3))
        case "cloudRetry": CloudSync.shared.retry()
        case "cloudResolve": CloudSync.shared.resolve(local: a.bool(0), owner: a.string(1))
        case "cloudDeleteAccount": CloudSync.shared.deleteAccount()
        case "cloudDeletionAcknowledged": CloudSync.shared.acknowledgeDeletion()
        case "challengeRequest":
            ChallengeClient.shared.request(id: a.string(0), method: a.string(1), path: a.string(2), body: a.string(3))
        default:
            break
        }
    }

    private func fileMessage(_ ok: Bool, _ message: String) {
        shell?.callback("onMushafiFileResult", ok, message)
    }

    func viewDidDisappear() { compass.stop() }

    func orientationChanged(_ orientation: UIInterfaceOrientation) { compass.update(orientation: orientation) }

    /// الكتب: open (and keep) a book from IslamHouse in the native PDF reader.
    private func openBook(_ json: String?) {
        guard let json, let data = json.data(using: .utf8), let book = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let shell, let reader = BookReaderViewController(book: book, dark: UserDefaults.standard.bool(forKey: "mushafi.launchDark")) else { return }
        reader.onClose = { [weak shell] in shell?.callback("onBooksChanged") }
        shell.topPresenter.present(reader, animated: true)
    }

    private func updateIdleTimer() {
        UIApplication.shared.isIdleTimerDisabled = (reading && keepAwakeReading) || storyReading || FajrCompanion.shared.awake
    }

    // MARK: - Decoding

    struct Args {
        let values: [Any]
        func string(_ i: Int) -> String? { i < values.count ? values[i] as? String : nil }
        func number(_ i: Int) -> NSNumber? { i < values.count ? values[i] as? NSNumber : nil }
        func double(_ i: Int) -> Double? {
            guard let value = number(i)?.doubleValue, value.isFinite else { return nil }
            return value
        }
        func int(_ i: Int) -> Int? { number(i)?.intValue }
        func bool(_ i: Int) -> Bool { number(i)?.boolValue ?? false }
    }

    private static func decode(_ text: String) -> (method: String, args: Args)? {
        guard text.utf8.count <= 2_000_000,
              let data = text.data(using: .utf8),
              let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let method = object["m"] as? String else { return nil }
        let values = (object["a"] as? [Any]) ?? []
        return (method, Args(values: values))
    }
}

/// Breaks the WKUserContentController → handler retain cycle.
final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

/// Where a notification, widget or lock-screen tap wants to take the reader.
/// The page asks with consume…() at start-up; when it is already running we call it directly.
final class AppRouter {
    static let shared = AppRouter()
    /// Routes the shell runs itself in the page (widgets), as opposed to routes the page consumes.
    static let pageRoutes = ["reader", "adhkar-morning", "adhkar-evening", "adhkar-sleep", "adhkar-quran", "sebha"]
    private var pending = Set<String>()
    var onRoute: ((String) -> Void)?
    /// Calls `window.<name>()` in the page once it is ready (cold starts consume pending state instead).
    var onPageCallback: ((String) -> Void)?
    func notifyPage(_ name: String) { onPageCallback?(name) }

    func open(_ route: String) {
        pending.insert(route)
        onRoute?(route)
    }

    func consume(_ route: String) -> Bool {
        pending.remove(route) != nil
    }

    /// mushafi-app://open/<route>
    func handle(_ url: URL) -> Bool {
        let shortLink = url.scheme == "https" && (url.host == "go.mushafiapp.com" || url.host == "go.mushafi.workers.dev")
        if shortLink || (url.scheme == "mushafi-app" && url.host == "wake") {
            let code = url.lastPathComponent.lowercased()
            guard code.range(of: "^[a-z0-9]{10}$", options: .regularExpression) != nil else { return false }
            WakeClient.shared.pendingLink = code
            notifyPage("onWakeLink")
            return true
        }
        // Ehsan sends the user back here after a donation: mushafi-app://ehsan/done
        if url.scheme == "mushafi-app", url.host == "ehsan", url.path == "/done" {
            ExternalLinks.ehsanDone { [weak self] in self?.notifyPage("ehsanCheckReturn") }
            return true
        }
        guard url.scheme == "mushafi-app", url.host == "open" else { return false }
        let route = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard ["prayer", "daily-verse", "daily-dhikr", "surah", "home"].contains(route) || Self.pageRoutes.contains(route) else { return false }
        if route != "home" { open(route) }
        return true
    }
}
