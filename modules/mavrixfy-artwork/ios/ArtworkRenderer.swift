import Foundation
import CoreGraphics
import CoreImage
import ImageIO
import CryptoKit
import UniformTypeIdentifiers

enum ArtworkRenderer {
  private static let queue = DispatchQueue(label: "com.mavrixfy.artwork", qos: .userInitiated)
  private static let context = CIContext(options: [.cacheIntermediates: false])
  private static let maximumDimension = 2048
  private static let maximumCacheBytes = 32 * 1024 * 1024
  private static let maximumCacheEntries = 24

  static func render(uri: String, width: Double, height: Double, scale: Double, blur: Double) async throws -> String {
    guard width.isFinite, height.isFinite, scale.isFinite, blur.isFinite,
          width > 0, height > 0, let sourceURL = URL(string: uri),
          ["https", "http", "file"].contains(sourceURL.scheme?.lowercased() ?? "") else {
      throw failure("Invalid artwork request")
    }
    let density = min(2, max(1, scale))
    let factor = min(density, Double(maximumDimension) / max(width, height))
    let pixelWidth = max(1, Int((width * factor).rounded()))
    let pixelHeight = max(1, Int((height * factor).rounded()))
    let radius = min(24, max(0, blur)) * factor
    let identifier = "v1|\(uri)|\(pixelWidth)|\(pixelHeight)|\(radius)"
    let key = SHA256.hash(data: Data(identifier.utf8)).map { String(format: "%02x", $0) }.joined()
    let cacheRoot = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
      ?? URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
    let folder = cacheRoot.appendingPathComponent("MavrixfyArtwork-v1", isDirectory: true)
    let outputURL = folder.appendingPathComponent(key + ".png")
    if let cached = try await onQueue({ () -> String? in
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      if let attributes = try? FileManager.default.attributesOfItem(atPath: outputURL.path),
         let bytes = attributes[.size] as? NSNumber, bytes.intValue > 0 {
        try? FileManager.default.setAttributes([.modificationDate: Date()], ofItemAtPath: outputURL.path)
        return outputURL.absoluteString
      }
      return nil
    }) { return cached }

    let data: Data
    if sourceURL.isFileURL {
      data = try await onQueue { try Data(contentsOf: sourceURL, options: .mappedIfSafe) }
    } else {
      var request = URLRequest(url: sourceURL, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 12)
      request.setValue("image/*", forHTTPHeaderField: "Accept")
      let (body, response) = try await URLSession.shared.data(for: request)
      guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw failure("Artwork download failed")
      }
      data = body
    }
    guard !data.isEmpty, data.count <= 20 * 1024 * 1024 else { throw failure("Artwork size is unsupported") }
    return try await onQueue {
      try autoreleasepool {
        // ImageIO applies EXIF orientation while decoding a bounded thumbnail.
        guard let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: maximumDimension,
                kCGImageSourceShouldCacheImmediately: true,
              ] as CFDictionary) else { throw failure("Artwork cannot be decoded") }
        let composed = try compose(image, width: pixelWidth, height: pixelHeight, blur: radius)
        guard let output = CFDataCreateMutable(kCFAllocatorDefault, 0),
              let destination = CGImageDestinationCreateWithData(output, UTType.png.identifier as CFString, 1, nil) else {
          throw failure("Artwork output is unavailable")
        }
        CGImageDestinationAddImage(destination, composed, nil)
        guard CGImageDestinationFinalize(destination) else { throw failure("Artwork output failed") }
        try (output as Data).write(to: outputURL, options: .atomic)
        prune(folder, preserving: outputURL)
        return outputURL.absoluteString
      }
    }
  }

  /** Public Core Image pipeline: uniform scale → clamp → blur → registered mask blend → crop. */
  static func compose(_ image: CGImage, width: Int, height: Int, blur: Double) throws -> CGImage {
    guard width > 0, height > 0, width <= maximumDimension, height <= maximumDimension,
          blur.isFinite, blur >= 0 else { throw failure("Invalid artwork canvas") }
    guard let outputSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let matteColor = CGColor(colorSpace: outputSpace, components: [23.0 / 255, 23.0 / 255, 23.0 / 255, 1]) else {
      throw failure("Artwork colour space is unavailable")
    }
    let canvas = CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height))
    let input = CIImage(cgImage: image)
    let matte = CIImage(color: CIColor(cgColor: matteColor)).cropped(to: input.extent)
    let source = input.composited(over: matte)
    let scale = CGFloat(height) / source.extent.height
    let placedWidth = source.extent.width * scale
    // Clamp before scaling so bilinear edge sampling stays opaque across the extended tail.
    let extended = source.clampedToExtent().transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    let sharp = extended.cropped(to: canvas)
    let softened = extended.applyingGaussianBlur(sigma: blur).cropped(to: canvas)
    let start = min(placedWidth * 0.78, CGFloat(width) * 0.34)
    let end = max(start + 1, min(placedWidth, CGFloat(width) * 0.56))
    guard let gradient = CIFilter(name: "CILinearGradient", parameters: [
      "inputPoint0": CIVector(x: start, y: 0), "inputPoint1": CIVector(x: end, y: 0),
      "inputColor0": CIColor(red: 1, green: 1, blue: 1), "inputColor1": CIColor(red: 0, green: 0, blue: 0),
    ])?.outputImage?.cropped(to: canvas),
      let blended = CIFilter(name: "CIBlendWithMask", parameters: [
        kCIInputImageKey: sharp, kCIInputBackgroundImageKey: softened, kCIInputMaskImageKey: gradient,
      ])?.outputImage?.cropped(to: canvas),
      let result = context.createCGImage(blended, from: canvas, format: .RGBA8, colorSpace: outputSpace) else {
      throw failure("Artwork compositing failed")
    }
    return result
  }

  private static func onQueue<T>(_ work: @escaping () throws -> T) async throws -> T {
    try await withCheckedThrowingContinuation { continuation in
      queue.async {
        do { continuation.resume(returning: try work()) }
        catch { continuation.resume(throwing: error) }
      }
    }
  }

  private static func prune(_ folder: URL, preserving current: URL) {
    let files = ((try? FileManager.default.contentsOfDirectory(at: folder,
      includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey], options: .skipsHiddenFiles)) ?? [])
      .filter { $0.pathExtension == "png" }
      .compactMap { url -> (URL, Int, Date)? in
        guard let values = try? url.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey]) else { return nil }
        return (url, values.fileSize ?? 0, values.contentModificationDate ?? .distantPast)
      }.sorted { $0.2 < $1.2 }
    var bytes = files.reduce(0) { $0 + $1.1 }
    var count = files.count
    for (url, size, _) in files where url != current {
      if bytes <= maximumCacheBytes && count <= maximumCacheEntries { break }
      do { try FileManager.default.removeItem(at: url); bytes -= size; count -= 1 } catch { continue }
    }
  }

  private static func failure(_ message: String) -> NSError {
    NSError(domain: "MavrixfyArtwork", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }
}
