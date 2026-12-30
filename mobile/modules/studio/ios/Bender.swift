import CoreGraphics
import Foundation

/// Bends a photo along a net of triangles. Every point is five numbers: place in the photo, place in the result, both from
/// 0 to 1, and light. The same sums as in `Bender.kt` and in the browser.
enum Bender {
  static func bend(_ photo: CGImage, width: Int, height: Int, points: [Double], triangles: [Int]) throws -> CGImage {
    let (sw, sh) = (photo.width, photo.height)
    guard sw > 1, sh > 1, (1...4096).contains(width), (1...4096).contains(height),
      triangles.allSatisfy({ $0 >= 0 && $0 * 5 + 4 < points.count })
    else { throw StudioError("Could not bend the picture") }
    // Colours here are already multiplied by how solid the pixel is.
    let src = Cutout.rgba(photo, width: sw, height: sh)
    var out = [UInt8](repeating: 0, count: width * height * 4)
    src.withUnsafeBufferPointer { src in
      points.withUnsafeBufferPointer { p in
        out.withUnsafeMutableBufferPointer { out in
          for t in stride(from: 0, through: triangles.count - 3, by: 3) {
            let (a, b, c) = (triangles[t] * 5, triangles[t + 1] * 5, triangles[t + 2] * 5)
            let ax = p[a + 2] * Double(width)
            let ay = p[a + 3] * Double(height)
            let bx = p[b + 2] * Double(width) - ax
            let by = p[b + 3] * Double(height) - ay
            let cx = p[c + 2] * Double(width) - ax
            let cy = p[c + 3] * Double(height) - ay
            let area = bx * cy - cx * by
            if abs(area) < 1e-6 { continue }
            let x0 = max(0, Int((min(0, bx, cx) + ax - 0.5).rounded(.up)))
            let x1 = min(width - 1, Int((max(0, bx, cx) + ax - 0.5).rounded(.down)))
            let y0 = max(0, Int((min(0, by, cy) + ay - 0.5).rounded(.up)))
            let y1 = min(height - 1, Int((max(0, by, cy) + ay - 0.5).rounded(.down)))
            if x0 > x1 || y0 > y1 { continue }
            for y in y0...y1 {
              for x in x0...x1 {
                let px = Double(x) + 0.5 - ax
                let py = Double(y) + 0.5 - ay
                let v = (px * cy - cx * py) / area
                let w = (bx * py - px * by) / area
                let u = 1 - v - w
                if u < -1e-5 || v < -1e-5 || w < -1e-5 { continue }
                let across = p[a] * u + p[b] * v + p[c] * w
                let down = p[a + 1] * u + p[b + 1] * v + p[c + 1] * w
                // The net of a photo turned upright goes a little past its edges, where there is nothing.
                if across < -1e-5 || down < -1e-5 || across > 1.00001 || down > 1.00001 { continue }
                let light = p[a + 4] * u + p[b + 4] * v + p[c + 4] * w
                let sx = min(max(across * Double(sw) - 0.5, 0), Double(sw) - 1.001)
                let sy = min(max(down * Double(sh) - 0.5, 0), Double(sh) - 1.001)
                let (ix, iy) = (Int(sx), Int(sy))
                let (fx, fy) = (sx - Double(ix), sy - Double(iy))
                let from = (iy * sw + ix) * 4
                let (k0, k1, k2, k3) = ((1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy)
                let next = from + sw * 4
                func mixed(_ n: Int) -> Double {
                  let upper = Double(src[from + n]) * k0 + Double(src[from + 4 + n]) * k1
                  return upper + Double(src[next + n]) * k2 + Double(src[next + 4 + n]) * k3
                }
                let alpha = mixed(3)
                if alpha < 0.5 { continue }
                let i = (y * width + x) * 4
                let under = 1 - alpha / 255
                let sum = min(255, alpha + Double(out[i + 3]) * under)
                for n in 0..<3 {
                  out[i + n] = UInt8(min(sum, mixed(n) * light + Double(out[i + n]) * under).rounded(.down))
                }
                out[i + 3] = UInt8(sum.rounded())
              }
            }
          }
        }
      }
    }
    let image = out.withUnsafeMutableBytes { bytes in
      CGContext(
        data: bytes.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)?.makeImage()
    }
    guard let image else { throw StudioError("Could not bend the picture") }
    return image
  }
}
