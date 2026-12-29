import SwiftUI

struct HomeView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        TimelineView(.periodic(from: .now, by: 15)) { context in
            content(now: context.date)
        }
        .navigationTitle(WatchText.t("مصحفي"))
        .onAppear { store.requestRefresh() }
    }

    @ViewBuilder
    private func content(now: Date) -> some View {
        if let payload = store.payload, let next = WatchShared.next(payload, now: now) {
            VStack(spacing: 6) {
                ZStack {
                    Ring(progress: WatchShared.progress(next.previous, next.slot.date, now: now))
                    VStack(spacing: 0) {
                        Text(WatchText.t("الصلاة القادمة")).font(Theme.ui(10)).foregroundStyle(Theme.muted).lineLimit(1).minimumScaleFactor(0.6)
                        Text(next.slot.name).font(Theme.ui(20, .bold)).lineLimit(1).minimumScaleFactor(0.6)
                        Text(timerInterval: now...max(now, next.slot.date), countsDown: true)
                            .font(Theme.number(16))
                            .foregroundStyle(Theme.gold)
                            .monospacedDigit()
                            .multilineTextAlignment(.center)
                    }
                }
                .frame(width: 112, height: 112)
                TodayRow(slots: WatchShared.today(payload, now: now).filter { $0.index != 1 }, current: next.slot.index)
            }
            .frame(maxWidth: .infinity)
        } else {
            EmptyState(text: WatchText.t("افتح مصحفي على الآيفون واضبط مواقيت الصلاة، وتصل إلى الساعة تلقائيًا."))
        }
    }
}

private struct TodayRow: View {
    let slots: [WatchShared.Slot]
    let current: Int
    var body: some View {
        HStack(spacing: 2) {
            ForEach(slots, id: \.index) { slot in
                VStack(spacing: 1) {
                    Text(slot.name).font(Theme.ui(9, slot.index == current ? .bold : .regular)).lineLimit(1).minimumScaleFactor(0.6)
                    Text(WatchShared.clock(slot.date)).font(Theme.number(10, .medium))
                }
                .foregroundStyle(slot.index == current ? Theme.gold : Theme.muted)
                .frame(maxWidth: .infinity)
            }
        }
    }
}

struct EmptyState: View {
    let text: String
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: "moon.stars.fill").font(.system(size: 28)).foregroundStyle(Theme.gold)
            Text(text).font(Theme.ui(12)).multilineTextAlignment(.center).foregroundStyle(Theme.muted)
        }
        .padding(.horizontal, 6)
    }
}
