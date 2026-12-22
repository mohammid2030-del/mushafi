import UIKit
import WebKit

/// The opening "جارٍ تجهيز مصحفك" screen (iOS twin of Android's LaunchScreen):
/// shown at a cold start and again after a long time in the background.
/// It stays at least `duration` and until the app page is ready, then fades out.
final class LaunchCurtain: UIView, WKNavigationDelegate {
    static let duration: TimeInterval = 5
    /// Why start-up stopped, if it did (the same numbers as Android's LaunchScreen).
    enum Failure: Int { case stall = 1, timeout = 2, load = 3, renderer = 4, script = 5, compat = 6 }
    // From 10 s on the page is asked every 2 s how far it has got. Past 30 s without ready: still moving keeps the
    // curtain as it is; no answer for 20 s, or the same answer for 20 s, is a stall; 120 s is the last limit.
    private static let probeFrom: TimeInterval = 10, probeEvery: TimeInterval = 2, slowAfter: TimeInterval = 30,
                       stallAfter: TimeInterval = 20, lastLimit: TimeInterval = 120
    /// Shortest time on screen: `duration`. Only an internal test build (-DMUSHAFI_INTERNAL; App Store builds do not
    /// contain this code) takes a shorter one, 1 to 5 s, from the launch argument `-MushafiLaunchMinimum 1.5`, for measurement.
    /// The tester's choice is saved by the in-app «تجربة داخلية» option (seconds, the same key) and read at the next start.
    static let minimum: TimeInterval = savedMinimum ?? duration
    static var savedMinimum: TimeInterval? {
        #if MUSHAFI_INTERNAL
        let value = UserDefaults.standard.double(forKey: "MushafiLaunchMinimum")
        if value >= 1 && value <= LaunchCurtain.duration { return value }
        #endif
        return nil
    }
    #if MUSHAFI_INTERNAL
    /// The minimums a tester may choose (1.5, 2, 2.5, 3 or 5 s); applied from the next start.
    static func saveMinimum(milliseconds: Double) {
        guard [1500.0, 2000, 2500, 3000, 5000].contains(milliseconds) else { return }
        UserDefaults.standard.set(milliseconds / 1000, forKey: "MushafiLaunchMinimum")
    }
    #endif

    private var presentation: WKWebView   // replaced only by an internal test build's trial (below)
    private var presentationReady = false
    private var pageReady = false
    private var started = Date()
    private var timer: Timer?
    private var dark: Bool
    private var language = ""
    private(set) var isShowing = false
    var onDismissed: (() -> Void)?
    var onRetry: (() -> Void)?
    /// Asks the page how far it has got (a short string; nil when it cannot answer).
    var probe: ((@escaping (String?) -> Void) -> Void)?
    private(set) var failure: Failure?
    private var lastProgress: String?
    private var lastProgressAt: TimeInterval = -1, probeSentAt: TimeInterval = 0, lastProbe: TimeInterval = 0
    private var probePending = false, probeTicket = 0
    private var lastTick = Date()
    // The failure panel: native views only, over everything, so it shows whatever happened to the page's web view.
    private let errorScroll = UIScrollView()
    private let errorStack = UIStackView()
    private let errorLogo = UIImageView(image: UIImage(named: "LaunchMark"))
    private let errorRule = UIView()
    private let errorTitle = UILabel()
    private let errorText = UILabel()
    private let retry = UIButton(type: .custom)
    /// First run plays the same opening as every launch, in the welcome's look (dark at night, light by day);
    /// the page's own theme does not repaint it while it plays.
    private var firstRun: Bool { !UserDefaults.standard.bool(forKey: "launchWelcomed") }
    static func setWelcomed(_ value: Bool) { UserDefaults.standard.set(value, forKey: "launchWelcomed") }

    init(dark: Bool, background: UIColor) {
        self.dark = dark
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AssetSchemeHandler(root: AssetSchemeHandler.bundledRoot()), forURLScheme: AssetSchemeHandler.scheme)
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.dataDetectorTypes = []
        presentation = WKWebView(frame: .zero, configuration: config)
        super.init(frame: .zero)
        backgroundColor = background
        accessibilityLabel = UiLanguage.text("جارٍ فتح مصحفي")
        isAccessibilityElement = false

        presentation.isOpaque = false
        presentation.backgroundColor = .clear
        presentation.scrollView.backgroundColor = .clear
        presentation.scrollView.isScrollEnabled = false
        // Fill the whole screen, under the status bar and home indicator too.
        presentation.scrollView.contentInsetAdjustmentBehavior = .never
        presentation.isUserInteractionEnabled = false
        presentation.alpha = 0
        presentation.navigationDelegate = self
        presentation.frame = bounds
        presentation.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(presentation)

        buildErrorPanel()
        load()
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

    #if MUSHAFI_INTERNAL
    // Trial «تحرير WebView المقدمة» (Diagnostics.Trial.releaseSplash), internal test builds only and off by default:
    // once the opening has faded out, its web view (and with it the page in WebKit's own process) is let go, and the
    // next opening (after 10 minutes away) makes and loads a new one. Off, the curtain keeps its one web view as before.
    private var presentationReleased = false
    private var rebuildStarted: Date?

    private func releasePresentation() {
        guard !presentationReleased else { return }
        presentation.stopLoading()
        presentation.navigationDelegate = nil
        presentation.removeFromSuperview()
        presentation = WKWebView(frame: .zero)   // a stand-in that loads nothing; the real one is made again by show()
        presentationReady = false
        presentationReleased = true
        Diagnostics.shared.count("splash.released")
    }

    /// The same web view as init makes (keep the two in step).
    private func rebuildPresentation() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AssetSchemeHandler(root: AssetSchemeHandler.bundledRoot()), forURLScheme: AssetSchemeHandler.scheme)
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.dataDetectorTypes = []
        let web = WKWebView(frame: bounds, configuration: config)
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isUserInteractionEnabled = false
        web.alpha = 0
        web.navigationDelegate = self
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        insertSubview(web, at: 0)   // under the error panel, as in init
        presentation = web
        presentationReleased = false
        rebuildStarted = Date()
        Diagnostics.shared.count("splash.rebuilt")
        load()
    }
    #endif

    /// Logo, a short gold rule, a title, what happened in plain words, one gold button. Dynamic Type sizes (the
    /// panel scrolls when they are very large); the button is at least 52 pt tall.
    private func buildErrorPanel() {
        errorScroll.isHidden = true
        errorScroll.alwaysBounceVertical = false
        errorScroll.translatesAutoresizingMaskIntoConstraints = false
        addSubview(errorScroll)
        errorStack.axis = .vertical
        errorStack.alignment = .center
        errorStack.translatesAutoresizingMaskIntoConstraints = false
        errorScroll.addSubview(errorStack)
        errorLogo.contentMode = .scaleAspectFit
        errorLogo.isAccessibilityElement = false
        errorRule.layer.cornerRadius = 1.5
        for label in [errorTitle, errorText] {
            label.numberOfLines = 0
            label.textAlignment = .center
            label.adjustsFontForContentSizeCategory = true
        }
        errorTitle.font = UIFontMetrics(forTextStyle: .title2).scaledFont(for: .systemFont(ofSize: 22, weight: .bold))
        errorTitle.accessibilityTraits = .header
        errorText.font = UIFontMetrics(forTextStyle: .body).scaledFont(for: .systemFont(ofSize: 16))
        var config = UIButton.Configuration.filled()
        config.cornerStyle = .capsule
        config.contentInsets = NSDirectionalEdgeInsets(top: 14, leading: 30, bottom: 14, trailing: 30)
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFontMetrics(forTextStyle: .headline).scaledFont(for: .systemFont(ofSize: 17, weight: .bold))
            return outgoing
        }
        retry.configuration = config
        retry.titleLabel?.adjustsFontForContentSizeCategory = true
        retry.addAction(UIAction { [weak self] _ in self?.show(); self?.onRetry?() }, for: .touchUpInside)
        for view in [errorLogo, errorRule, errorTitle, errorText, retry] { errorStack.addArrangedSubview(view) }
        errorStack.setCustomSpacing(22, after: errorLogo)
        errorStack.setCustomSpacing(18, after: errorRule)
        errorStack.setCustomSpacing(10, after: errorTitle)
        errorStack.setCustomSpacing(30, after: errorText)
        let content = errorScroll.contentLayoutGuide, frame = errorScroll.frameLayoutGuide
        let fullWidth = errorStack.widthAnchor.constraint(equalTo: frame.widthAnchor, constant: -64)
        fullWidth.priority = .defaultHigh
        let middle = errorStack.centerYAnchor.constraint(equalTo: content.centerYAnchor)
        NSLayoutConstraint.activate([
            errorScroll.topAnchor.constraint(equalTo: topAnchor), errorScroll.bottomAnchor.constraint(equalTo: bottomAnchor),
            errorScroll.leadingAnchor.constraint(equalTo: leadingAnchor), errorScroll.trailingAnchor.constraint(equalTo: trailingAnchor),
            content.widthAnchor.constraint(equalTo: frame.widthAnchor),
            content.heightAnchor.constraint(greaterThanOrEqualTo: frame.heightAnchor),
            errorStack.centerXAnchor.constraint(equalTo: content.centerXAnchor),
            errorStack.widthAnchor.constraint(lessThanOrEqualToConstant: 440),
            errorStack.widthAnchor.constraint(lessThanOrEqualTo: frame.widthAnchor, constant: -64), fullWidth,
            errorStack.topAnchor.constraint(greaterThanOrEqualTo: content.topAnchor, constant: 40),
            content.bottomAnchor.constraint(greaterThanOrEqualTo: errorStack.bottomAnchor, constant: 40), middle,
            errorLogo.widthAnchor.constraint(equalToConstant: 92), errorLogo.heightAnchor.constraint(equalToConstant: 92),
            errorRule.widthAnchor.constraint(equalToConstant: 36), errorRule.heightAnchor.constraint(equalToConstant: 3),
            retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 52), retry.widthAnchor.constraint(greaterThanOrEqualToConstant: 208),
        ])
    }

    /// Ink and muted text on cream by day, light on near-black at night; a gold button either way.
    private func paintError() {
        errorTitle.textColor = dark ? UIColor(red: 0.957, green: 0.937, blue: 0.902, alpha: 1) : UIColor(red: 0.129, green: 0.235, blue: 0.192, alpha: 1)
        errorText.textColor = dark ? UIColor(red: 0.722, green: 0.694, blue: 0.651, alpha: 1) : UIColor(red: 0.365, green: 0.408, blue: 0.373, alpha: 1)
        errorRule.backgroundColor = dark ? UIColor(red: 0.902, green: 0.812, blue: 0.604, alpha: 1) : UIColor(red: 0.769, green: 0.604, blue: 0.298, alpha: 1)
        var config = retry.configuration ?? .filled()
        config.baseBackgroundColor = dark ? UIColor(red: 0.886, green: 0.776, blue: 0.533, alpha: 1) : UIColor(red: 0.796, green: 0.639, blue: 0.341, alpha: 1)
        config.baseForegroundColor = dark ? UIColor(red: 0.114, green: 0.086, blue: 0.031, alpha: 1) : UIColor(red: 0.165, green: 0.122, blue: 0.047, alpha: 1)
        retry.configuration = config
    }

    /// Start-up stopped: say why and offer to try again. Never retried by itself; if the page becomes ready after all,
    /// the curtain still goes.
    func fail(_ reason: Failure) {
        if let current = failure, current != .stall, current != .timeout { return }
        if !isShowing { show() }
        failure = reason
        let title: String, detail: String
        switch reason {
        case .load:
            title = "تعذّر فتح مصحفي"; detail = "لم تكتمل قراءة ملفات الواجهة داخل التطبيق. أعد المحاولة، وإن تكرر ذلك فأعد تشغيل الجهاز."
        case .renderer:
            title = "توقف عرض الواجهة"; detail = "أغلق الجهاز محرك عرض الواجهة، وغالبًا يكون ذلك لنقص الذاكرة. أعد المحاولة."
        case .compat:
            title = "مصحفي يحتاج إلى تحديث على هذا الجهاز"; detail = "إصدار iOS على جهازك لا يشغّل واجهة مصحفي. حدّث النظام من الإعدادات ثم أعد المحاولة."
        case .script:
            title = "تعذّر تشغيل مصحفي"; detail = "حدث خطأ أثناء تجهيز الواجهة. أعد المحاولة، وبياناتك محفوظة كما هي."
        case .stall, .timeout:
            title = "تأخر تجهيز مصحفي"; detail = "توقفت الواجهة عن التقدّم أثناء التجهيز. أعد المحاولة."
        }
        // the whole panel in the app's language as it is now (the page may have saved a new one since)
        errorTitle.text = UiLanguage.text(title)
        errorText.text = UiLanguage.text(detail)
        retry.configuration?.title = UiLanguage.text("إعادة المحاولة")
        errorStack.semanticContentAttribute = UiLanguage.isRTL ? .forceRightToLeft : .forceLeftToRight
        paintError()
        presentation.isHidden = true
        errorScroll.contentOffset = .zero
        errorScroll.isHidden = false
        bringSubviewToFront(errorScroll)
        UIAccessibility.post(notification: .screenChanged, argument: errorTitle)
    }

    /// Slow but moving, stalled, or out of time: only the last two stop start-up, and only after 30 s.
    private func watch(_ time: TimeInterval) {
        if let probe, time >= Self.probeFrom, !probePending, time - lastProbe >= Self.probeEvery {
            probePending = true; lastProbe = time; probeSentAt = time; probeTicket += 1
            let ticket = probeTicket
            probe { [weak self] value in
                DispatchQueue.main.async {
                    guard let self, self.isShowing, self.failure == nil, self.probeTicket == ticket else { return }
                    self.probePending = false
                    let now = Date().timeIntervalSince(self.started)
                    if let value, value != self.lastProgress { self.lastProgress = value; self.lastProgressAt = now }
                    else if self.lastProgressAt < 0 { self.lastProgressAt = now }
                }
            }
        }
        guard time >= Self.slowAfter else { return }
        if time >= Self.lastLimit { fail(.timeout) }
        else if probePending && time - probeSentAt >= Self.stallAfter { fail(.stall) }
        else if lastProgressAt >= 0 && time - lastProgressAt >= Self.stallAfter { fail(.stall) }
        else if probe == nil || (lastProgressAt < 0 && !probePending) { fail(.stall) }
    }

    private func load() {
        language = UiLanguage.current
        presentationReady = false
        presentation.alpha = 0
        var parts = URLComponents(url: AssetSchemeHandler.homeURL, resolvingAgainstBaseURL: false)!
        parts.path = parts.path.replacingOccurrences(of: "index.html", with: "startup-loading.html")
        parts.queryItems = [URLQueryItem(name: "lang", value: language), URLQueryItem(name: "dark", value: dark ? "1" : "0")]
        if let url = parts.url { presentation.load(URLRequest(url: url)) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("launchTheme(\(dark))", completionHandler: nil)
        webView.callAsyncJavaScript("await document.fonts.ready; return 1", arguments: [:], in: nil, in: .page) { [weak self] _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                guard let self else { return }
                self.presentationReady = true
                #if MUSHAFI_INTERNAL
                if let at = self.rebuildStarted { Diagnostics.shared.lastSplashRebuildMs = Int(Date().timeIntervalSince(at) * 1000); self.rebuildStarted = nil }
                #endif
                UIView.animate(withDuration: 0.15) { self.presentation.alpha = 1 }
            }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == AssetSchemeHandler.scheme ? .allow : .cancel)
    }

    func setTheme(dark: Bool, background: UIColor) {
        if firstRun && isShowing { return }
        self.dark = dark
        backgroundColor = background
        #if MUSHAFI_INTERNAL
        if presentationReleased { return }   // no page now; the next one is loaded in the new theme
        #endif
        presentation.evaluateJavaScript("typeof launchTheme==='function'&&launchTheme(\(dark))", completionHandler: nil)
    }

    /// Starts (or restarts) the curtain. `ready` says whether the app page is already loaded.
    func show(ready: Bool = false) {
        #if MUSHAFI_INTERNAL
        if presentationReleased { rebuildPresentation() }
        #endif
        if UiLanguage.current != language { load() }
        pageReady = ready
        started = Date()
        failure = nil
        errorScroll.isHidden = true
        lastProgress = nil; lastProgressAt = -1; probePending = false; lastProbe = 0; probeTicket += 1
        lastTick = Date()
        presentation.isHidden = false
        alpha = 1
        isHidden = false
        isShowing = true
        superview?.bringSubviewToFront(self)
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 0.08, repeats: true) { [weak self] _ in self?.tick() }
    }

    func markReady() { pageReady = true }

    private func tick() {
        // time away (the app suspended, so no ticks) does not count towards the minimum or the limits
        let gap = Date().timeIntervalSince(lastTick)
        if gap > 1 { started = started.addingTimeInterval(gap - 0.08); if lastProgressAt >= 0 { lastProgressAt += gap - 0.08 }; probePending = false }
        lastTick = Date()
        let time = Date().timeIntervalSince(started)
        if presentationReady {
            presentation.evaluateJavaScript("launchProgress(\(Int(time * 1000)),\(pageReady))", completionHandler: nil)
        }
        let done = (time >= Self.minimum && pageReady && (presentationReady || time >= Self.minimum + 3))
        if done {
            timer?.invalidate(); timer = nil
            if Self.minimum < Self.duration, presentationReady {
                // a shorter launch ends before the drawing does: let it play out during the fade (startup-loading.html)
                presentation.evaluateJavaScript("typeof launchFinish==='function'&&launchFinish(450)", completionHandler: nil)
            }
            UIView.animate(withDuration: 0.5, animations: { self.alpha = 0 }) { _ in
                self.isHidden = true
                self.isShowing = false
                self.onDismissed?()
                #if MUSHAFI_INTERNAL
                if Diagnostics.shared.isOn(.releaseSplash), !self.isShowing { self.releasePresentation() }
                #endif
            }
            return
        }
        if !pageReady, failure == nil { watch(time) }
    }
}
