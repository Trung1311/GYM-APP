import Foundation
import UserNotifications
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

@objc(RestTimerPlugin)
public class RestTimerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RestTimerPlugin"
    public let jsName = "RestTimer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestBatteryExemption", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let alarmId = "gym-rest-done"

    @objc override public func checkPermissions(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let granted = settings.authorizationStatus == .authorized
                || settings.authorizationStatus == .provisional
                || settings.authorizationStatus == .ephemeral
            call.resolve(["granted": granted, "batteryUnrestricted": true])
        }
    }

    @objc override public func requestPermissions(_ call: CAPPluginCall) {
        let options: UNAuthorizationOptions = [.alert, .sound, .badge]
        UNUserNotificationCenter.current().requestAuthorization(options: options) { granted, _ in
            call.resolve(["granted": granted, "batteryUnrestricted": true])
        }
    }

    @objc public func requestBatteryExemption(_ call: CAPPluginCall) {
        call.resolve(["batteryUnrestricted": true])
    }

    @objc public func start(_ call: CAPPluginCall) {
        guard let endsAtMs = call.getDouble("endsAt") else {
            call.reject("Missing endsAt")
            return
        }
        let totalSeconds = call.getInt("totalSeconds") ?? 0
        let label = call.getString("label") ?? ""
        let endDate = Date(timeIntervalSince1970: endsAtMs / 1000.0)
        let remaining = endDate.timeIntervalSinceNow

        stopNativeState()

        if remaining > 0 {
            let content = UNMutableNotificationContent()
            content.title = "🔔 Hết giờ nghỉ!"
            content.body = label.isEmpty ? "Vào set tiếp theo ngay thôi!" : "Vào set tiếp theo · \(label)"
            content.sound = UNNotificationSound(named: UNNotificationSoundName("rest_alarm.wav"))
            if #available(iOS 15.0, *) {
                content.interruptionLevel = .timeSensitive
            }

            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1.0, remaining), repeats: false)
            let req = UNNotificationRequest(identifier: alarmId, content: content, trigger: trigger)
            UNUserNotificationCenter.current().add(req, withCompletionHandler: nil)

            #if canImport(ActivityKit)
            if #available(iOS 16.2, *) {
                if ActivityAuthorizationInfo().areActivitiesEnabled {
                    let attrs = RestTimerAttributes()
                    let state = RestTimerAttributes.ContentState(
                        endDate: endDate,
                        totalSeconds: totalSeconds,
                        label: label
                    )
                    let activityContent = ActivityContent(state: state, staleDate: endDate)
                    _ = try? Activity<RestTimerAttributes>.request(
                        attributes: attrs,
                        content: activityContent,
                        pushType: nil
                    )
                }
            }
            #endif
        }

        call.resolve(["started": true])
    }

    @objc public func stop(_ call: CAPPluginCall) {
        stopNativeState()
        call.resolve()
    }

    private func stopNativeState() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [alarmId])
        center.removeDeliveredNotifications(withIdentifiers: [alarmId])

        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            // Chốt danh sách trước khi chạy nền, nếu không sẽ tắt nhầm đồng hồ vừa được start() tạo mới.
            let running = Activity<RestTimerAttributes>.activities
            Task {
                for activity in running {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            }
        }
        #endif
    }
}
