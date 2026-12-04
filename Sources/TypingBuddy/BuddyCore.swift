import AppKit
import Combine
import CoreGraphics
import Foundation

struct BuddyStats: Codable {
    var totalKeys = 0
    var letters: [String:Int] = [:]
    var spaces = 0
    var backspaces = 0
    var words = 0
    var characters = 0
    var activeSeconds: Double = 0
    var peakWPM = 0
    var sessions = 0
    var longestSessionSeconds: Double = 0
    var daily: [String:DayStats] = [:]
    var unlocked: [String] = []
    var coins = 0
    var owned: [String] = []
    var equipped: String?
    var lastSessionDate: String?
    var installDate = Date()
}
struct DayStats: Codable {
    var words = 0
    var keys = 0
    var activeSeconds: Double = 0
    var peakWPM = 0
}
struct BuddySettings: Codable {
    var monitoringEnabled = false
    var showWPM = true
    var cursorFollowing = true
    var quietMode = true
    var clickThrough = false
    var launchAtLogin = false
    var penguinScale = 1.0
    var opacity = 1.0
    var dailyWordGoal = 500
    var profile = "Normal"
    var sleepAfterSeconds = 60
    var animationIntensity = 1.0
    var soundEnabled = false
    var positionX: Double?
    var positionY: Double?
}
final class BuddyStore: ObservableObject {
    static let shared = BuddyStore()
    @Published private(set) var stats: BuddyStats
    @Published var settings: BuddySettings { didSet { saveSettings() } }
    @Published var currentWPM = 0
    @Published var mood = "content"
    @Published var monitoringStatus = "Monitoring is off"
    private let directory: URL
    private let statsURL: URL
    private let settingsURL: URL
    private var monitor: Any?
    private var lastKeyDate: Date?
    private var sessionStart: Date?
    private var lastWordBoundary = true
    private var sessionKeys = 0
    private var sessionCharacters = 0
    private var sessionActiveSeconds: Double = 0
    private var sleepTimer: Timer?
    private var idleTimer: Timer?

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        directory = base.appendingPathComponent("TypingBuddy", isDirectory: true)
        statsURL = directory.appendingPathComponent("statistics.json")
        settingsURL = directory.appendingPathComponent("settings.json")
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        stats = (try? Data(contentsOf: statsURL)).flatMap { try? JSONDecoder().decode(BuddyStats.self, from: $0) } ?? BuddyStats()
        settings = (try? Data(contentsOf: settingsURL)).flatMap { try? JSONDecoder().decode(BuddySettings.self, from: $0) } ?? BuddySettings()
        if settings.monitoringEnabled { startMonitoring() }
    }
    private func saveStats() {
        if let data = try? JSONEncoder().encode(stats) { try? data.write(to: statsURL, options: .atomic) }
    }
    private func saveSettings() {
        if let data = try? JSONEncoder().encode(settings) { try? data.write(to: settingsURL, options: .atomic) }
    }
    func setMonitoring(_ enabled: Bool) {
        settings.monitoringEnabled = enabled
        if enabled { startMonitoring() } else { stopMonitoring() }
    }
    private func startMonitoring() {
        guard monitor == nil else { return }
        let permissionGranted = CGPreflightListenEventAccess() || CGRequestListenEventAccess()
        guard permissionGranted else { monitoringStatus = "Permission requested. Enable Typing Buddy in System Settings, then turn monitoring on again."; return }
        monitor = NSEvent.addGlobalMonitorForEvents(matching: .keyDown) { [weak self] event in
            DispatchQueue.main.async { self?.recordKey(code: event.keyCode, flags: event.modifierFlags) }
        }
        if monitor != nil {
            monitoringStatus = "Keyboard activity monitoring is on"
        } else {
            monitoringStatus = "macOS permission required. Enable Input Monitoring in System Settings."
        }
    }
    private func stopMonitoring() {
        if let monitor { NSEvent.removeMonitor(monitor) }
        monitor = nil
        monitoringStatus = "Monitoring is off"
        currentWPM = 0
        mood = "content"
    }
    private func recordKey(code: UInt16, flags: NSEvent.ModifierFlags) {
        guard settings.monitoringEnabled, settings.profile != "Sleep", settings.profile != "Hidden" else { return }
        let now = Date()
        var gapSinceLast: TimeInterval = 0
        if let previous = lastKeyDate {
            let gap = now.timeIntervalSince(previous)
            gapSinceLast = gap
            if gap <= 2.5 { stats.activeSeconds += gap; sessionActiveSeconds += gap }
            else if gap > 300 { finishSession() }
        } else {
            sessionStart = now
            stats.sessions += 1
        }
        lastKeyDate = now
        sessionKeys += 1
        stats.totalKeys += 1
        let day = Self.dayKey(now)
        var today = stats.daily[day] ?? DayStats()
        today.keys += 1
        let letter = Self.letter(for: code)
        if let letter {
            stats.letters[letter, default: 0] += 1
            stats.characters += 1
            sessionCharacters += 1
            if stats.characters % 10 == 0 { stats.coins += 1 }
            today.words += 0
            lastWordBoundary = false
        } else if code == 49 {
            stats.spaces += 1
            if !lastWordBoundary { stats.words += 1; today.words += 1; lastWordBoundary = true }
        } else if code == 51 || code == 117 {
            stats.backspaces += 1
        }
        let activeMinutes = max(sessionActiveSeconds / 60, 1.0 / 60.0)
        currentWPM = Int((Double(sessionCharacters) / 5.0 / activeMinutes).rounded())
        stats.peakWPM = max(stats.peakWPM, currentWPM)
        today.peakWPM = max(today.peakWPM, currentWPM)
        today.activeSeconds += gapSinceLast <= 2.5 ? gapSinceLast : 0
        stats.daily[day] = today
        mood = "focused"
        checkAchievements()
        saveStats()
        idleTimer?.invalidate()
        idleTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: false) { [weak self] _ in
            guard let self else { return }
            self.currentWPM = 0
        }
        sleepTimer?.invalidate()
        sleepTimer = Timer.scheduledTimer(withTimeInterval: TimeInterval(settings.sleepAfterSeconds), repeats: false) { [weak self] _ in
            guard let self else { return }
            self.mood = self.settings.profile == "Sleep" ? "sleeping" : "sleeping"
        }
    }
    private func finishSession() {
        if let start = sessionStart {
            stats.longestSessionSeconds = max(stats.longestSessionSeconds, Date().timeIntervalSince(start))
        }
        sessionStart = Date()
        stats.sessions += 1
        sessionKeys = 0
        sessionCharacters = 0
        sessionActiveSeconds = 0
    }
    private func checkAchievements() {
        let checks: [(String,Bool,Int)] = [
            ("first-steps", stats.totalKeys >= 1, 10),
            ("hundred-words", stats.words >= 100, 25),
            ("thousand-words", stats.words >= 1000, 50),
            ("ten-thousand-keys", stats.totalKeys >= 10000, 75),
            ("speedster", stats.peakWPM >= 60, 40),
            ("collector", stats.owned.count >= 5, 30)
        ]
        for (id, earned, reward) in checks where earned && !stats.unlocked.contains(id) {
            stats.unlocked.append(id); stats.coins += reward
        }
    }
    private static func dayKey(_ date: Date) -> String {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; return f.string(from: date)
    }
    private static func letter(for code: UInt16) -> String? {
        let map: [UInt16:String] = [0:"a",1:"s",2:"d",3:"f",4:"h",5:"g",6:"z",7:"x",8:"c",9:"v",11:"b",12:"q",13:"w",14:"e",15:"r",16:"y",17:"t",31:"o",32:"u",34:"i",35:"p",37:"l",38:"j",40:"k",45:"n",46:"m"]
        return map[code]
    }
    func buy(_ id: String, cost: Int) {
        if stats.owned.contains(id) { stats.equipped = stats.equipped == id ? nil : id }
        else if stats.coins >= cost { stats.coins -= cost; stats.owned.append(id); stats.equipped = id }
        checkAchievements(); saveStats()
    }
    func resetStatistics() {
        let install = stats.installDate
        stats = BuddyStats(); stats.installDate = install
        saveStats()
    }
    func importData(from url: URL) throws {
        let data = try Data(contentsOf: url)
        let object = try JSONSerialization.jsonObject(with: data) as? [String:String] ?? [:]
        if let raw = object["statistics"], let bytes = raw.data(using: .utf8) { stats = try JSONDecoder().decode(BuddyStats.self, from: bytes) }
        if let raw = object["settings"], let bytes = raw.data(using: .utf8) { settings = try JSONDecoder().decode(BuddySettings.self, from: bytes) }
        saveStats(); saveSettings()
    }
    func exportData() -> URL? {
        let url = directory.appendingPathComponent("TypingBuddy-backup-\(Self.dayKey(Date())).json")
        let payload = ["statistics": (try? JSONEncoder().encode(stats)).flatMap { String(data:$0,encoding:.utf8) } ?? "{}", "settings": (try? JSONEncoder().encode(settings)).flatMap { String(data:$0,encoding:.utf8) } ?? "{}"]
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys]) else { return nil }
        try? data.write(to: url, options: .atomic); return url
    }
    var averageWPM: Int { stats.activeSeconds > 0 ? Int((Double(stats.characters) / 5 / (stats.activeSeconds / 60)).rounded()) : 0 }
    var activeTimeLabel: String {
        let s = Int(stats.activeSeconds); return String(format: "%dh %02dm", s / 3600, (s % 3600) / 60)
    }
    var topLetters: String {
        stats.letters.sorted { $0.value > $1.value }.prefix(5).map { "\($0.key.uppercased()) \($0.value)" }.joined(separator: " · ")
    }
}
