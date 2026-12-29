import UIKit
import UserNotifications
import Capacitor

class CustomViewController: CAPBridgeViewController, UNUserNotificationCenterDelegate {
    override open func viewDidLoad() {
        super.viewDidLoad()
        UNUserNotificationCenter.current().delegate = self
    }

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(RestTimerPlugin())
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        if #available(iOS 14.0, *) {
            completionHandler([.banner, .sound, .list])
        } else {
            completionHandler([.alert, .sound])
        }
    }
}
