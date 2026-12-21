import ActivityKit
import SwiftUI
import WidgetKit

@main
struct RestIslandBundle: WidgetBundle {
  var body: some Widget { RestIslandWidget() }
}

private typealias RestContext = ActivityViewContext<RestAttributes>

// `over` comes from the app (the rest sound keeps it awake); stale is the system's own, later, fallback.
private func isOver(_ context: RestContext) -> Bool { context.state.over || context.isStale }
private func stateColor(_ context: RestContext) -> Color { isOver(context) ? .orange : .green }

/// Counts up from the last set, like the one in the app. The system keeps it ticking.
private struct Clock: View {
  let context: RestContext
  var body: some View {
    Text(context.state.start, style: .timer)
      .monospacedDigit()
      .multilineTextAlignment(.trailing)
      .foregroundStyle(stateColor(context))
  }
}

private struct Bar: View {
  let context: RestContext
  var body: some View {
    ProgressView(timerInterval: context.state.start...context.state.end, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
      .tint(stateColor(context))
  }
}

private struct Title: View {
  let context: RestContext
  var body: some View {
    Label(isOver(context) ? "¡A por la serie!" : "Descanso", systemImage: "dumbbell.fill")
      .font(.headline)
      .foregroundStyle(stateColor(context))
  }
}

struct RestIslandWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RestAttributes.self) { context in
      VStack(spacing: 10) {
        HStack {
          Title(context: context)
          Spacer()
          Clock(context: context).font(.system(size: 34, weight: .bold)).frame(width: 120, alignment: .trailing)
        }
        Bar(context: context)
      }
      .padding(16)
      .activityBackgroundTint(Color.black.opacity(0.75))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { Title(context: context).padding(.leading, 4) }
        DynamicIslandExpandedRegion(.trailing) {
          Clock(context: context).font(.title.bold()).frame(width: 96, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.bottom) { Bar(context: context).padding(.horizontal, 4) }
      } compactLeading: {
        Image(systemName: "dumbbell.fill").foregroundStyle(stateColor(context))
      } compactTrailing: {
        Clock(context: context).font(.callout.bold()).frame(width: 46)
      } minimal: {
        Image(systemName: "timer").foregroundStyle(stateColor(context))
      }
      .keylineTint(stateColor(context))
    }
  }
}
