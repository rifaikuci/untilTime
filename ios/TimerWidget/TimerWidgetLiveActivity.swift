import ActivityKit
import WidgetKit
import SwiftUI
import AppIntents
import SharedActivityAttributes

struct TimerWidgetLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TimerActivityAttributes.self) { context in
            lockScreenView(context: context)
                .activityBackgroundTint(Color.black.opacity(0.85))
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    titleView(context: context)
                        .font(.headline)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    countdownOrElapsedText(context: context)
                        .font(.headline)
                        .monospacedDigit()
                        .frame(width: 64)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    actionButtons(context: context)
                }
            } compactLeading: {
                badge(context: context)
            } compactTrailing: {
                countdownOrElapsedText(context: context)
                    .monospacedDigit()
                    .frame(width: 42)
            } minimal: {
                badge(context: context)
            }
        }
    }

    private func isPomodoro(context: ActivityViewContext<TimerActivityAttributes>) -> Bool {
        context.state.endsAt != nil
    }

    // context.state.phase ham değer tutar ("WORK"/"SHORT_BREAK"/"LONG_BREAK") - görüntülenecek
    // Türkçe etiket burada, tek bir yerden (PomodoroActionService.phaseLabel) üretilir; intent'lerin
    // backend'e göndereceği sessionType ile karışmasın diye ayrı tutuluyor.
    // Pomodoro'da başlığın önünde emoji yerine uygulamanın logosu durur; rutinlerde rutinin kendi emojisi.
    @ViewBuilder
    private func titleView(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if let phase = context.state.phase {
            HStack(spacing: 6) {
                logo(size: 20)
                Text(PomodoroActionService.phaseLabel(phase))
            }
        } else {
            Text("\(context.attributes.emoji) \(context.attributes.title)")
        }
    }

    @ViewBuilder
    private func badge(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if isPomodoro(context: context) {
            logo(size: 20)
        } else {
            Text(context.attributes.emoji)
        }
    }

    // TimerWidget/Assets.xcassets/PomodoroLogo (uygulama simgesindeki kum saati).
    private func logo(size: CGFloat) -> some View {
        Image("PomodoroLogo")
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .clipShape(RoundedRectangle(cornerRadius: size * 0.24, style: .continuous))
    }

    // Pomodoro fazlarında hedef bitiş anına (endsAt) doğru geri sayar; rutin zamanlayıcılarında
    // (endsAt yok) başlangıçtan itibaren ileri sayan mevcut davranış korunur.
    @ViewBuilder
    private func countdownOrElapsedText(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if let endsAt = context.state.endsAt {
            let safeEndsAt = max(endsAt, Date().addingTimeInterval(1))
            Text(timerInterval: Date()...safeEndsAt, countsDown: true)
        } else {
            Text(context.state.startedAt, style: .timer)
        }
    }

    @ViewBuilder
    private func lockScreenView(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                titleView(context: context)
                    .font(.headline)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                countdownOrElapsedText(context: context)
                    .font(.system(size: 28, weight: .semibold, design: .rounded))
                    .foregroundStyle(.white)
            }
            Spacer()
            actionButtons(context: context)
        }
        .padding()
    }

    @ViewBuilder
    private func actionButtons(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if isPomodoro(context: context) {
            HStack(spacing: 8) {
                pomodoroSkipButton(context: context)
                pomodoroStopButton(context: context)
            }
        } else {
            stopButton(context: context)
        }
    }

    @ViewBuilder
    private func stopButton(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        Button(intent: StopTimerIntent(
            routineId: context.attributes.routineId,
            deviceId: context.attributes.deviceId,
            routineTimesId: context.attributes.routineTimesId
        )) {
            Text("Durdur")
                .font(.subheadline.weight(.semibold))
        }
        .tint(.red)
    }

    @ViewBuilder
    private func pomodoroStopButton(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        Button(intent: PomodoroStopIntent(
            pomodoroSessionId: context.state.pomodoroSessionId ?? "",
            deviceId: context.attributes.deviceId
        )) {
            Text("Durdur")
                .font(.subheadline.weight(.semibold))
        }
        .tint(.red)
    }

    @ViewBuilder
    private func pomodoroSkipButton(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        Button(intent: PomodoroSkipIntent(
            pomodoroSessionId: context.state.pomodoroSessionId ?? "",
            deviceId: context.attributes.deviceId,
            phase: context.state.phase ?? "WORK",
            cycleIndex: context.state.cycleIndex ?? 1,
            linkedRoutineId: context.state.linkedRoutineId ?? "",
            sessionsBeforeLongBreak: context.state.sessionsBeforeLongBreak ?? 4
        )) {
            Text("Atla")
                .font(.subheadline.weight(.semibold))
        }
        .tint(.white.opacity(0.25))
    }
}
