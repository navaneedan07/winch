// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "WINCHKit",
    platforms: [.iOS(.v15)],
    products: [.library(name: "WINCHKit", targets: ["WINCHKit"])],
    targets: [.target(name: "WINCHKit")]
)
