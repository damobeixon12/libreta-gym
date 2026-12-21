import ActivityKit
import ExpoModulesCore

public class RestIslandModule: Module {
  // Start/stop run one after another, so a quick "Voy" + new set can't overtake each other.
  private var last: Task<Void, Never>?
  private var finish: Task<Void, Never>?

  private func enqueue(_ work: @escaping () async -> Void) {
    let previous = last
    last = Task {
      await previous?.value
      await work()
    }
  }

  public func definition() -> ModuleDefinition {
    Name("RestIsland")

    Function("start") { (startMs: Double, limit: Double) in
      let start = Date(timeIntervalSince1970: startMs / 1000)
      let end = start.addingTimeInterval(max(1, limit))
      let content = ActivityContent(state: RestAttributes.ContentState(start: start, end: end), staleDate: end)
      self.finish?.cancel()
      self.finish = Task {
        try? await Task.sleep(nanoseconds: UInt64(max(0, end.timeIntervalSinceNow) * 1_000_000_000))
        if Task.isCancelled { return }
        let done = ActivityContent(state: RestAttributes.ContentState(start: start, end: end, over: true), staleDate: nil)
        self.enqueue {
          for activity in Activity<RestAttributes>.activities where activity.content.state.start == start { await activity.update(done) }
        }
      }
      self.enqueue {
        if let current = Activity<RestAttributes>.activities.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
          await current.update(content)
          return
        }
        do {
          _ = try Activity.request(attributes: RestAttributes(), content: content)
        } catch {
          NSLog("[RestIsland] %@", error.localizedDescription) // off in Settings, or not allowed (LiveContainer)
        }
      }
    }

    Function("stop") {
      self.finish?.cancel()
      self.enqueue {
        for activity in Activity<RestAttributes>.activities {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
      }
    }
  }
}
