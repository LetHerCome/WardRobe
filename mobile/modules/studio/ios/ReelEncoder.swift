import AVFoundation
import CoreText
import UIKit

/// Draws the frames JavaScript worked out and writes them as an H.264 video.
final class ReelEncoder {
  private let scene: SceneRecord
  private let output: URL
  private let stopped: () -> Bool
  private let stride = 5

  init(scene: SceneRecord, output: URL, stopped: @escaping () -> Bool) {
    self.scene = scene
    self.output = output
    self.stopped = stopped
  }

  private struct Sprite {
    let image: CGImage
    /// Drawing rectangle around the sprite's own origin, in output pixels.
    let rect: CGRect
    let track: [Double]
  }

  func run(progress: (Double) -> Void) throws {
    let scale = CGFloat(scene.width) / CGFloat(scene.designWidth)
    guard scene.frames > 0, scene.background.count >= scene.frames else { throw StudioError("Empty scene") }
    if stopped() { return }
    let sprites = try prepare(scale: scale)
    let colors = Dictionary(uniqueKeysWithValues: Set(scene.background).map { ($0, UIColor(hex: $0).cgColor) })

    try? FileManager.default.removeItem(at: output)
    let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
    let input = AVAssetWriterInput(
      mediaType: .video,
      outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: scene.width,
        AVVideoHeightKey: scene.height,
        AVVideoCompressionPropertiesKey: [
          AVVideoAverageBitRateKey: scene.width * scene.height * 6,
          AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
          AVVideoMaxKeyFrameIntervalKey: scene.fps,
        ],
        AVVideoColorPropertiesKey: [
          AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
          AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
          AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
        ],
      ])
    input.expectsMediaDataInRealTime = false
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: scene.width,
        kCVPixelBufferHeightKey as String: scene.height,
        kCVPixelBufferCGImageCompatibilityKey as String: true,
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
      ])
    writer.add(input)
    guard writer.startWriting() else { throw writer.error ?? StudioError("Could not start the video") }
    writer.startSession(atSourceTime: .zero)

    for frame in 0..<scene.frames {
      if stopped() { return abort(writer) }
      while !input.isReadyForMoreMediaData {
        // The system stops the encoder when the app goes to the background.
        if writer.status != .writing { throw writer.error ?? StudioError("The video was interrupted") }
        if stopped() { return abort(writer) }
        Thread.sleep(forTimeInterval: 0.002)
      }
      try autoreleasepool {
        guard let pool = adaptor.pixelBufferPool else { throw StudioError("The video was interrupted") }
        var buffer: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer)
        guard let buffer else { throw StudioError("Out of memory") }
        draw(frame, on: buffer, sprites: sprites, background: colors[scene.background[frame]]!, scale: scale)
        let time = CMTime(value: CMTimeValue(frame), timescale: CMTimeScale(scene.fps))
        guard adaptor.append(buffer, withPresentationTime: time) else {
          throw writer.error ?? StudioError("Could not write a frame")
        }
      }
      if frame % 6 == 0 { progress(Double(frame) / Double(scene.frames)) }
    }

    input.markAsFinished()
    let done = DispatchSemaphore(value: 0)
    writer.finishWriting { done.signal() }
    done.wait()
    guard writer.status == .completed else { throw writer.error ?? StudioError("Could not finish the video") }
    progress(1)
  }

  private func abort(_ writer: AVAssetWriter) {
    writer.cancelWriting()
    try? FileManager.default.removeItem(at: output)
  }

  private func draw(_ frame: Int, on buffer: CVPixelBuffer, sprites: [Sprite], background: CGColor, scale: CGFloat) {
    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
    guard
      let c = CGContext(
        data: CVPixelBufferGetBaseAddress(buffer), width: scene.width, height: scene.height, bitsPerComponent: 8,
        bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
    else { return }
    c.interpolationQuality = .medium
    c.setFillColor(background)
    c.fill(CGRect(x: 0, y: 0, width: scene.width, height: scene.height))
    // From here on y grows downwards, as in the tracks.
    c.translateBy(x: 0, y: CGFloat(scene.height))
    c.scaleBy(x: 1, y: -1)
    for sprite in sprites {
      let i = frame * stride
      let alpha = sprite.track[i + 4]
      let size = CGFloat(sprite.track[i + 2])
      if alpha <= 0.002 || size <= 0.002 { continue }
      c.saveGState()
      c.translateBy(x: CGFloat(sprite.track[i]) * scale, y: CGFloat(sprite.track[i + 1]) * scale)
      c.rotate(by: CGFloat(sprite.track[i + 3]) * .pi / 180)
      c.scaleBy(x: size, y: -size)
      c.setAlpha(CGFloat(alpha))
      c.draw(sprite.image, in: sprite.rect)
      c.restoreGState()
    }
  }

  // MARK: - Sprites

  private func prepare(scale: CGFloat) throws -> [Sprite] {
    var pictures: [URL: CGImage] = [:]
    // One decode per picture, at the largest size it is ever shown.
    var sides: [URL: CGFloat] = [:]
    for s in scene.sprites {
      if let uri = s.uri { sides[uri] = max(sides[uri] ?? 0, CGFloat(max(s.w, s.h)) * scale * 1.1) }
    }
    return try scene.sprites.map { s in
      guard s.track.count >= scene.frames * stride else { throw StudioError("A track is too short") }
      switch s.kind {
      case "text":
        let (image, size) = text(s, scale: scale)
        let x = s.anchor == "left" ? 0 : -size.width / 2
        return Sprite(image: image, rect: CGRect(x: x, y: -size.height / 2, width: size.width, height: size.height), track: s.track)
      case "rect":
        let size = CGSize(width: s.w * scale, height: s.h * scale)
        return Sprite(image: rect(s, size: size, scale: scale), rect: centred(size), track: s.track)
      default:
        guard let uri = s.uri else { throw StudioError("A picture is missing") }
        let image = try pictures[uri] ?? Cutout.load(uri, maxSide: Int((sides[uri] ?? 1200).rounded(.up)))
        pictures[uri] = image
        return Sprite(image: image, rect: centred(CGSize(width: s.w * scale, height: s.h * scale)), track: s.track)
      }
    }
  }

  private func centred(_ size: CGSize) -> CGRect {
    CGRect(x: -size.width / 2, y: -size.height / 2, width: size.width, height: size.height)
  }

  private func render(_ size: CGSize, _ body: (CGContext) -> Void) -> CGImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    let whole = CGSize(width: max(1, size.width.rounded(.up)), height: max(1, size.height.rounded(.up)))
    return UIGraphicsImageRenderer(size: whole, format: format).image { body($0.cgContext) }.cgImage!
  }

  private func rect(_ s: SpriteRecord, size: CGSize, scale: CGFloat) -> CGImage {
    render(size) { _ in
      UIColor(hex: s.color).setFill()
      // Not UIBezierPath's own rounding, whose smoothed corners would flatten a full circle.
      let radius = min(CGFloat(s.radius) * scale, min(size.width, size.height) / 2)
      let path = CGPath(roundedRect: CGRect(origin: .zero, size: size), cornerWidth: radius, cornerHeight: radius, transform: nil)
      UIBezierPath(cgPath: path).fill()
    }
  }

  private func text(_ s: SpriteRecord, scale: CGFloat) -> (CGImage, CGSize) {
    let points = CGFloat(s.size) * scale
    var font = UIFont.systemFont(ofSize: points, weight: .heavy)
    if let uri = s.fontUri,
      let found = CTFontManagerCreateFontDescriptorsFromURL(uri as CFURL) as? [CTFontDescriptor],
      let first = found.first {
      font = CTFontCreateWithFontDescriptor(first, points, nil) as UIFont
    }
    let line = NSAttributedString(string: s.text, attributes: [.font: font, .foregroundColor: UIColor(hex: s.color)])
    let measured = line.size()
    // Centred on the title's own font, so that an emoji does not push the line down.
    let size = CGSize(width: measured.width.rounded(.up) + 4, height: max(measured.height, points * 1.5).rounded(.up))
    let baseline = size.height / 2 + (font.ascender + font.descender) / 2
    let picture = render(size) { _ in
      line.draw(with: CGRect(x: 2, y: baseline, width: size.width, height: 0), options: [], context: nil)
    }
    return (picture, size)
  }
}

extension UIColor {
  convenience init(hex: String) {
    let n = UInt32(hex.replacingOccurrences(of: "#", with: ""), radix: 16) ?? 0
    self.init(
      red: CGFloat((n >> 16) & 255) / 255, green: CGFloat((n >> 8) & 255) / 255, blue: CGFloat(n & 255) / 255, alpha: 1)
  }
}
