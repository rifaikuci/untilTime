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
                    Text(titleText(context: context))
                        .font(.headline)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.state.startedAt, style: .timer)
                        .font(.headline)
                        .monospacedDigit()
                        .frame(width: 64)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    stopButton(context: context)
                }
            } compactLeading: {
                Text(context.attributes.emoji)
            } compactTrailing: {
                Text(context.state.startedAt, style: .timer)
                    .monospacedDigit()
                    .frame(width: 42)
            } minimal: {
                Text(context.attributes.emoji)
            }
        }
    }

    private func titleText(context: ActivityViewContext<TimerActivityAttributes>) -> String {
        "\(context.attributes.emoji) \(context.attributes.title)"
    }

    @ViewBuilder
    private func lockScreenView(context: ActivityViewContext<TimerActivityAttributes>) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text(titleText(context: context))
                    .font(.headline)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(context.state.startedAt, style: .timer)
                    .font(.system(size: 28, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
            }
            Spacer()
            stopButton(context: context)
        }
        .padding()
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
}
