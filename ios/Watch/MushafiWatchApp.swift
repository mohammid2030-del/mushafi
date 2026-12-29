import SwiftUI

@main
struct MushafiWatchApp: App {
    @StateObject private var store = WatchStore.shared

    var body: some Scene {
        WindowGroup {
            TabView {
                NavigationStack { HomeView() }
                NavigationStack { SebhaView() }
                NavigationStack { AdhkarView() }
                NavigationStack { WardView() }
            }
            .tabViewStyle(.verticalPage)
            .environmentObject(store)
            .environment(\.layoutDirection, WatchText.isRTL(WatchText.language(store.payload)) ? .rightToLeft : .leftToRight)
            .tint(Theme.gold)
        }
    }
}

enum Theme {
    static let gold = Color(red: 0.914, green: 0.773, blue: 0.486)
    static let goldDeep = Color(red: 0.788, green: 0.592, blue: 0.247)
    static let muted = Color.white.opacity(0.6)
    static let card = Color.white.opacity(0.12)

    static func ui(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        Font.custom("NotoSansArabic-Regular", size: size).weight(weight)
    }
    static func dhikr(_ size: CGFloat) -> Font { Font.custom("NotoNaskhArabic-Regular", size: size) }
    static func number(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

struct Ring: View {
    var progress: Double
    var width: CGFloat = 7
    var body: some View {
        ZStack {
            Circle().stroke(Theme.gold.opacity(0.18), lineWidth: width)
            Circle()
                .trim(from: 0, to: max(0.001, progress))
                .stroke(Theme.gold, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
    }
}
