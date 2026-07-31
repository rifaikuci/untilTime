// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "SharedActivityAttributes",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "SharedActivityAttributes", targets: ["SharedActivityAttributes"]),
    ],
    targets: [
        .target(name: "SharedActivityAttributes"),
    ]
)
