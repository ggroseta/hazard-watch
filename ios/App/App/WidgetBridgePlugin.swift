import Capacitor
import WidgetKit

// Lets the web code tell the home screen widget which location to show.
// The widget reads it from the shared App Group and fetches warnings itself.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setLocation", returnType: CAPPluginReturnPromise)
    ]

    static let appGroup = "group.com.chuckwagonapps.hazardwatch"

    @objc func setLocation(_ call: CAPPluginCall) {
        guard let lat = call.getDouble("lat"), let lon = call.getDouble("lon") else {
            call.reject("lat and lon are required")
            return
        }
        guard let shared = UserDefaults(suiteName: WidgetBridgePlugin.appGroup) else {
            call.reject("App Group \(WidgetBridgePlugin.appGroup) is not set up")
            return
        }
        shared.set(lat, forKey: "lat")
        shared.set(lon, forKey: "lon")
        shared.set(call.getString("label") ?? "", forKey: "label")
        shared.set(call.getString("zip") ?? "", forKey: "zip")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
