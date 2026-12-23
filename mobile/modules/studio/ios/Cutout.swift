import CoreImage
import ImageIO
import UIKit
import UniformTypeIdentifiers
import Vision

enum Cutout {
  private static let context = CIContext()
  private static let maxSide = 1200

  static func run(input: URL, output: URL) throws -> [String: Any] {
    let photo = try load(input, maxSide: 1800)
    var method = "none"
    var picture = photo
    if let subject = cut(photo), let trimmed = trim(subject) {
      picture = trimmed.image
      method = "subject"
    }
    let final = shrink(picture, maxSide: maxSide)
    try write(final, to: output)
    return describe(final).merging(["method": method, "labels": labels(for: photo)]) { a, _ in a }
  }

  /// `keep` clears everything outside the outline; otherwise the stroke itself is erased.
  static func edit(input: URL, output: URL, keep: Bool, points: [Double], width: Double) throws -> [String: Any] {
    let image = try load(input, maxSide: 4096)
    let size = CGSize(width: image.width, height: image.height)
    let path = CGMutablePath()
    for i in stride(from: 0, to: points.count - 1, by: 2) {
      let p = CGPoint(x: points[i] * size.width, y: points[i + 1] * size.height)
      if i == 0 { path.move(to: p) } else { path.addLine(to: p) }
    }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    let drawn = UIGraphicsImageRenderer(size: size, format: format).image { renderer in
      let c = renderer.cgContext
      if keep {
        path.closeSubpath()
        c.addPath(path)
        c.clip()
      }
      UIImage(cgImage: image).draw(in: CGRect(origin: .zero, size: size))
      if !keep {
        c.setBlendMode(.clear)
        c.setLineCap(.round)
        c.setLineJoin(.round)
        c.setLineWidth(width * size.width)
        c.addPath(path)
        c.strokePath()
      }
    }
    guard let cg = drawn.cgImage, let trimmed = trim(cg) else { throw StudioError("Nothing left in the picture") }
    try write(trimmed.image, to: output)
    return describe(trimmed.image).merging(["box": trimmed.box]) { a, _ in a }
  }

  // MARK: - Vision

  private static func cut(_ photo: CGImage) -> CGImage? {
    do {
      return try subject(of: photo)
    } catch {
      // iOS stops graphics work while the app is in the background: wait for it to come back and try once more.
      while DispatchQueue.main.sync(execute: { UIApplication.shared.applicationState == .background }) {
        Thread.sleep(forTimeInterval: 0.3)
      }
      return try? subject(of: photo)
    }
  }

  private static func subject(of image: CGImage) throws -> CGImage? {
    guard #available(iOS 17.0, *) else { return nil }
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(cgImage: image)
    try handler.perform([request])
    guard let result = request.results?.first, !result.allInstances.isEmpty else { return nil }
    let buffer = try result.generateMaskedImage(ofInstances: result.allInstances, from: handler, croppedToInstancesExtent: true)
    let ci = CIImage(cvPixelBuffer: buffer)
    guard let cut = context.createCGImage(ci, from: ci.extent, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)) else {
      throw StudioError("Could not draw the cutout")
    }
    return cut
  }

  private static func labels(for image: CGImage) -> [[String: Any]] {
    let request = VNClassifyImageRequest()
    try? VNImageRequestHandler(cgImage: image).perform([request])
    return (request.results ?? [])
      .filter { $0.confidence > 0.1 }
      .prefix(12)
      .map { ["text": $0.identifier, "confidence": Double($0.confidence)] }
  }

  // MARK: - Pixels

  static func load(_ url: URL, maxSide: Int) throws -> CGImage {
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
      kCGImageSourceThumbnailMaxPixelSize: maxSide,
    ]
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
      let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    else { throw StudioError("Could not read the picture") }
    return srgb(image)
  }

  /// iPhone photos use a wider set of colours. One common space keeps cutouts, previews and videos the same.
  private static func srgb(_ image: CGImage) -> CGImage {
    guard
      let c = CGContext(
        data: nil, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { return image }
    c.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    return c.makeImage() ?? image
  }

  private static func rgba(_ image: CGImage, width: Int, height: Int) -> [UInt8] {
    var data = [UInt8](repeating: 0, count: width * height * 4)
    data.withUnsafeMutableBytes { bytes in
      let c = CGContext(
        data: bytes.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      c?.interpolationQuality = .medium
      c?.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    }
    return data
  }

  /// Crops away the empty border, and says where the rest was: left, top, width and height from 0 to 1. Nil when nothing visible is left.
  private static func trim(_ image: CGImage) -> (image: CGImage, box: [Double])? {
    let (w, h) = (image.width, image.height)
    let data = rgba(image, width: w, height: h)
    var (minX, minY, maxX, maxY) = (w, h, -1, -1)
    for y in 0..<h {
      for x in 0..<w where data[(y * w + x) * 4 + 3] > 12 {
        minX = min(minX, x)
        maxX = max(maxX, x)
        minY = min(minY, y)
        maxY = max(maxY, y)
      }
    }
    guard maxX - minX > 8, maxY - minY > 8 else { return nil }
    let (width, height) = (maxX - minX + 1, maxY - minY + 1)
    guard let cropped = image.cropping(to: CGRect(x: minX, y: minY, width: width, height: height)) else { return nil }
    return (cropped, [Double(minX) / Double(w), Double(minY) / Double(h), Double(width) / Double(w), Double(height) / Double(h)])
  }

  private static func shrink(_ image: CGImage, maxSide: Int) -> CGImage {
    let k = CGFloat(maxSide) / CGFloat(max(image.width, image.height))
    guard k < 1 else { return image }
    let size = CGSize(width: (CGFloat(image.width) * k).rounded(), height: (CGFloat(image.height) * k).rounded())
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    return UIGraphicsImageRenderer(size: size, format: format).image { _ in
      UIImage(cgImage: image).draw(in: CGRect(origin: .zero, size: size))
    }.cgImage ?? image
  }

  private static func write(_ image: CGImage, to url: URL) throws {
    guard let out = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
      throw StudioError("Could not write the picture")
    }
    CGImageDestinationAddImage(out, image, nil)
    guard CGImageDestinationFinalize(out) else { throw StudioError("Could not write the picture") }
  }

  /// Size, a 32x32 thumbnail for the main colours, and a 48x96 silhouette for the shape. JavaScript works out the rest.
  private static func describe(_ image: CGImage) -> [String: Any] {
    let shape = rgba(image, width: 48, height: 96)
    return [
      "width": image.width, "height": image.height,
      "pixels": rgba(image, width: 32, height: 32).map { Int($0) },
      "mask": stride(from: 3, to: shape.count, by: 4).map { Int(shape[$0]) },
    ]
  }
}
