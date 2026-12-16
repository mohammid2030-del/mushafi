import SwiftUI

/// The last reading position from the phone, and how far it is through the Mushaf (604 pages).
struct WardView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        Group {
            if let reading = store.payload?.reading, reading.page > 0 {
                VStack(spacing: 6) {
                    ZStack {
                        Ring(progress: Double(reading.page) / 604, width: 7)
                        VStack(spacing: 0) {
                            Text("سورة").font(Theme.ui(10)).foregroundStyle(Theme.muted)
                            Text(reading.surah).font(Theme.ui(17, .bold)).lineLimit(1).minimumScaleFactor(0.6)
                            Text("\(Int((Double(reading.page) / 604 * 100).rounded()))٪")
                                .font(Theme.number(13)).foregroundStyle(Theme.gold)
                        }
                        .padding(.horizontal, 14)
                    }
                    .frame(width: 108, height: 108)
                    Text("صفحة \(reading.page) · الجزء \(reading.juz)").font(Theme.ui(12)).foregroundStyle(Theme.gold)
                    Text("آخر موضع قرأته في الآيفون").font(Theme.ui(9.5)).foregroundStyle(Theme.muted)
                }
                .frame(maxWidth: .infinity)
            } else {
                EmptyState(text: "ابدأ القراءة في مصحفي على الآيفون، ويظهر موضعك هنا.")
            }
        }
        .navigationTitle("وردك")
    }
}
