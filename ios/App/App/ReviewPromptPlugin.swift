import Capacitor
import StoreKit
import UIKit

/// Asks for an App Store rating right after something went well.
/// iOS decides whether the rating sheet actually appears (at most three times a year),
/// so this only chooses the moment: the `after`th good moment, once per app version.
@MainActor
enum ReviewPrompt {
    private static let countKey = "reviewPrompt.goodMoments"
    private static let askedVersionKey = "reviewPrompt.askedVersion"

    static func goodMoment(after threshold: Int = 3) {
        // Screenshot, demo and UI-test runs launch with flags; never ask there.
        guard ProcessInfo.processInfo.arguments.count <= 1 else { return }
        let defaults = UserDefaults.standard
        let count = defaults.integer(forKey: countKey) + 1
        defaults.set(count, forKey: countKey)
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        guard count >= threshold, defaults.string(forKey: askedVersionKey) != version else { return }
        Task { @MainActor in
            // Let what just happened on screen settle first.
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            guard let scene = UIApplication.shared.connectedScenes
                .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene else { return }
            UserDefaults.standard.set(version, forKey: askedVersionKey)
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview(in: scene)
            }
        }
    }
}

/// Lets the web code report a good moment: a place saved, an alert opened.
@objc(ReviewPromptPlugin)
public class ReviewPromptPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ReviewPromptPlugin"
    public let jsName = "ReviewPrompt"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "goodMoment", returnType: CAPPluginReturnPromise)
    ]

    @objc func goodMoment(_ call: CAPPluginCall) {
        let after = max(1, call.getInt("after") ?? 3)
        Task { @MainActor in
            ReviewPrompt.goodMoment(after: after)
            call.resolve()
        }
    }
}
