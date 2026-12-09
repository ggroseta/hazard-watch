import Capacitor
import StoreKit

// Hazard Watch Plus through Apple's StoreKit 2 (no third-party service).
// The web code shows the paywall; this plugin loads prices, buys, restores and reports
// the active subscription. The app sends the subscription's transaction id to the alert
// server, which asks Apple's App Store Server API whether it is still active.
@objc(PlusStorePlugin)
public class PlusStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PlusStorePlugin"
    public let jsName = "PlusStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "current", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    static let productIds = ["hazardwatch.plus.yearly", "hazardwatch.plus.monthly"]
    private var updates: Task<Void, Never>?

    override public func load() {
        // Renewals, refunds, Ask to Buy approvals and purchases made on another device
        // arrive here; finish them and tell the web code what's active now.
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result { await transaction.finish() }
                guard let self else { return }
                self.notifyListeners("plusChanged", data: await PlusStorePlugin.active())
            }
        }
    }

    deinit { updates?.cancel() }

    @objc func products(_ call: CAPPluginCall) {
        Task {
            do {
                let found = try await Product.products(for: PlusStorePlugin.productIds)
                let list = PlusStorePlugin.productIds.compactMap { id in found.first { $0.id == id } }.map { p -> [String: Any] in
                    var period = ""
                    if let unit = p.subscription?.subscriptionPeriod.unit {
                        switch unit {
                        case .year: period = "year"
                        case .month: period = "month"
                        case .week: period = "week"
                        case .day: period = "day"
                        @unknown default: period = ""
                        }
                    }
                    return ["id": p.id, "title": p.displayName, "price": p.displayPrice, "period": period]
                }
                call.resolve(["products": list])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), PlusStorePlugin.productIds.contains(id) else {
            call.reject("Unknown product")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("Plus isn't available to buy right now.")
                    return
                }
                switch try await product.purchase() {
                case .success(.verified(let transaction)):
                    await transaction.finish()
                    call.resolve(["status": "purchased", "transactionId": String(transaction.originalID)])
                case .success(.unverified(_, let error)):
                    call.reject("The App Store couldn't confirm the purchase: \(error.localizedDescription)")
                case .pending:
                    call.resolve(["status": "pending"]) // Ask to Buy, or a payment that needs action
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    call.resolve(["status": "cancelled"])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func current(_ call: CAPPluginCall) {
        Task { call.resolve(await PlusStorePlugin.active()) }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync() // asks the person to sign in if needed
            } catch StoreKitError.userCancelled {
                call.resolve(["cancelled": true])
                return
            } catch {
                call.reject(error.localizedDescription)
                return
            }
            call.resolve(await PlusStorePlugin.active())
        }
    }

    // The newest active Plus subscription on this Apple ID, if any.
    static func active() async -> [String: Any] {
        var best: Transaction?
        for await result in Transaction.currentEntitlements {
            guard case .verified(let t) = result, productIds.contains(t.productID), t.revocationDate == nil else { continue }
            if best == nil || (t.expirationDate ?? .distantFuture) > (best?.expirationDate ?? .distantFuture) { best = t }
        }
        guard let t = best else { return ["active": false] }
        var out: [String: Any] = ["active": true, "transactionId": String(t.originalID), "productId": t.productID]
        if let end = t.expirationDate { out["expires"] = end.timeIntervalSince1970 * 1000 }
        return out
    }
}
