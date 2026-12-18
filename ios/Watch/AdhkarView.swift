import SwiftUI
import WatchKit

private struct Dhikr: Decodable {
    let id: String
    let title: String
    let text: String
    let count: Int
    let reference: String?
}

private struct AdhkarBook: Decodable {
    let morning: [Dhikr]
    let evening: [Dhikr]

    static let shared: AdhkarBook = {
        guard let url = Bundle.main.url(forResource: "watch-adhkar", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let book = try? JSONDecoder().decode(AdhkarBook.self, from: data) else {
            return AdhkarBook(morning: [], evening: [])
        }
        return book
    }()
}

/// Morning or evening adhkar, one at a time (the same reviewed list the phone app shows).
struct AdhkarView: View {
    @EnvironmentObject var store: WatchStore
    @AppStorage("adhkar.day") private var day = ""
    @AppStorage("adhkar.evening") private var evening = false
    @AppStorage("adhkar.index") private var index = 0
    @AppStorage("adhkar.count") private var count = 0

    private var list: [Dhikr] { evening ? AdhkarBook.shared.evening : AdhkarBook.shared.morning }

    var body: some View {
        Group {
            if list.isEmpty {
                EmptyState(text: "تعذّر تحميل الأذكار.")
            } else if index >= list.count {
                VStack(spacing: 10) {
                    Image(systemName: "checkmark.seal.fill").font(.system(size: 34)).foregroundStyle(Theme.gold)
                    Text(evening ? "أتممت أذكار المساء" : "أتممت أذكار الصباح").font(Theme.ui(15, .bold))
                    Button("من البداية") { index = 0; count = 0 }
                }
            } else {
                page(list[index])
            }
        }
        .navigationTitle(evening ? "أذكار المساء" : "أذكار الصباح")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { switchPeriod(!evening) } label: { Image(systemName: evening ? "sun.max.fill" : "moon.fill") }
            }
        }
        .onAppear(perform: pickPeriod)
    }

    private func page(_ dhikr: Dhikr) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text(dhikr.text)
                    .font(Theme.dhikr(14))
                    .lineSpacing(5)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(10)
                    .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
                HStack {
                    Text(dhikr.count > 1 ? "\(dhikr.count) مرات" : "مرة واحدة")
                    Spacer()
                    Text("\(index + 1) من \(list.count)").foregroundStyle(Theme.gold)
                }
                .font(Theme.ui(11))
                .foregroundStyle(Theme.muted)
                Button(action: advance) {
                    Text(dhikr.count > 1 ? "المس (\(count)/\(dhikr.count))" : "التالي")
                        .font(Theme.ui(13, .bold))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(Theme.goldDeep)
                if let reference = dhikr.reference, !reference.isEmpty {
                    Text(reference).font(Theme.ui(9)).foregroundStyle(Theme.muted)
                }
            }
        }
    }

    private func advance() {
        guard index < list.count else { return }
        count += 1
        if count >= max(1, list[index].count) {
            index += 1
            count = 0
            WKInterfaceDevice.current().play(index >= list.count ? .success : .directionUp)
        } else {
            WKInterfaceDevice.current().play(.click)
        }
    }

    private func switchPeriod(_ toEvening: Bool) {
        evening = toEvening
        index = 0
        count = 0
    }

    /// Morning from Fajr until Asr, evening after Asr; progress restarts each new period.
    private func pickPeriod() {
        let now = Date()
        var isEvening = Calendar.current.component(.hour, from: now) >= 15 || Calendar.current.component(.hour, from: now) < 4
        if let payload = store.payload {
            let today = WatchShared.today(payload, now: now)
            if today.count == 6 { isEvening = now >= today[3].date || now < today[0].date }
        }
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        let key = f.string(from: now) + (isEvening ? "-e" : "-m")
        if key != day {
            day = key
            switchPeriod(isEvening)
        }
    }
}
