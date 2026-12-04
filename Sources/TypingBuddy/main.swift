import AppKit
import SwiftUI

@main
struct TypingBuddyMain {
    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.accessory)
        app.run()
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var companionPanel: NSPanel!
    private var statsPanel: NSPanel?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let image = NSImage(data: Data(base64Encoded: PenguinArtwork.base64)!)!
        let view = CompanionView(image: image) { [weak self] in self?.showStats() }
        let panel = NSPanel(
            contentRect: NSRect(x: 0, y: 0, width: 112, height: 142),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.contentView = NSHostingView(rootView: view)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.isMovableByWindowBackground = true
        panel.hidesOnDeactivate = false
        panel.center()
        panel.orderFrontRegardless()
        companionPanel = panel
    }

    private func showStats() {
        if let existing = statsPanel {
            existing.makeKeyAndOrderFront(nil)
            return
        }
        let panel = NSPanel(
            contentRect: NSRect(x: 0, y: 0, width: 620, height: 590),
            styleMask: [.titled, .closable, .utilityWindow],
            backing: .buffered,
            defer: false
        )
        panel.title = "Typing Buddy · Statistics"
        panel.titlebarAppearsTransparent = true
        panel.isMovableByWindowBackground = true
        panel.isReleasedWhenClosed = false
        panel.center()
        panel.contentView = NSHostingView(rootView: StatisticsDashboard())
        panel.makeKeyAndOrderFront(nil)
        statsPanel = panel
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}

struct CompanionView: View {
    let image: NSImage
    let onClick: () -> Void

    var body: some View {
        VStack(spacing: 3) {
            Text("—")
                .font(.system(size: 13, weight: .semibold, design: .rounded).monospacedDigit())
                .foregroundStyle(.white.opacity(0.9))
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .background(.black.opacity(0.58), in: RoundedRectangle(cornerRadius: 7))
            Button(action: onClick) {
                Image(nsImage: image)
                    .resizable()
                    .interpolation(.none)
                    .frame(width: 102, height: 102)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help("Open typing statistics")
        }
        .padding(4)
        .background(Color.clear)
    }
}

struct StatisticsDashboard: View {
    @State private var selectedRange = "Today"
    private let ranges = ["Today", "7 days", "30 days"]

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Typing overview").font(.system(size: 25, weight: .semibold))
                    Text("Your activity, kept private on this Mac.")
                        .font(.system(size: 12)).foregroundStyle(.secondary)
                }
                Spacer()
                Text("MONITOR NOT CONNECTED")
                    .font(.system(size: 9, weight: .medium, design: .monospaced))
                    .tracking(1)
                    .padding(.horizontal, 9).padding(.vertical, 6)
                    .background(Color.secondary.opacity(0.12), in: Capsule())
            }

            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                MetricCard(title: "CURRENT WPM", value: "—", detail: "Waiting for keyboard monitor")
                MetricCard(title: "SESSION AVERAGE", value: "—", detail: "No session recorded")
                MetricCard(title: "PEAK WPM", value: "—", detail: "Today's best")
                MetricCard(title: "SESSION TIME", value: "—", detail: "Active typing time")
            }

            VStack(alignment: .leading, spacing: 13) {
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Typing speed").font(.system(size: 15, weight: .semibold))
                        Text("Words per minute over time").font(.system(size: 11)).foregroundStyle(.secondary)
                    }
                    Spacer()
                    Picker("Range", selection: $selectedRange) {
                        ForEach(ranges, id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.segmented).frame(width: 190)
                }
                ActivityGraph()
                    .frame(height: 150)
            }
            .padding(16)
            .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 13))

            HStack(spacing: 10) {
                SecondaryStat(title: "WORDS TYPED", value: "—")
                SecondaryStat(title: "ACTIVE STREAK", value: "—")
                SecondaryStat(title: "DAILY GOAL", value: "Not set")
            }

            HStack(alignment: .center) {
                Image(systemName: "lock.shield").foregroundStyle(.secondary)
                Text("Typing Buddy will store typing statistics only. It will never save what you type.")
                    .font(.system(size: 10)).foregroundStyle(.secondary)
                Spacer()
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(minWidth: 560, minHeight: 540)
        .background(Color(nsColor: .windowBackgroundColor))
    }
}

struct MetricCard: View {
    let title: String
    let value: String
    let detail: String

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(title).font(.system(size: 9, weight: .medium, design: .monospaced)).tracking(1).foregroundStyle(.secondary)
            Text(value).font(.system(size: 29, weight: .semibold, design: .rounded).monospacedDigit())
            Text(detail).font(.system(size: 10)).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 12))
    }
}

struct SecondaryStat: View {
    let title: String
    let value: String
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.system(size: 9, weight: .medium, design: .monospaced)).foregroundStyle(.secondary)
            Text(value).font(.system(size: 14, weight: .medium))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 10))
    }
}

struct ActivityGraph: View {
    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height
            ZStack {
                ForEach(0..<4) { row in
                    Path { path in
                        let y = CGFloat(row) * height / 3
                        path.move(to: CGPoint(x: 0, y: y))
                        path.addLine(to: CGPoint(x: width, y: y))
                    }
                    .stroke(Color.secondary.opacity(0.17), style: StrokeStyle(lineWidth: 1, dash: [3, 4]))
                }
                VStack(spacing: 6) {
                    Image(systemName: "chart.xyaxis.line")
                        .font(.system(size: 22, weight: .light))
                    Text("Your graph will appear here")
                        .font(.system(size: 11, weight: .medium))
                    Text("Start typing with monitoring enabled to build your history.")
                        .font(.system(size: 10)).foregroundStyle(.secondary)
                }
                .foregroundStyle(.secondary)
            }
        }
    }
}

enum PenguinArtwork {
    static let base64 = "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"
}
