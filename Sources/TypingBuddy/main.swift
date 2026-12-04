import AppKit
import Combine
import SwiftUI
import ServiceManagement
import UniformTypeIdentifiers
// Native companion UI and desktop integration.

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
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private var companionPanel: NSPanel!
    private var statsPanel: NSPanel?
    private var statusItem: NSStatusItem!
    private let store = BuddyStore.shared
    private var settingsCancellable: AnyCancellable?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let image = NSImage(data: Data(base64Encoded: PenguinArtwork.base64)!)!
        let view = CompanionView(image: image) { [weak self] in self?.showStats() }
        let panel = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 124, height: 158), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.contentView = NSHostingView(rootView: view)
        panel.isOpaque = false; panel.backgroundColor = .clear; panel.hasShadow = false
        panel.level = .floating; panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.isMovableByWindowBackground = true; panel.hidesOnDeactivate = false
        if let x = store.settings.positionX, let y = store.settings.positionY {
            panel.setFrameOrigin(NSPoint(x: x, y: y))
        } else { panel.center() }
        panel.delegate = self
        panel.orderFrontRegardless()
        companionPanel = panel
        buildMenuBar()
        settingsCancellable = store.$settings.sink { [weak self] settings in
            DispatchQueue.main.async {
                guard let self else { return }
                if settings.profile == "Hidden" { self.companionPanel.orderOut(nil) }
                else { self.companionPanel.orderFrontRegardless() }
                if settings.profile == "Sleep" { self.store.mood = "sleeping" }
                else if settings.profile == "Normal" && self.store.mood == "sleeping" { self.store.mood = "content" }
            }
        }
    }
    private func buildMenuBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.title = "🐧"
        let menu = NSMenu()
        menu.addItem(NSMenuItem(title: "Open Typing Buddy", action: #selector(showStatsAction), keyEquivalent: ""))
        menu.addItem(NSMenuItem(title: "Show / Hide Penguin", action: #selector(togglePenguin), keyEquivalent: ""))
        menu.addItem(NSMenuItem(title: "Pause Keyboard Monitoring", action: #selector(toggleMonitoring), keyEquivalent: ""))
        menu.addItem(.separator())
        menu.addItem(NSMenuItem(title: "Quit Typing Buddy", action: #selector(quitApp), keyEquivalent: "q"))
        for item in menu.items { item.target = self }
        statusItem.menu = menu
    }
    @objc private func showStatsAction() { showStats() }
    @objc private func togglePenguin() { companionPanel.isVisible ? companionPanel.orderOut(nil) : companionPanel.orderFrontRegardless() }
    @objc private func toggleMonitoring() { store.setMonitoring(!store.settings.monitoringEnabled) }
    @objc private func quitApp() { NSApp.terminate(nil) }
    private func showStats() {
        if let existing = statsPanel { existing.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true); return }
        let panel = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 760, height: 780), styleMask: [.titled, .closable, .miniaturizable, .utilityWindow], backing: .buffered, defer: false)
        panel.title = "Typing Buddy"
        panel.titlebarAppearsTransparent = true; panel.isMovableByWindowBackground = true
        panel.isReleasedWhenClosed = false; panel.center()
        panel.contentView = NSHostingView(rootView: StatisticsDashboard())
        panel.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true); statsPanel = panel
    }
    func windowDidMove(_ notification: Notification) {
        guard let window = notification.object as? NSWindow, window === companionPanel else { return }
        store.settings.positionX = window.frame.origin.x
        store.settings.positionY = window.frame.origin.y
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}

struct CompanionView: View {
    @ObservedObject private var store = BuddyStore.shared
    let image: NSImage
    let onClick: () -> Void
    @State private var waving = false
    private var moodFace: String {
        switch store.mood { case "focused": return "◉"; case "sleepy": return "z"; case "sleeping": return "zᶻ"; default: return "•" }
    }
    var body: some View {
        VStack(spacing: 2) {
            if store.settings.showWPM {
                VStack(spacing: 1) {
                    Text("\(store.currentWPM)").font(.system(size: 19, weight: .semibold, design: .monospaced).monospacedDigit())
                    Text("WPM").font(.system(size: 8, weight: .medium, design: .monospaced)).tracking(1)
                }
                .foregroundStyle(.white)
                .padding(.horizontal, 12).padding(.vertical, 5)
                .background(.black.opacity(0.68), in: RoundedRectangle(cornerRadius: 8))
            }
            Button(action: onClick) {
                ZStack(alignment: .topTrailing) {
                    Image(nsImage: image).resizable().interpolation(.none)
                        .frame(width: 102 * store.settings.penguinScale, height: 102 * store.settings.penguinScale)
                    if let item = store.stats.equipped, let symbol = ShopItems.items.first(where: { $0.id == item })?.symbol {
                        Text(symbol).font(.system(size: 23)).offset(x: 8, y: -5)
                    }
                    if store.mood == "sleeping" { Text("z z").font(.system(size: 11, weight: .bold)).foregroundStyle(.white).offset(x: 20, y: -18) }
                }
                .opacity(store.settings.opacity)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain).help("Click for lifetime statistics")
            Text(store.mood == "focused" ? "focused" : store.mood == "sleeping" ? "sleeping" : store.mood == "sleepy" ? "sleepy" : "content")
                .font(.system(size: 9, design: .rounded)).foregroundStyle(.white.opacity(0.75))
        }
        .padding(5)
        .contextMenu {
            Button("Open typing statistics", action: onClick)
            Button("Wave hello") { waving = true; store.mood = "happy"; DispatchQueue.main.asyncAfter(deadline: .now() + 2) { waving = false; store.mood = "content" } }
            Button("Let the penguin sleep") { store.mood = "sleeping" }
            Button("Wake up") { store.mood = "content" }
            Divider()
            Toggle("Show WPM", isOn: $store.settings.showWPM)
            Toggle("Follow cursor", isOn: $store.settings.cursorFollowing)
        }
        .scaleEffect(waving ? 1.04 : 1)
        .animation(.easeInOut(duration: 0.35).repeatCount(waving ? 4 : 0, autoreverses: true), value: waving)
    }
}

struct StatisticsDashboard: View {
    @ObservedObject private var store = BuddyStore.shared
    @State private var showingSettings = false
    @State private var showingShop = false
    @State private var showingResetAlert = false
    private let columns = [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())]
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Your typing life").font(.system(size: 25, weight: .semibold))
                        Text("Lifetime records, kept on this Mac.").font(.system(size: 12)).foregroundStyle(.secondary)
                    }
                    Spacer()
                    Text(store.settings.monitoringEnabled ? store.monitoringStatus : "MONITORING PAUSED")
                        .font(.system(size: 9, weight: .medium, design: .monospaced)).lineLimit(2).multilineTextAlignment(.trailing)
                        .foregroundStyle(store.settings.monitoringEnabled ? .green : .secondary).frame(maxWidth: 190)
                }
                LazyVGrid(columns: columns, spacing: 10) {
                    MetricCard(title: "CURRENT SPEED", value: "\(store.currentWPM) WPM", detail: "Live typing rate")
                    MetricCard(title: "LIFETIME AVERAGE", value: "\(store.averageWPM) WPM", detail: "Across active time")
                    MetricCard(title: "PEAK SPEED", value: "\(store.stats.peakWPM) WPM", detail: "Personal record")
                    MetricCard(title: "WORDS TYPED", value: store.stats.words.formatted(), detail: "Lifetime estimate")
                    MetricCard(title: "KEYS PRESSED", value: store.stats.totalKeys.formatted(), detail: "No text recorded")
                    MetricCard(title: "SPACEBAR", value: store.stats.spaces.formatted(), detail: "Space presses")
                    MetricCard(title: "UNIQUE LETTERS", value: "\(store.stats.letters.count) / 26", detail: "Distinct letters seen")
                    MetricCard(title: "BACKSPACES", value: store.stats.backspaces.formatted(), detail: "Corrections")
                    MetricCard(title: "ACTIVE TIME", value: store.activeTimeLabel, detail: "\(store.stats.sessions) sessions")
                }
                VStack(alignment: .leading, spacing: 12) {
                    HStack { Text("Typing activity").font(.system(size: 15, weight: .semibold)); Spacer(); Text("LAST 14 DAYS").font(.system(size: 9, design: .monospaced)).foregroundStyle(.secondary) }
                    ActivityGraph(days: store.stats.daily.keys.sorted().suffix(14).compactMap { store.stats.daily[$0]?.activeSeconds })
                        .frame(height: 120)
                    HStack { Text("Most-used letters"); Spacer(); Text(store.topLetters.isEmpty ? "No data yet" : store.topLetters).foregroundStyle(.secondary) }.font(.system(size: 11))
                }.padding(15).background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 13))
                VStack(alignment: .leading, spacing: 8) {
                    Text("Milestones").font(.system(size: 14, weight: .semibold))
                    ForEach([("first-steps","First steps · first key"),("hundred-words","Centurion · 100 words"),("thousand-words","Wordsmith · 1,000 words"),("ten-thousand-keys","Ten thousand keystrokes"),("speedster","Speedster · 60 WPM"),("collector","Little collector · 5 accessories")], id: \\.0) { id, title in
                        HStack { Image(systemName: store.stats.unlocked.contains(id) ? "checkmark.seal.fill" : "circle").foregroundStyle(store.stats.unlocked.contains(id) ? .yellow : .secondary); Text(title).font(.system(size: 11)); Spacer() }
                    }
                }.padding(14).background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 12))
                HStack(spacing: 10) {
                    MetricCard(title: "DAILY WORD GOAL", value: "\(store.stats.daily[Self.today]?.words ?? 0) / \(store.settings.dailyWordGoal)", detail: "Today's progress")
                    MetricCard(title: "COINS", value: "✦ \(store.stats.coins)", detail: "Earned by typing")
                    MetricCard(title: "ACHIEVEMENTS", value: "\(store.stats.unlocked.count) / 6", detail: "Milestones unlocked")
                }
                HStack(spacing: 9) {
                    Button { showingShop = true } label: { Label("Penguin shop", systemImage: "bag") }
                    Button { showingSettings = true } label: { Label("Settings", systemImage: "slider.horizontal.3") }
                    Button { if let url = store.exportData() { NSWorkspace.shared.activateFileViewerSelecting([url]) } } label: { Label("Export backup", systemImage: "square.and.arrow.up") }
                    Spacer()
                    Button("Reset stats", role: .destructive) { showingResetAlert = true }
                }.buttonStyle(.bordered)
                HStack(spacing: 8) {
                    Image(systemName: "lock.shield").foregroundStyle(.secondary)
                    Text("Only aggregate key counts and timing are stored. Typed text, passwords and key sequences are never saved.").font(.system(size: 10)).foregroundStyle(.secondary)
                }
                if store.settings.monitoringEnabled && !store.monitoringStatus.contains("on") {
                    Button("Open Input Monitoring settings") {
                        NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent")!)
                    }.buttonStyle(.link)
                }
            }.padding(22)
        }
        .frame(minWidth: 700, minHeight: 700)
        .sheet(isPresented: $showingSettings) { PreferencesView() }
        .sheet(isPresented: $showingShop) { ShopView() }
        .alert("Reset lifetime statistics?", isPresented: $showingResetAlert) {
            Button("Cancel", role: .cancel) {}
            Button("Reset", role: .destructive) { store.resetStatistics() }
        } message: { Text("This clears recorded counts and history on this Mac. Your settings and owned accessories remain.") }
    }
    private static var today: String { let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; return f.string(from: Date()) }
}
struct MetricCard: View {
    let title: String; let value: String; let detail: String
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 9, weight: .medium, design: .monospaced)).tracking(0.7).foregroundStyle(.secondary)
            Text(value).font(.system(size: 22, weight: .semibold, design: .rounded).monospacedDigit()).lineLimit(1).minimumScaleFactor(0.7)
            Text(detail).font(.system(size: 10)).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(12)
            .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 11))
    }
}
struct ActivityGraph: View {
    var days: [Double]
    var body: some View {
        GeometryReader { proxy in
            let maxValue = max(days.max() ?? 0, 1)
            HStack(alignment: .bottom, spacing: 5) {
                ForEach(Array(days.enumerated()), id: \.offset) { _, value in
                    RoundedRectangle(cornerRadius: 3).fill(Color(red: 0.78, green: 0.68, blue: 0.48))
                        .frame(maxWidth: .infinity).frame(height: max(4, proxy.size.height * value / maxValue))
                }
            }.frame(height: proxy.size.height, alignment: .bottom)
        }
    }
}
struct PreferencesView: View {
    @ObservedObject private var store = BuddyStore.shared
    var body: some View {
        Form {
            Section("Keyboard monitoring") {
                Toggle("Enable local keyboard activity monitoring", isOn: Binding(get: { store.settings.monitoringEnabled }, set: { store.setMonitoring($0) }))
                Text(store.monitoringStatus).font(.caption).foregroundStyle(.secondary)
                Text("macOS may require Input Monitoring permission. The app counts key categories and timing only. It does not capture text or key sequences.").font(.caption).foregroundStyle(.secondary)
            }
            Section("Penguin") {
                Toggle("Show WPM counter", isOn: $store.settings.showWPM)
                Toggle("Follow cursor", isOn: $store.settings.cursorFollowing)
                HStack { Text("Size"); Slider(value: $store.settings.penguinScale, in: 0.6...2.2); Text("\(Int(store.settings.penguinScale * 100))%").monospacedDigit() }
                HStack { Text("Opacity"); Slider(value: $store.settings.opacity, in: 0.35...1); Text("\(Int(store.settings.opacity * 100))%").monospacedDigit() }
                Picker("Behaviour profile", selection: $store.settings.profile) {
                    Text("Normal").tag("Normal"); Text("Focus").tag("Focus"); Text("Sleep").tag("Sleep"); Text("Hidden").tag("Hidden"); Text("Play").tag("Play")
                }
                Stepper("Sleep after \(store.settings.sleepAfterSeconds) seconds", value: $store.settings.sleepAfterSeconds, in: 15...600, step: 15)
            }
            Section("Goals and comfort") {
                Stepper("Daily word goal: \(store.settings.dailyWordGoal)", value: $store.settings.dailyWordGoal, in: 50...5000, step: 50)
                Toggle("Quiet mode", isOn: $store.settings.quietMode)
                Toggle("Sound effects", isOn: $store.settings.soundEnabled)
                Toggle("Launch at login", isOn: Binding(get: { store.settings.launchAtLogin }, set: { enabled in
                    store.settings.launchAtLogin = enabled
                    do { if enabled { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } } catch { store.settings.launchAtLogin = false }
                }))
            }
            Section("Data") {
                Button("Export local backup") { if let url = store.exportData() { NSWorkspace.shared.activateFileViewerSelecting([url]) } }
                Button("Import backup") {
                    let picker = NSOpenPanel(); picker.allowedContentTypes = [.json]; picker.allowsMultipleSelection = false
                    if picker.runModal() == .OK, let url = picker.url { try? store.importData(from: url) }
                }
                Text("Statistics and preferences are stored in ~/Library/Application Support/TypingBuddy.").font(.caption).foregroundStyle(.secondary)
            }
        }.padding(20).frame(width: 500, height: 610)
    }
}
struct ShopItems {
    struct Item: Identifiable { let id: String; let name: String; let symbol: String; let cost: Int; let detail: String }
    static let items = [
        Item(id:"leaf",name:"Tiny leaf",symbol:"🍃",cost:20,detail:"A little botanical situation."),
        Item(id:"crown",name:"Paper crown",symbol:"♛",cost:45,detail:"Clearly in charge."),
        Item(id:"star",name:"Orbiting star",symbol:"✦",cost:35,detail:"A small celestial entourage."),
        Item(id:"scarf",name:"Cozy scarf",symbol:"〰",cost:55,detail:"For chilly spreadsheets."),
        Item(id:"halo",name:"Golden halo",symbol:"◌",cost:80,detail:"Suspiciously well behaved."),
        Item(id:"flower",name:"Daisy",symbol:"❀",cost:30,detail:"Spring, apparently."),
        Item(id:"sparkle",name:"Sparkles",symbol:"⁕",cost:65,detail:"Unreasonably sparkly.")
    ]
}
struct ShopView: View {
    @ObservedObject private var store = BuddyStore.shared
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack { VStack(alignment: .leading, spacing: 4) { Text("Penguin shop").font(.system(size: 23, weight: .semibold)); Text("A little something for the tiny tenant.").foregroundStyle(.secondary).font(.system(size: 11)) }; Spacer(); Text("✦ \(store.stats.coins)").font(.system(size: 15, weight: .semibold, design: .monospaced)) }
            ForEach(ShopItems.items) { item in
                HStack(spacing: 12) {
                    Text(item.symbol).font(.system(size: 28)).frame(width: 48, height: 48).background(Color.secondary.opacity(0.1), in: RoundedRectangle(cornerRadius: 9))
                    VStack(alignment: .leading, spacing: 3) { Text(item.name).font(.system(size: 13, weight: .semibold)); Text(item.detail).font(.system(size: 10)).foregroundStyle(.secondary); Text("✦ \(item.cost)").font(.system(size: 10, design: .monospaced)).foregroundStyle(.secondary) }
                    Spacer()
                    Button(store.stats.equipped == item.id ? "Equipped" : store.stats.owned.contains(item.id) ? "Equip" : "Buy") { store.buy(item.id, cost: item.cost) }
                        .disabled(!store.stats.owned.contains(item.id) && store.stats.coins < item.cost)
                }.padding(9).background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 10))
            }
        }.padding(20).frame(width: 460, height: 570)
    }
}
enum PenguinArtwork {
    static let base64 = "iVBORw0KGgoAAAANSUhEUgAAADMAAAAzCAYAAAA6oTAqAAAAAXNSR0IArs4c6QAAAIRlWElmTU0AKgAAAAgABQESAAMAAAABAAEAAAEaAAUAAAABAAAASgEbAAUAAAABAAAAUgEoAAMAAAABAAIAAIdpAAQAAAABAAAAWgAAAAAAAABIAAAAAQAAAEgAAAABAAOgAQADAAAAAQABAACgAgAEAAAAAQAAADOgAwAEAAAAAQAAADMAAAAAPDcgWwAAAAlwSFlzAAALEwAACxMBAJqcGAAAAVlpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IlhNUCBDb3JlIDYuMC4wIj4KICAgPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4KICAgICAgPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIKICAgICAgICAgICAgeG1sbnM6dGlmZj0iaHR0cDovL25zLmFkb2JlLmNvbS90aWZmLzEuMC8iPgogICAgICAgICA8dGlmZjpPcmllbnRhdGlvbj4xPC90aWZmOk9yaWVudGF0aW9uPgogICAgICA8L3JkZjpEZXNjcmlwdGlvbj4KICAgPC9yZGY6UkRGPgo8L3g6eG1wbWV0YT4KGV7hBwAAEZpJREFUaAXFWguMVNd5Puc+57lPloXdJbAYCLDUiQyx29hQMME2xEK4ZJGLFTWOUqOmAbWqVdmuqi5t09SJjGXjqg1prJDaxoLiNpCkbuQUUtcCky6pTbxgFps1j32/53XvzJ17+n1ndilS693ZpVUPzN47M+fe8z++//v//9yR4n9htLW1GXiFvNWXtm2rGjeMpQN9fT/JZrNVuZxXEFJI/LfisWj/wqamDel8fsBVKm4nk91HjhzJr1+/3jp58mRwq6LIW72BUkpiKN7noa1bHxgeGX3V93JGIe/HCoW8DMNQhEqJYrGIGaaKx2NZy3bypmnWRiLu/hM/+9keXtva2mpCMU76fx0mV9++bdv2dXffE9ze0qKaGhdQOQpGa/OF83iweNHC4uKFC9XSxbeplhUr1J1rPqM2rr/3O/heD3p48nw2x1vxjIQ1I7Bm7stf/OKaDy5fPtnX3x+/8EG3t2rxXPOO25eZiURCAGDKMKS4fu26/NFb51VTXRLOCoVhmKHruFZlZYWZSFa23bPunj+DMtrDUGTyOCOdZqUMFnW6u4+rAwfaC62tX00MDXRc6OvtbRwdGcrdu/ZOd9P6XxMrbmsS8xrmC8uyRCadEVeuXBOv/fAN8cLBY2LxwkZIS3gageu6oram1k5UVmx4/fXXT94K3KwZqY7JUITBnud1X33sy/fkMiNrxw3Z+N77VwsPrFvlfOWRbWLlqpVwiCEGhoZFJjOqPtHUKH+lplZUVVerQlGJb790XCxdvEAEQVHm83nBlz0RdzOV5+b5Gu83fzDFufYimMfctPauHZ+9c83X8p7/VwjsjYBNcP798+a6z94hP3//rwvXjYqr16+Lrz9zQJjxOTLhmgJMJqpqauS82kp59p0O2T+SFsl4VJMDvGeYpnXH2nXrXjt06FCaBgO7zRhqZQccFtDK4Bhcvd77VE9v/66uq9cz3b39xUIQGMuXrxSWaSnLNIVEjHzvlWPi57+8LJavWCEO/eBfRDaXFaZpiEXNi9TGtavF0GAf5hsyLAYi7+cF7nE7qBxBNvsxE2VCWoxLdQ6ObLp0pft4T99gvKdvoAghRGN9rRgaTYtLl68irQix/LYm9WHnefG5TVtEhVMUEcRGoVAQtm3K+XNrtcRUGoEz8RJp0PwtUXPZynB1KBMyQH967FjfM/ue2V5XN+dFyzKdVDqjuvsGxdEf/kR2dV0VEEpsXHeX3Pcnu8W3/vhr4gtbN8Erpv48DJXIZr3/gpDWCDdXwnIcR3tfazqLPzNShvdnYtu8ebO7Zs2aguW630omYuLt9l8Uly2sEce/v0/ct3EtAjsQldW14gsPfV7seOhBVVs3l7EBShBiYGBQnTr7nhRGHIkURcOkWvDQrY4ZsxkXRP7QpceiudUVZ3oH1JO/9xVn5/bNxbq6WpQChlQq1F6wI3EtH99zML8M9PeLf37rXdU0v1ZSGdtxQA5x5B0jAKtNqqbnz/TPjD3DBSbKDrn/u98/8/bPT69b2NRwsboyaSpgKCwWkEIwwgLO8zxCi0DkUqOq61KnePvfz8mGukoJLuB0GCau3IiLuBEJOwxnZdxJpW/p4omb/JsV5l/+RfvZvQ0N8xDoEWJHZkAKjJ0A1kexKQcHh9S75z+QB//xTVFAmCcTERmLxhSTKufh+Fq8pqaf90RszspDswbqiRNt1oYNbcGhF/70LtuSp72cF1RVJmQiHpMe4IIg1/ceGhkXI2NpcbVnUFzvHxY5v6B8vyD8QlEWgjD0PE/G43GzeUHTsleOHu1cvXq13d7eDnfOfMwkad64Oywpm5s3IKZPWKle/2Ekv00VyVgI+pWen5epVBaMKxEjiCDDFJXJuKqtqpBN82rF/Lpq6SJOxtI5mc76AqlGOY5tGLZd+QePP/6jAwcOzEoRCjcrZdavl9bBgyfD7XdvXBuPRV4OCgFLepPliechTgAzA9zFsr8IhdjPuI6lopGIrEhERcSxRZ5Yg8bxWAyUoUP30/09Pa+d6+jopXd6enpKrHHDhNOfzIoAksn5GkJmLDZYZFyEgZHOZMV4OktW0paHtUUk4ugEilBHX6M0y/HC+roqsWrpAtlUXyNiEVcm45FiAfXZ4MjICzt37lxKmCFuZizbjD2jDh82Gzf9VtB5+miTCoovqGK4BHhDHORlMSglcAY0E0gm64OxQg25SbvyG1CybtoQM/BQIGKxiFFdEUeBUGz2Pf/sxc7O//B9P3Lt2rUZdZ8z1v5SIqEZEGGTdCzzAZAx+hVD+LAs4EVIQRcokvN1VcwPACfMEgIQ1OxmTCRIQE9UJWMiHnHUsuZGo2VJkxhJZz9JxU+dOuXhoBHA9+WMGSkDIeXSLVt8HlHi3wtvFMNiUYF6UXehtse/YhBKPx+gcATkKTTSKCEGFUHJRYW4YlHJr1R1ZVxUVcRA5460bQvvE2FN3H1i1ad/dT2EVy0tLXY5SkzOmZEy7e0HtFcu//IY6pPiXyI8zEwmF4CWEchRHSsM+hyqYD003EqnzP5hWBSe74sB0DWMIZd8Yr745OImUV2VpK7IO5Fw3WdaxIPrPzWfV919991EZdljRsqsFqv1jU0VacLiNqtlCCijCPSoa9Mx4C1QJKrhGKDj2NAd4kBpxULTsWxJdqNiWXgzgOKgatFUX60wBQShwgZU38ubGyJc6HMNDf83MNPQQnF5/tQ/LBL54C8sQ7jpdDoPCJkGapMCAplwI80CNlRIks04Qh3wgCM8xjrNBdONpTJicHhMJGKuqEfD5qASgNLoPAuMrbVPP/10cgc6Wq6rb1LGn7I909FxROM35joP19Uk70P1mwFb2RkowIzuQQgEkn6hcYRSEu0wyQjiwI3pjCc5l8UlPZPJ5lTO80CIoUjEI6K2GtVD1IU8oW9b1qOmN7SN8h85sqNsGcuaSM5vadmR//D0D+ph2U919/RBAd8GdJSH8mRsPKMhM6EMIGOoPAI96/kQXKFsCRTPOfh5Juux75c5L4+KoSDQxwgEv0hEbXjIlGziTMPo4fyRN6rLkpFzy5rY2rpSB75hGb9dGY8+PDI6hpIqb4PNwE6BZiIsrq0MZSGkL1OZnMYHCS0LmqbnGCP0CstleouQykNRRn/EtUEBoHAoT+/hvvcf3rcvugvlDeaWBbWylIn1Z/Q827SGc9mcSKdSEpZWFJDx4aAVZikDJeCpvGDNxUxZhOA+5mBIF9TLtKETDj5Ah6qymAsvadKAQryEU0x4Mm+bxuNXMz0bePHevXvLSu7TKkOINW941HvvxOF5oNW14+MpBqjBfIFABpNh1xgS0JqIHcRFHoEsFKCi6BHECb5XygXbsaikcgUo7ti2GBwaFcOj4yyBdKzBO0y06EpDMht2eexeKoMxrZxlTXrkkTtLgR93vpSIOYSYP57OmaOpjKZe5BV6RAvNdh6MxDjR2Z+wAhUTNhBOSNRrOnnyc0JnLJUGq6W1t8hypHJ6GwbRymRTudZ9gBoMWharTa9xp7YMF8+Mj6cZ+EYqm1XpTE5jgvDXAY3+BANYEQoWlkyEzDfMMxy0NGHEt0ys8I7i0UeJw/5HlwqcFxZ1L5TOZFgtPGHmBm/j9fv37CnxPN98zJheGXFJX5pLZ5WXy4nR8awYw5YSxMRAEBcCnQhBAKRjtMOGBLXqQGcwINcwkyrmFTRsUAhi4w8VoQeZn1Cg8nbaG+yJEE8sUlEt5IsyKDZzpXm9vdMWnVMqw25y6ZY9/juv/90DOd/f2zcwrAaHRyUgxoQiQK267IfVlQ0BkuhVsLEnhkZS2JodA8RCxE4gcS2gRsiVNjryoF5QtLQQN2kQCkmDA+wmG9EWNMytwhrZAO40/cB/6dlvPLF4B3aFvv3YY1PWalMqM9m3oIVrrkjEalLpbH5oeJxMpq3K4KaVsSjKSYY5e/6iGEdvw9IeGV+OjqU0w3Gnk/mDyZLfmbguEYuIq71op3sHNCQZb7ydhh9on0qiszbMkue0wlP90fnj4yakUss04sFi2Uw6DS9kjDSgVlWZFFCOlbKkJ1A6s9Zi7GjIoQJQBWR/JA0oCVoGfXOebhOgODpN3lfbYRxEcuHSFdk4vw67nZZmMxqlVJiGAKoMSeMfJ+PNn0+pzMWLF4llZmtsahUEFoYIBnqQeIl5aLmgZE0vH9CommaxDS6RIoWJ2KlyHC14AXvKmClA5fQgajAdAgqVshxEFZ0DjdfASIwjLKJZkewIh2sZKMd0Y0qYTV7s5zyD9MusHkWRSK8wRrgw6y3suLD8uAERxgpFQjJV2Fum/jBIqU4j3HhdiZ6F5GY66fmj632alrHlVPIC/EblGWWTckx3nEaZdn09rK7xC9YE7TpIZujtYS+yDgtKwqIEDSjneazJ2PPr5AihUWuhx8nldKlCqzNmqAyURVtg6acDb545x3hCLJVYjQeaBLeH/lZZ3plSmV27DrAWMR989A9f7OkfeS6K3QfsLRcr8FwFFKqTJraRIBA2xfWTFkyGG3hTro5dG1TGeQHioFEkWwUHrTKrBlSp2MLhe2x84MXGja0224SGudXocypZoMJYZjosWnpzoaehYUovTakMJdi9e7eOq+7BkTfhhWxVRRz75XYIeOgAZtbG7iSey1jcMytpQVxBGzgHO5ueFpSC06MsXVgGcbOQkDPhCpxrT1/quk7IKrQECrWcBceEoO+dv/NkW1dbW5uF15S5Zlpl9u/f7//4+efdrz/34tElzY1tc+dUGyhP8IAJxiK24BMGKT1BBqKwkx9oKLLDRInP5EjocWCufmirrYF3rNMq8DD3nY5OcaGzC03bqI5FfF/A7br1RWXUZ1Oy2cRNRHresJYC7KRr8TRgMzyeZrbXeYYbGBSMmZ+eIlkQ81TQQkXNTQ8+JZtUGAShYwpBpJcgacWjLoGqzr53Sb77/hUUphHVMK/ODfJhxaQc0x3LUubGTeAMD4KilqLxGQ+oNkLNZGQlkkOo9C4N/SUZwJyPJg65xtUu8XKlvTQmWV7LidSabEjYRSJRwNARyWQCwWc8X9GUODex/pQQ45wZKQPjRggZGBpShBKspDtI9vQUhklRWx0SavxCUGZzbmbQLZqSkZhY1rDUR3YXIAL9ORgT1ypshERJEooKwQAv7drVlm1ra3UQLxNbPjdM+99Opo0ZXtHaoX9lQcz8PeqyN7AbEwWEC/QGKTaNIE8j3zCOCDVoXAonKMAY4pM07sZkQb30Fucx0HHK/7rj9FHqIMewTcCKEj94wG6PCueWJG4p4bH05mP/lqWMxLPMw/ghw/07d1/AnY7bCFgUj9rtTJ4lrNCqrqZZxk3EthESjAKICw/oxxioIviejRxhCF11DvJBDowodqPshuBJB7nqVewLnJmQvCxlyofZypWa67FjWY+nFNhtyeFxlwBM8LgcFgXD4ohWEvCjlNrCOKHwTIb4sIhCkh0qvlU6YVIplEq4ANey9sHFgLAXjToJ7Iq8tOepbww8hkoZECvrMUfZynR0dMCYAvVT3bMXui42w+rbsOuPmIUZ4Ymo60BWGUaiLkpqUplSUc1QIdpnj4h0UXQz+9PKWmE+bMK5xaSLzbd0oJSTjLiJrJf/MFE/5yzXa2ho0Ebk+XQDVip/wEI3flf26G+2/hF+1PDnvu9l0ZsYC+qr1KplC+3qygorEY3oHzbAKTpW+PQM7fCZSx/1LukZGkvihwxF02CL7NsL5tdemTenChugTr2H5sV2I+2JmrlPPv3Mc//aht+htc3gd2hl7XrcpK7Z1dUV/sbWrVtHxzPfYWPlRqK260Ss9y/32H2DI0ZtVfKnQaguIw66UFxeHBtPDXuFwj99NJj7MXZtWgEj08avmcBUFvbMjNFM4ZVVy5c8hd3NRtuJPvvXB1/93bdOvf0R1pQnsdZNa097WjbMeKe6ujoNNYDE9AveW/hBRS/ixIaAak51MqoMu+Obf/Py7/9Pq26+775t+aBwEl3maCwSscCCRcAzHo3Fzn1z/9+exjVbJq+7GQGTn5Vz/E8jKtv0cBlm5wAAAABJRU5ErkJggg=="
}
