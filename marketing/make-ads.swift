// Builds the Hazard Watch ad images in marketing/ads from the app screens in marketing/screens.
// Run from the "hazard-watch" folder:  swift marketing/make-ads.swift
import AppKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let screens = root.appendingPathComponent("store")
// LAUNCH=1 swift marketing/make-ads.swift  -> "Free on the App Store" versions in marketing/ads/launch
let launch = ProcessInfo.processInfo.environment["LAUNCH"] == "1"
let out = root.appendingPathComponent(launch ? "marketing/ads/launch" : "marketing/ads")

func rgb(_ hex: UInt32) -> NSColor {
    NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
}
let canvas = rgb(0xF6F2EA), ink = rgb(0x1F1C18), muted = rgb(0x7C746A)
let accent = rgb(0x1F3D47), soft = rgb(0xDCE6E8)
let ctaText = launch ? "Free on the App Store" : "Coming soon to the App Store"

func serif(_ size: CGFloat, _ weight: NSFont.Weight = .semibold) -> NSFont {
    let base = NSFont.systemFont(ofSize: size, weight: weight)
    if let d = base.fontDescriptor.withDesign(.serif), let f = NSFont(descriptor: d, size: size) { return f }
    return base
}

struct Ad {
    let file: String        // output name
    let screen: String      // screen in marketing/screens
    let cropTop: CGFloat    // fraction of the screen's height to start at (skip status bar etc.)
    let cropBottom: CGFloat // fraction of the screen's height to stop at (hide keyboard etc.)
    let eyebrow: String
    let headline: String
    let sub: String
}

let ads: [Ad] = [
    Ad(file: "1-one-board", screen: "screenshot-1-board.png", cropTop: 0.30, cropBottom: 1.0,
       eyebrow: "EVERY HAZARD, ONE SCREEN",
       headline: "Is anything coming? Check in one glance.",
       sub: "Tornado, flood, wildfire, heat and winter warnings from the National Weather Service."),
    Ad(file: "2-rivers", screen: "screenshot-3-rivers.png", cropTop: 0.0, cropBottom: 0.75,
       eyebrow: "RIVERS AND CREEKS",
       headline: "See the creek rising before it reaches the road.",
       sub: "Live water levels from U.S. Geological Survey gauges near you."),
    Ad(file: "3-who-to-call", screen: "screenshot-2-who-to-call.png", cropTop: 0.0, cropBottom: 0.80,
       eyebrow: "WHO TO CALL",
       headline: "Know who to call before the storm.",
       sub: "City, county, state and federal contacts for every U.S. town."),
    Ad(file: "4-family-places", screen: "screenshot-1-board.png", cropTop: 0.0, cropBottom: 0.62,
       eyebrow: "FAMILY IN OTHER STATES",
       headline: "Watch their weather too.",
       sub: "With Plus, get alerts for up to 5 places: home, family, a cabin."),
]

let icon = NSImage(contentsOf: root.appendingPathComponent("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"))

func draw(_ text: String, font: NSFont, color: NSColor, in rect: NSRect, kern: CGFloat = 0, lineHeight: CGFloat = 1.1) -> CGFloat {
    let p = NSMutableParagraphStyle()
    p.lineHeightMultiple = lineHeight
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color, .paragraphStyle: p, .kern: kern]
    let s = NSAttributedString(string: text, attributes: attrs)
    let h = s.boundingRect(with: NSSize(width: rect.width, height: 10_000), options: [.usesLineFragmentOrigin]).height
    s.draw(with: NSRect(x: rect.minX, y: rect.minY, width: rect.width, height: h), options: [.usesLineFragmentOrigin])
    return ceil(h)
}

/// One ad at the given size. Coordinates run top-down (flipped context).
func render(_ ad: Ad, width W: CGFloat, height H: CGFloat, suffix: String) throws {
    guard let shot = NSImage(contentsOf: screens.appendingPathComponent(ad.screen)),
          let cg = shot.cgImage(forProposedRect: nil, context: nil, hints: nil) else { throw NSError(domain: ad.screen, code: 1) }
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W), pixelsHigh: Int(H), bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                               bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!
    let flipped = NSGraphicsContext(cgContext: ctx.cgContext, flipped: true)
    ctx.cgContext.translateBy(x: 0, y: H)
    ctx.cgContext.scaleBy(x: 1, y: -1)
    NSGraphicsContext.current = flipped

    canvas.setFill(); NSRect(x: 0, y: 0, width: W, height: H).fill()
    // soft terracotta circle behind the phone
    soft.setFill()
    let story = H > W * 1.5
    let circleD = W * 1.05
    NSBezierPath(ovalIn: NSRect(x: (W - circleD) / 2, y: H - circleD * (story ? 0.82 : 0.62), width: circleD, height: circleD)).fill()

    let margin: CGFloat = 84
    var y: CGFloat = story ? 190 : 92
    y += draw(ad.eyebrow, font: .systemFont(ofSize: story ? 30 : 26, weight: .bold), color: accent,
              in: NSRect(x: margin, y: y, width: W - 2 * margin, height: 0), kern: 3) + 18
    y += draw(ad.headline, font: serif(story ? 86 : 70), color: ink,
              in: NSRect(x: margin, y: y, width: W - 2 * margin, height: 0), lineHeight: 1.0) + 20
    y += draw(ad.sub, font: .systemFont(ofSize: story ? 38 : 32), color: muted,
              in: NSRect(x: margin, y: y, width: W - 2 * margin - (story ? 0 : 40), height: 0), lineHeight: 1.15) + (story ? 70 : 48)

    // phone: the cropped screen with rounded corners and a dark rim, running off the bottom edge
    let pxW = CGFloat(cg.width), pxH = CGFloat(cg.height)
    let crop = CGRect(x: 0, y: pxH * ad.cropTop, width: pxW, height: pxH * (ad.cropBottom - ad.cropTop))
    let phoneW = W * (story ? 0.78 : 0.66)
    let scale = phoneW / pxW
    let phoneX = (W - phoneW) / 2
    let bottomSpace: CGFloat = story ? 210 : 0
    let available = H - y - bottomSpace
    let shownH = min(crop.height * scale, available + 60)
    let rim: CGFloat = 14
    let radius: CGFloat = 58
    let phoneRect = NSRect(x: phoneX - rim, y: y - rim, width: phoneW + 2 * rim, height: shownH + 2 * rim + 200)
    NSGraphicsContext.saveGraphicsState()
    let shadow = NSShadow(); shadow.shadowBlurRadius = 40; shadow.shadowOffset = NSSize(width: 0, height: -12)
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.18); shadow.set()
    ink.setFill(); NSBezierPath(roundedRect: phoneRect, xRadius: radius + rim, yRadius: radius + rim).fill()
    NSGraphicsContext.restoreGraphicsState()
    let screenRect = NSRect(x: phoneX, y: y, width: phoneW, height: shownH + 200)
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(roundedRect: screenRect, xRadius: radius, yRadius: radius).addClip()
    canvas.setFill(); screenRect.fill()
    if let part = cg.cropping(to: crop.integral) {
        let partImg = NSImage(cgImage: part, size: NSSize(width: crop.width, height: crop.height))
        partImg.draw(in: NSRect(x: phoneX, y: y, width: phoneW, height: crop.height * scale),
                     from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true, hints: nil)
    }
    NSGraphicsContext.restoreGraphicsState()

    // brand bar: icon, name, and where to get it
    let barH: CGFloat = story ? 150 : 120
    let barY = H - barH
    if story || true {
        canvas.setFill()
        NSRect(x: 0, y: barY, width: W, height: barH).fill()
        rgb(0xE3DCCF).setFill(); NSRect(x: 0, y: barY, width: W, height: 2).fill()
    }
    let iconS: CGFloat = story ? 86 : 72
    let iconRect = NSRect(x: margin, y: barY + (barH - iconS) / 2, width: iconS, height: iconS)
    if let icon {
        NSGraphicsContext.saveGraphicsState()
        NSBezierPath(roundedRect: iconRect, xRadius: iconS * 0.225, yRadius: iconS * 0.225).addClip()
        icon.draw(in: iconRect, from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true, hints: nil)
        NSGraphicsContext.restoreGraphicsState()
    }
    _ = draw("Hazard Watch", font: serif(story ? 44 : 38), color: ink,
             in: NSRect(x: iconRect.maxX + 22, y: barY + barH / 2 - (story ? 44 : 38) * 0.72, width: 500, height: 0))
    let cta = ctaText
    let ctaFont = NSFont.systemFont(ofSize: story ? 30 : 26, weight: .semibold)
    let ctaW = (cta as NSString).size(withAttributes: [.font: ctaFont]).width + 56
    let ctaH: CGFloat = story ? 70 : 60
    let ctaRect = NSRect(x: W - margin - ctaW, y: barY + (barH - ctaH) / 2, width: ctaW, height: ctaH)
    ink.setFill(); NSBezierPath(roundedRect: ctaRect, xRadius: ctaH / 2, yRadius: ctaH / 2).fill()
    _ = draw(cta, font: ctaFont, color: canvas,
             in: NSRect(x: ctaRect.minX + 28, y: ctaRect.minY + (ctaH - ctaFont.pointSize * 1.25) / 2, width: ctaW, height: 0))

    NSGraphicsContext.restoreGraphicsState()
    let data = rep.representation(using: .png, properties: [:])!
    try data.write(to: out.appendingPathComponent("\(ad.file)-\(suffix).png"))
}

try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for ad in ads {
    try render(ad, width: 1080, height: 1350, suffix: "feed")   // Instagram / Facebook feed (4:5)
    try render(ad, width: 1080, height: 1920, suffix: "story")  // Stories, Reels, TikTok, Pinterest (9:16)
}
print("Made \(ads.count * 2) ads in marketing/ads")
