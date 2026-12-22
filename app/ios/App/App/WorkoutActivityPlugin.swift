import ActivityKit
import Capacitor

@objc(WorkoutActivityPlugin)
class WorkoutActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WorkoutActivityPlugin"
    let jsName = "WorkoutActivity"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    // Calls run one after the other, so two quick calls never request two activities or apply updates out of order
    private var lastCall: Task<Void, Never>?

    @objc func show(_ call: CAPPluginCall) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            call.reject("Live Activities are disabled")
            return
        }
        let state = contentState(call)
        let content = ActivityContent(state: state, staleDate: state.rest?.endsAt)
        enqueue {
            // An activity of a previous app process may still run, so the system list decides, not a stored reference
            let activities = Activity<WorkoutActivityAttributes>.activities
            if let activity = activities.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
                await activity.update(content)
                call.resolve()
                return
            }
            // Ended or dismissed leftovers take no update: they go, and a new activity starts
            for activity in activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            do {
                _ = try Activity.request(attributes: WorkoutActivityAttributes(), content: content, pushType: nil)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        enqueue {
            for activity in Activity<WorkoutActivityAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve()
        }
    }

    private func enqueue(_ work: @escaping () async -> Void) {
        let previous = lastCall
        lastCall = Task {
            await previous?.value
            await work()
        }
    }

    private func contentState(_ call: CAPPluginCall) -> WorkoutActivityAttributes.ContentState {
        WorkoutActivityAttributes.ContentState(
            startedAt: date(call.getString("startedAt")),
            pausedSeconds: seconds(call.options["pausedSeconds"]),
            setsDone: call.getInt("setsDone", 0),
            setsTotal: call.getInt("setsTotal", 0),
            setsText: call.getString("setsText", ""),
            elapsedTitle: call.getString("elapsedTitle", ""),
            title: call.getString("title", ""),
            nextTitle: call.getString("nextTitle", ""),
            nextText: call.getString("nextText", ""),
            rest: call.getObject("rest").map(rest)
        )
    }

    private func rest(_ rest: JSObject) -> WorkoutActivityAttributes.Rest {
        WorkoutActivityAttributes.Rest(
            label: rest["label"] as? String ?? "",
            doneLabel: rest["doneLabel"] as? String ?? "",
            doneNextTitle: rest["doneNextTitle"] as? String ?? "",
            startsAt: date(rest["startsAt"] as? String),
            endsAt: date(rest["endsAt"] as? String),
            pausedSeconds: seconds(rest["pausedSeconds"])
        )
    }

    // JavaScript sends dates as toISOString(), which always has milliseconds
    private func date(_ text: String?) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return text.flatMap(formatter.date)
    }

    private func seconds(_ value: Any?) -> Int? {
        (value as? NSNumber)?.intValue
    }
}
