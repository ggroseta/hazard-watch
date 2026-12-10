import WidgetKit
import SwiftUI

// Hazard Watch home screen widget: active Weather Service warnings for the
// location last checked in the app (shared through the App Group).
// Widget extension target: deployment target iOS 17, App Group below enabled.

private let appGroup = "group.com.chuckwagonapps.hazardwatch"
private let band = Color(red: 0x1f / 255, green: 0x3d / 255, blue: 0x47 / 255)
private let gold = Color(red: 0xe8 / 255, green: 0xb2 / 255, blue: 0x3a / 255)
private let alarm = Color(red: 0xd4 / 255, green: 0x2a / 255, blue: 0x20 / 255)

struct AlertEntry: TimelineEntry {
    let date: Date
    let label: String
    let events: [String]
    let severe: Bool
    let state: State
    enum State { case ok, notSet, failed }
}

private struct NWSAlerts: Decodable {
    struct Feature: Decodable {
        struct Props: Decodable { let event: String; let severity: String? }
        let properties: Props
    }
    let features: [Feature]
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> AlertEntry {
        AlertEntry(date: .now, label: "Cottonwood, AZ", events: ["Flash Flood Warning"], severe: true, state: .ok)
    }

    func getSnapshot(in context: Context, completion: @escaping (AlertEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        Task { completion(await load()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<AlertEntry>) -> Void) {
        Task {
            let entry = await load()
            // iOS decides the exact refresh time; this asks for about every 15 minutes.
            let next = Calendar.current.date(byAdding: .minute, value: entry.state == .failed ? 5 : 15, to: .now)!
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }

    private func load() async -> AlertEntry {
        guard let shared = UserDefaults(suiteName: appGroup), shared.object(forKey: "lat") != nil else {
            return AlertEntry(date: .now, label: "", events: [], severe: false, state: .notSet)
        }
        let lat = shared.double(forKey: "lat"), lon = shared.double(forKey: "lon")
        let label = shared.string(forKey: "label") ?? ""
        let url = URL(string: String(format: "https://api.weather.gov/alerts/active?point=%.4f,%.4f", lat, lon))!
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("application/geo+json", forHTTPHeaderField: "Accept")
        request.setValue("(hazard-watch widget)", forHTTPHeaderField: "User-Agent")
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
            let props = try JSONDecoder().decode(NWSAlerts.self, from: data).features.map(\.properties)
            let rank = ["Extreme": 0, "Severe": 1, "Moderate": 2, "Minor": 3]
            // Evacuation and shelter-in-place messages go first, then by severity.
            let evac = { (e: String) in e.range(of: "evacuat|shelter in place|civil danger|civil emergency|local area emergency", options: [.regularExpression, .caseInsensitive]) != nil }
            let order = { (p: NWSAlerts.Feature.Props) in (evac(p.event) ? -1 : rank[p.severity ?? ""] ?? 4) }
            let sorted = props.sorted { order($0) < order($1) }
            var seen = Set<String>()
            let events = sorted.map(\.event).filter { seen.insert($0).inserted }
            let severe = props.contains { $0.severity == "Extreme" || $0.severity == "Severe" || evac($0.event) }
            return AlertEntry(date: .now, label: label, events: events, severe: severe, state: .ok)
        } catch {
            return AlertEntry(date: .now, label: label, events: [], severe: false, state: .failed)
        }
    }
}

struct HazardWatchWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: AlertEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(entry.label.isEmpty ? "Hazard Watch" : entry.label)
                .font(.caption).fontWeight(.semibold)
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
            Spacer(minLength: 0)
            switch entry.state {
            case .notSet:
                Text("Open Hazard Watch and check a zip code.")
                    .font(.footnote).foregroundStyle(.white)
            case .failed:
                Text("Can't reach the Weather Service right now.")
                    .font(.footnote).foregroundStyle(.white)
            case .ok where entry.events.isEmpty:
                Text("All clear").font(.title2).fontWeight(.heavy).foregroundStyle(.white)
                Text("No active warnings").font(.caption).foregroundStyle(.white.opacity(0.85))
            case .ok:
                Text("\(entry.events.count)")
                    .font(.system(size: 34, weight: .heavy)).foregroundStyle(.white)
                ForEach(entry.events.prefix(family == .systemSmall ? 1 : 3), id: \.self) { event in
                    Text(event).font(.footnote).fontWeight(.semibold)
                        .foregroundStyle(.white).lineLimit(1)
                }
            }
            Text("Updated \(entry.date.formatted(date: .omitted, time: .shortened))")
                .font(.caption2).foregroundStyle(.white.opacity(0.7))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(for: .widget) {
            entry.severe ? alarm : (entry.events.isEmpty ? band : Color(red: 0xb8 / 255, green: 0x5a / 255, blue: 0x06 / 255))
        }
    }
}

struct HazardWatchWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HazardWatchWidget", provider: Provider()) { entry in
            HazardWatchWidgetView(entry: entry)
        }
        .configurationDisplayName("Hazard Watch")
        .description("Active weather warnings for the location you last checked.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

#Preview(as: .systemSmall) {
    HazardWatchWidget()
} timeline: {
    AlertEntry(date: .now, label: "Cottonwood, AZ 86326", events: ["Flash Flood Warning"], severe: true, state: .ok)
    AlertEntry(date: .now, label: "Cottonwood, AZ 86326", events: [], severe: false, state: .ok)
}
