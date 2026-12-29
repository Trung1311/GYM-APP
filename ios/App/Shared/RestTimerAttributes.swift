import Foundation
#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
public struct RestTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var endDate: Date
        public var totalSeconds: Int
        public var label: String

        public init(endDate: Date, totalSeconds: Int, label: String) {
            self.endDate = endDate
            self.totalSeconds = totalSeconds
            self.label = label
        }
    }

    public init() {}
}
#endif
