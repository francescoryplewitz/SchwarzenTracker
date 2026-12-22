import ActivityKit
import SwiftUI
import WidgetKit

private let mint = Color(red: 0, green: 168 / 255, blue: 132 / 255)
private let navy = Color(red: 4 / 255, green: 13 / 255, blue: 22 / 255)
private let muted = Color.white.opacity(0.64)

private enum RestPhase {
    case none
    case running(ClosedRange<Date>)
    case paused(Int)
    case done
}

private func clock(_ seconds: Int) -> String {
    let tail = String(format: "%02d", seconds % 60)
    if seconds < 3600 { return "\(seconds / 60):\(tail)" }
    return "\(seconds / 3600):\(String(format: "%02d", seconds / 60 % 60)):\(tail)"
}

// A system timer text takes all the width it gets, so a hidden text of the same length gives it its size
private struct TimerText: View {
    let interval: ClosedRange<Date>
    let countsDown: Bool
    let alignment: Alignment

    // The view is only drawn again on an update, so a count-up reserves the width it reaches within ten minutes
    private var widest: Int {
        countsDown ? Int(interval.upperBound.timeIntervalSinceNow) : Int(-interval.lowerBound.timeIntervalSinceNow) + 600
    }

    var body: some View {
        Text(clock(max(widest, 0)).replacingOccurrences(of: "[0-9]", with: "0", options: .regularExpression))
            .hidden()
            .overlay(alignment: alignment) {
                Text(timerInterval: interval, countsDown: countsDown)
                    .multilineTextAlignment(alignment == .trailing ? .trailing : .leading)
            }
    }
}

private struct ActivityParts {
    let state: WorkoutActivityAttributes.ContentState
    let phase: RestPhase

    init(_ context: ActivityViewContext<WorkoutActivityAttributes>) {
        state = context.state
        phase = ActivityParts.phase(of: context)
    }

    private static func phase(of context: ActivityViewContext<WorkoutActivityAttributes>) -> RestPhase {
        guard let rest = context.state.rest else { return .none }
        guard let startsAt = rest.startsAt, let endsAt = rest.endsAt else { return .paused(rest.pausedSeconds ?? 0) }
        if context.isStale || endsAt <= Date() || startsAt >= endsAt { return .done }
        return .running(startsAt...endsAt)
    }

    var isResting: Bool {
        if case .none = phase { return false }
        return true
    }

    private var titleText: String {
        switch phase {
        case .none: return state.title
        case .done: return state.rest!.doneLabel
        default: return state.rest!.label
        }
    }

    private var nextTitleText: String {
        if case .done = phase { return state.rest!.doneNextTitle }
        return state.nextTitle
    }

    var icon: some View {
        Image(systemName: "dumbbell.fill").foregroundStyle(mint)
    }

    var title: some View {
        HStack(spacing: 6) {
            icon
            Text(titleText).foregroundStyle(isResting ? mint : .white)
        }
        .font(.system(size: 13, weight: .medium))
        .lineLimit(1)
        // Next to the camera of the island the label shrinks instead of being cut off
        .minimumScaleFactor(0.7)
        .layoutPriority(1)
    }

    @ViewBuilder func elapsed(_ alignment: Alignment) -> some View {
        if let startedAt = state.startedAt {
            TimerText(interval: startedAt...startedAt.addingTimeInterval(8 * 3600), countsDown: false, alignment: alignment)
        } else {
            Text(clock(state.pausedSeconds ?? 0))
        }
    }

    @ViewBuilder func countdown(_ alignment: Alignment) -> some View {
        switch phase {
        case .running(let interval): TimerText(interval: interval, countsDown: true, alignment: alignment)
        case .paused(let seconds): Text(clock(seconds))
        default: Text(clock(0))
        }
    }

    var sets: some View {
        Text("\(state.setsDone)/\(state.setsTotal)").foregroundStyle(muted)
    }

    // Right side of the header: the sets without a rest, the workout time during a rest
    @ViewBuilder var side: some View {
        Group {
            if isResting {
                // Without room for the word only the time stays
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 4) {
                        Text(state.elapsedTitle)
                        elapsed(.trailing)
                    }
                    elapsed(.trailing)
                }
            } else {
                Text(state.setsText)
            }
        }
        .font(.system(size: 13, weight: .medium))
        .monospacedDigit()
        .foregroundStyle(muted)
        .lineLimit(1)
    }

    @ViewBuilder var bigTime: some View {
        Group {
            if isResting {
                countdown(.leading).foregroundStyle(mint)
            } else {
                elapsed(.leading).foregroundStyle(.white)
            }
        }
        .font(.system(size: 44, weight: .semibold))
        .monospacedDigit()
    }

    var next: some View {
        VStack(alignment: .trailing, spacing: 2) {
            Text(nextTitleText).font(.system(size: 12)).foregroundStyle(muted)
            Text(state.nextText).font(.system(size: 16, weight: .semibold)).foregroundStyle(.white)
        }
        .lineLimit(1)
    }

    @ViewBuilder var bar: some View {
        Group {
            switch phase {
            case .none:
                ProgressView(value: Double(min(state.setsDone, state.setsTotal)), total: Double(max(state.setsTotal, 1)))
            case .running(let interval):
                ProgressView(timerInterval: interval, countsDown: false, label: { EmptyView() }, currentValueLabel: { EmptyView() })
            case .paused:
                ProgressView(value: 0)
            case .done:
                ProgressView(value: 1)
            }
        }
        .progressViewStyle(.linear)
        .tint(mint)
    }

    var main: some View {
        VStack(spacing: 10) {
            HStack(alignment: .bottom) {
                bigTime
                Spacer(minLength: 12)
                next
            }
            bar
        }
    }

    var compactLeading: some View {
        HStack(spacing: 5) {
            icon
            elapsed(.leading).foregroundStyle(.white)
        }
        .font(.system(size: 14, weight: .semibold))
        .monospacedDigit()
    }

    @ViewBuilder var compactTrailing: some View {
        Group {
            if isResting {
                countdown(.trailing).foregroundStyle(mint)
            } else {
                sets
            }
        }
        .font(.system(size: 14, weight: .semibold))
        .monospacedDigit()
    }

    @ViewBuilder var minimal: some View {
        if isResting {
            countdown(.center).foregroundStyle(mint).font(.system(size: 11, weight: .semibold)).monospacedDigit()
        } else {
            icon
        }
    }
}

struct WorkoutActivityLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
            let parts = ActivityParts(context)
            VStack(spacing: 8) {
                HStack {
                    parts.title
                    Spacer()
                    parts.side
                }
                parts.main
            }
            .padding(16)
            .activityBackgroundTint(navy)
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let parts = ActivityParts(context)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading, priority: 1) {
                    parts.title.padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    parts.side.padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    parts.main.padding(.horizontal, 4)
                }
            } compactLeading: {
                parts.compactLeading
            } compactTrailing: {
                parts.compactTrailing
            } minimal: {
                parts.minimal
            }
        }
    }
}
