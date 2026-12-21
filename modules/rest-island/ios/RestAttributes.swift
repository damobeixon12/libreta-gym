import ActivityKit
import Foundation

// Compiled into both the app and the widget extension: ActivityKit pairs them by this type's name.
struct RestAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var start: Date
    var end: Date
    var over = false
  }
}
