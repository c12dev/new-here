// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "NewHereCore", platforms: [.macOS(.v13)], products: [.library(name: "NewHereCore", targets: ["NewHereCore"])], targets: [.target(name: "NewHereCore"), .testTarget(name: "NewHereCoreTests", dependencies: ["NewHereCore"])])
