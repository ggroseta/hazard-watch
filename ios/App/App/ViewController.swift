import Capacitor

// Registers Hazard Watch's own native plugin with Capacitor.
// Main.storyboard uses this class instead of CAPBridgeViewController.
class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
