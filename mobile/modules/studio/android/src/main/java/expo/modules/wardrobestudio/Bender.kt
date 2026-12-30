package expo.modules.wardrobestudio

import android.graphics.Bitmap
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Bends a photo along a net of triangles. Every point is five numbers: place in the photo, place in the result, both from
 * 0 to 1, and light. The same sums as in `Bender.swift` and in the browser.
 */
internal object Bender {
  fun bend(photo: Bitmap, width: Int, height: Int, points: DoubleArray, triangles: IntArray): Bitmap {
    val (sw, sh) = photo.width to photo.height
    if (sw < 2 || sh < 2 || width !in 1..4096 || height !in 1..4096) throw StudioException("Could not bend the picture")
    if (triangles.any { it < 0 || it * 5 + 4 >= points.size }) throw StudioException("Could not bend the picture")
    val src = IntArray(sw * sh)
    photo.getPixels(src, 0, sw, 0, 0, sw, sh)
    val out = IntArray(width * height)
    for (t in 0..triangles.size - 3 step 3) {
      val a = triangles[t] * 5
      val b = triangles[t + 1] * 5
      val c = triangles[t + 2] * 5
      val ax = points[a + 2] * width
      val ay = points[a + 3] * height
      val bx = points[b + 2] * width - ax
      val by = points[b + 3] * height - ay
      val cx = points[c + 2] * width - ax
      val cy = points[c + 3] * height - ay
      val area = bx * cy - cx * by
      if (abs(area) < 1e-6) continue
      val x0 = max(0, ceil(min(0.0, min(bx, cx)) + ax - 0.5).toInt())
      val x1 = min(width - 1, floor(max(0.0, max(bx, cx)) + ax - 0.5).toInt())
      val y0 = max(0, ceil(min(0.0, min(by, cy)) + ay - 0.5).toInt())
      val y1 = min(height - 1, floor(max(0.0, max(by, cy)) + ay - 0.5).toInt())
      for (y in y0..y1) for (x in x0..x1) {
        val px = x + 0.5 - ax
        val py = y + 0.5 - ay
        val v = (px * cy - cx * py) / area
        val w = (bx * py - px * by) / area
        val u = 1 - v - w
        if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue
        val across = points[a] * u + points[b] * v + points[c] * w
        val down = points[a + 1] * u + points[b + 1] * v + points[c + 1] * w
        // The net of a photo turned upright goes a little past its edges, where there is nothing.
        if (across < -1e-5 || down < -1e-5 || across > 1.00001 || down > 1.00001) continue
        val sx = (across * sw - 0.5).coerceIn(0.0, sw - 1.001)
        val sy = (down * sh - 0.5).coerceIn(0.0, sh - 1.001)
        val light = points[a + 4] * u + points[b + 4] * v + points[c + 4] * w
        val ix = sx.toInt()
        val iy = sy.toInt()
        val fx = sx - ix
        val fy = sy - iy
        var red = 0.0
        var green = 0.0
        var blue = 0.0
        var alpha = 0.0
        for (n in 0 until 4) {
          val p = src[(iy + (n shr 1)) * sw + ix + (n and 1)]
          val part = (p ushr 24) * (if (n and 1 == 1) fx else 1 - fx) * (if (n shr 1 == 1) fy else 1 - fy)
          alpha += part
          red += ((p shr 16) and 255) * part
          green += ((p shr 8) and 255) * part
          blue += (p and 255) * part
        }
        if (alpha < 0.5) continue
        val i = y * width + x
        val old = out[i]
        val under = (old ushr 24) * (1 - alpha / 255)
        val sum = alpha + under
        fun one(new: Double, shift: Int) = ((new * light + ((old shr shift) and 255) * under) / sum).roundToInt().coerceIn(0, 255) shl shift
        out[i] = (sum.roundToInt().coerceIn(0, 255) shl 24) or one(red, 16) or one(green, 8) or one(blue, 0)
      }
    }
    return Bitmap.createBitmap(out, width, height, Bitmap.Config.ARGB_8888)
  }
}
