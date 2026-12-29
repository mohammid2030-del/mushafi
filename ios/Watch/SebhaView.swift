import SwiftUI
import WatchKit

/// After-prayer tasbeeh: 33 × سبحان الله، 33 × الحمد لله، 33 × الله أكبر، then the tahlil (Muslim 597).
struct SebhaView: View {
    private static let steps: [(text: String, goal: Int)] = [
        ("سُبْحَانَ اللَّهِ", 33),
        ("الْحَمْدُ لِلَّهِ", 33),
        ("اللَّهُ أَكْبَرُ", 33),
        ("لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", 1),
    ]

    @AppStorage("sebha.step") private var step = 0
    @AppStorage("sebha.count") private var count = 0
    @State private var crown = 0.0

    private var current: (text: String, goal: Int) { Self.steps[min(max(step, 0), Self.steps.count - 1)] }

    var body: some View {
        VStack(spacing: 4) {
            Text(current.text)
                .font(Theme.dhikr(current.goal == 1 ? 11 : 15))
                .multilineTextAlignment(.center)
                .lineLimit(3)
                .minimumScaleFactor(0.7)
            ZStack {
                Ring(progress: Double(count) / Double(current.goal), width: 8)
                VStack(spacing: 0) {
                    Text("\(count)").font(Theme.number(40, .bold)).contentTransition(.numericText())
                    Text("/ \(current.goal)").font(Theme.number(12, .medium)).foregroundStyle(Theme.muted)
                }
                .environment(\.layoutDirection, .leftToRight)
            }
            .frame(width: 104, height: 104)
            Text(WatchText.t("المس الشاشة أو أدِر التاج")).font(Theme.ui(9.5)).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(Theme.muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
        .onTapGesture { add() }
        .focusable()
        .digitalCrownRotation($crown, from: 0, through: 1_000_000, by: 1, sensitivity: .low,
                              isContinuous: true, isHapticFeedbackEnabled: false)
        .onChange(of: crown) { old, new in
            let steps = Int(new.rounded(.down)) - Int(old.rounded(.down))
            if steps > 0 { for _ in 0..<min(steps, 5) { add() } }
        }
        .navigationTitle(WatchText.t("المسبحة"))
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { reset() } label: { Image(systemName: "arrow.counterclockwise") }
            }
        }
    }

    private func add() {
        count += 1
        if count >= current.goal {
            WKInterfaceDevice.current().play(.success)
            step = (step + 1) % Self.steps.count
            count = 0
        } else {
            WKInterfaceDevice.current().play(.click)
        }
    }

    private func reset() {
        step = 0
        count = 0
        WKInterfaceDevice.current().play(.retry)
    }
}
