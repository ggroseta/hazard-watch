import Capacitor

// Registers Hazard Watch's own native plugins (widget bridge, StoreKit, rating prompt) with Capacitor.
// Main.storyboard uses this class instead of CAPBridgeViewController.
class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(PlusStorePlugin())
        bridge?.registerPluginInstance(ReviewPromptPlugin())
    }
}
