import ActivityKit
import Foundation

// Shared by the app (plugin) and the widget extension: the content state is the payload of WorkoutActivity.show
struct WorkoutActivityAttributes: ActivityAttributes {
    struct Rest: Codable, Hashable {
        var label: String
        var doneLabel: String
        var doneNextTitle: String
        // A running rest has both dates; a paused rest has none and carries the remaining seconds
        var startsAt: Date?
        var endsAt: Date?
        var pausedSeconds: Int?
    }

    struct ContentState: Codable, Hashable {
        // Workout start corrected by pauses; nil while the workout is paused, then pausedSeconds is the elapsed time
        var startedAt: Date?
        var pausedSeconds: Int?
        var setsDone: Int
        var setsTotal: Int
        // Texts of the header's right side: the sets without a rest, the word before the workout time during a rest
        var setsText: String
        var elapsedTitle: String
        var title: String
        var nextTitle: String
        var nextText: String
        var rest: Rest?
    }
}
