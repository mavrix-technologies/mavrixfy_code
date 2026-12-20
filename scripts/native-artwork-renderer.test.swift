import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

@main
struct NativeArtworkTests {
  static let space = CGColorSpace(name: CGColorSpace.sRGB)!

  static func image(width: Int, height: Int, transparent: Bool = false, white: Bool = false) -> CGImage {
    var bytes = [UInt8](repeating: 0, count: width * height * 4)
    for y in 0..<height {
      for x in 0..<width {
        let p = (y * width + x) * 4
        bytes[p] = white || x < width / 2 ? 255 : 0
        bytes[p + 1] = white ? 255 : 0
        bytes[p + 2] = white || x >= width / 2 ? 255 : 0
        bytes[p + 3] = transparent ? 0 : 255
      }
    }
    let provider = CGDataProvider(data: Data(bytes) as CFData)!
    return CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width * 4,
      space: space, bitmapInfo: CGBitmapInfo.byteOrder32Big.union(CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue)), provider: provider,
      decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
  }

  static func pixels(_ image: CGImage) -> [UInt8] {
    var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
    bytes.withUnsafeMutableBytes { buffer in
      let context = CGContext(data: buffer.baseAddress, width: image.width, height: image.height,
        bitsPerComponent: 8, bytesPerRow: image.width * 4, space: space,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
      context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    }
    return bytes
  }

  static func main() async throws {
    for sourceWidth in [32, 64, 192] {
      let output = try ArtworkRenderer.compose(image(width: sourceWidth, height: 64), width: 700, height: 256, blur: 14)
      precondition(output.width == 700 && output.height == 256)
      let data = pixels(output)
      let left = (128 * 700 + 8) * 4
      let right = (128 * 700 + 690) * 4
      precondition(data[left] >= 250 && data[left + 2] <= 5, "Sharp artwork must keep its original left-side colours")
      precondition(data[right] <= 5 && data[right + 2] >= 250, "Extended pixels must come from the right edge, never a mirrored subject")
      for pixel in stride(from: 3, to: data.count, by: 4) {
        precondition(data[pixel] == 255, "Clamping must keep every pixel opaque after blurring")
      }
    }
    let white = pixels(try ArtworkRenderer.compose(image(width: 64, height: 64, white: true), width: 700, height: 256, blur: 14))
    precondition(white.allSatisfy { $0 >= 253 }, "White artwork must not acquire dark blur fringes")
    let transparent = pixels(try ArtworkRenderer.compose(image(width: 64, height: 64, transparent: true), width: 700, height: 256, blur: 14))
    precondition(transparent[3] == 255, "Transparent covers need an opaque canvas")
    precondition(abs(Int(transparent[0]) - 23) <= 2)

    let folder = FileManager.default.temporaryDirectory.appendingPathComponent("mavrixfy-artwork-tests-" + UUID().uuidString, isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: folder) }
    let source = folder.appendingPathComponent("source.png")
    let destination = CGImageDestinationCreateWithURL(source as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, image(width: 64, height: 64), nil)
    precondition(CGImageDestinationFinalize(destination))
    let first = try await ArtworkRenderer.render(uri: source.absoluteString, width: 700, height: 256, scale: 1, blur: 14)
    let originalData = try Data(contentsOf: source)
    try FileManager.default.removeItem(at: source)
    let second = try await ArtworkRenderer.render(uri: source.absoluteString, width: 700, height: 256, scale: 1, blur: 14)
    precondition(first == second, "Identical requests must reuse the native file cache")
    try originalData.write(to: source)
    let resultURL = URL(string: first)!
    for width in 701...726 {
      _ = try await ArtworkRenderer.render(uri: source.absoluteString, width: Double(width), height: 256, scale: 1, blur: 14)
    }
    let cached = try FileManager.default.contentsOfDirectory(at: resultURL.deletingLastPathComponent(), includingPropertiesForKeys: nil)
      .filter { $0.pathExtension == "png" }
    precondition(cached.count <= 24, "Native cache must stay bounded")
    do {
      _ = try await ArtworkRenderer.render(uri: source.absoluteString, width: .nan, height: 256, scale: 1, blur: 14)
      preconditionFailure("Invalid canvases must be rejected")
    } catch {}
    print("Native artwork pixel, aspect, opacity and cache tests passed")
  }
}
