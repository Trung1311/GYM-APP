import SwiftUI
import WidgetKit
#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
@main
struct RestTimerWidgetBundle: WidgetBundle {
    var body: some Widget {
        RestTimerLiveActivity()
    }
}

@available(iOS 16.2, *)
struct RestTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RestTimerAttributes.self) { context in
            HStack(spacing: 12) {
                Image(systemName: "dumbbell.fill")
                    .font(.title2)
                    .foregroundColor(.yellow)

                VStack(alignment: .leading, spacing: 2) {
                    Text(context.state.label.isEmpty ? "Đang nghỉ giữa hiệp" : context.state.label)
                        .font(.headline)
                        .lineLimit(1)
                    if context.isStale || context.state.endDate <= Date() {
                        Text("🔔 Hết giờ nghỉ!")
                            .font(.subheadline)
                            .foregroundColor(.yellow)
                    } else {
                        Text("Xong lúc \(context.state.endDate, style: .time)")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }

                Spacer()

                if context.isStale || context.state.endDate <= Date() {
                    Text("0:00")
                        .font(.system(.title, design: .rounded).monospacedDigit().bold())
                        .foregroundColor(.yellow)
                } else {
                    Text(timerInterval: Date()...context.state.endDate, countsDown: true)
                        .font(.system(.title, design: .rounded).monospacedDigit().bold())
                        .multilineTextAlignment(.trailing)
                        .frame(minWidth: 72, alignment: .trailing)
                        .foregroundColor(.white)
                }
            }
            .padding()
            .activityBackgroundTint(Color(red: 0.08, green: 0.08, blue: 0.10))
            .activitySystemActionForegroundColor(.yellow)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.state.label.isEmpty ? "Nghỉ" : context.state.label, systemImage: "dumbbell.fill")
                        .font(.caption.bold())
                        .foregroundColor(.yellow)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if context.isStale || context.state.endDate <= Date() {
                        Text("0:00")
                            .font(.title3.monospacedDigit().bold())
                            .foregroundColor(.yellow)
                    } else {
                        Text(timerInterval: Date()...context.state.endDate, countsDown: true)
                            .font(.title3.monospacedDigit().bold())
                            .foregroundColor(.white)
                            .frame(minWidth: 60, alignment: .trailing)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if context.isStale || context.state.endDate <= Date() {
                        Text("🔔 Hết giờ nghỉ! Vào set tiếp theo.")
                            .font(.subheadline.bold())
                            .foregroundColor(.yellow)
                    } else {
                        Text("Mục tiêu \(context.state.totalSeconds / 60):\(String(format: "%02d", context.state.totalSeconds % 60)) · xong lúc \(context.state.endDate, style: .time)")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill")
                    .foregroundColor(.yellow)
            } compactTrailing: {
                if context.isStale || context.state.endDate <= Date() {
                    Text("0:00")
                        .font(.caption2.monospacedDigit().bold())
                        .foregroundColor(.yellow)
                } else {
                    Text(timerInterval: Date()...context.state.endDate, countsDown: true)
                        .font(.caption2.monospacedDigit().bold())
                        .foregroundColor(.yellow)
                        .frame(maxWidth: 44)
                }
            } minimal: {
                Image(systemName: "timer")
                    .foregroundColor(.yellow)
            }
        }
    }
}
#endif
