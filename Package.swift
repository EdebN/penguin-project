// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TypingBuddy",
    platforms: [.macOS(.v13)],
    products: [.executable(name: "TypingBuddy", targets: ["TypingBuddy"])],
    targets: [
        .executableTarget(name: "TypingBuddy")
    ]
)
