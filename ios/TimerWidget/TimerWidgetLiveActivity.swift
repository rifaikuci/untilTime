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
                        .foregroundStyle(accent(context))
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
                    .foregroundStyle(accent(context))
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
                if context.state.pausedAt != nil {
                    Image(systemName: "pause.circle.fill")
                        .foregroundStyle(.orange)
                        .accessibilityLabel("Duraklatıldı")
                }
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
        if let endsAt = context.state.endsAt, let pausedAt = context.state.pausedAt {
            // Duraklatıldı: kalan süre donuk gösterilir.
            Text(Self.clock(max(0, Int(endsAt.timeIntervalSince(pausedAt).rounded()))))
                .opacity(0.6)
        } else if let endsAt = context.state.endsAt {
            let safeEndsAt = max(endsAt, Date().addingTimeInterval(1))
            Text(timerInterval: Date()...safeEndsAt, countsDown: true)
        } else {
            Text(context.state.startedAt, style: .timer)
        }
    }

    // Sayacın rengi: uygulamada seçili renk (Android bildirimindeki gibi); yoksa beyaz.
    private func accent(_ context: ActivityViewContext<TimerActivityAttributes>) -> Color {
        guard let hex = context.state.accentHex?.trimmingCharacters(in: CharacterSet(charactersIn: "#")),
              hex.count == 6, let v = UInt32(hex, radix: 16) else { return .white }
        return Color(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }

    private static func clock(_ seconds: Int) -> String {
        let h = seconds / 3600, m = (seconds % 3600) / 60, s = seconds % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }

    @ViewBuilder
    private func lockScreenView(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if isPomodoro(context: context) {
            // Pomodoro'da 4 düğme (Durdur · Atla · Bitir · X) yan yana sığmaz: düğmeler alt satırda.
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    titleView(context: context)
                        .font(.headline)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Spacer(minLength: 8)
                    countdownOrElapsedText(context: context)
                        .font(.system(size: 28, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(accent(context))
                }
                actionButtons(context: context)
            }
            .padding()
        } else {
            routineLockScreenView(context: context)
        }
    }

    @ViewBuilder
    private func routineLockScreenView(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                titleView(context: context)
                    .font(.headline)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                countdownOrElapsedText(context: context)
                    .font(.system(size: 28, weight: .semibold, design: .rounded))
                    .foregroundStyle(accent(context))
            }
            Spacer(minLength: 8)
            // Butonlar sığmazsa metin bölünmesin ("Dur / dur"); daralan taraf başlık olsun.
            actionButtons(context: context)
                .layoutPriority(1)
        }
        .padding()
    }

    @ViewBuilder
    private func actionButtons(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if isPomodoro(context: context) {
            // Android bildirimiyle aynı isimler: Durdur/Devam et · Atla · Bitir · X (gizle).
            HStack(spacing: 8) {
                pomodoroPauseResumeButton(context: context)
                pomodoroSkipButton(context: context)
                pomodoroStopButton(context: context)
                hideButton(intent: PomodoroHideIntent())
            }
        } else {
            HStack(spacing: 8) {
                stopButton(context: context)
                hideButton(intent: RoutineHideIntent(
                    routineId: context.attributes.routineId,
                    startedAtMs: context.state.startedAt.timeIntervalSince1970 * 1000
                ))
            }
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
                .singleLineButtonLabel()
        }
        .tint(.red)
    }

    @ViewBuilder
    private func pomodoroStopButton(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        Button(intent: PomodoroStopIntent(
            pomodoroSessionId: context.state.pomodoroSessionId ?? "",
            deviceId: context.attributes.deviceId
        )) {
            Text("Bitir")
                .font(.subheadline.weight(.semibold))
                .singleLineButtonLabel()
        }
        .tint(.red)
    }

    @ViewBuilder
    private func pomodoroPauseResumeButton(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        if context.state.pausedAt != nil {
            Button(intent: PomodoroResumeIntent()) {
                Text("Devam et")
                    .font(.subheadline.weight(.semibold))
                    .singleLineButtonLabel()
            }
            .tint(.green)
        } else {
            Button(intent: PomodoroPauseIntent()) {
                Text("Durdur")
                    .font(.subheadline.weight(.semibold))
                    .singleLineButtonLabel()
            }
            .tint(.orange)
        }
    }

    // X: yalnızca kartı kapatır, pomodoro/rutin sürer (PomodoroHideIntent, RoutineHideIntent).
    @ViewBuilder
    private func hideButton(intent: some LiveActivityIntent) -> some View {
        Button(intent: intent) {
            Image(systemName: "xmark")
                .font(.subheadline.weight(.bold))
                .accessibilityLabel("Gizle")
        }
        .tint(.white.opacity(0.25))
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
                .singleLineButtonLabel()
        }
        .tint(.white.opacity(0.25))
    }
}

private extension View {
    // Buton metnini tek satırda, tam genişliğinde tutar (dar alanda "Durdur" iki satıra bölünmesin).
    func singleLineButtonLabel() -> some View {
        self.lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
    }
}
