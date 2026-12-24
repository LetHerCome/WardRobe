package expo.modules.wardrobestudio

import android.content.Context
import android.graphics.Bitmap
import org.tensorflow.lite.Interpreter
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Finds people and clothes with two small models that travel inside the app (see `art/models.py`), so photos are cut out
 * from the first minute, with no network and on phones without Google Play. `preview/eyes.js` does the same in the browser.
 */
internal class Eyes(private val context: Context) {
  /** A share of the picture's width and height, from 0 to 1. */
  private class Dot(val x: Float, val y: Float)

  /** How much every pixel belongs to the person or the garment, from 0 to 1. */
  class Mask(val side: Int, val values: FloatArray) {
    val share get() = values.count { it > 0.5f } / values.size.toFloat()

    /** Two masks of the same thing are close to 1. */
    fun likeness(other: Mask): Float {
      var both = 0
      var either = 0
      for (y in 0 until side) for (x in 0 until side) {
        val a = values[y * side + x] > 0.5f
        val b = other.values[y * other.side / side * other.side + x * other.side / side] > 0.5f
        if (a && b) both++
        if (a || b) either++
      }
      return if (either == 0) 0f else both / either.toFloat()
    }

    /** As a see-through picture, to draw over the photo. */
    fun picture(): Bitmap =
      Bitmap.createBitmap(IntArray(values.size) { (values[it].coerceIn(0f, 1f) * 255).roundToInt() shl 24 }, side, side, Bitmap.Config.ARGB_8888)
  }

  fun garment(photo: Bitmap): Mask? = touch(photo, MIDDLE).takeIf { it.share in 0.02f..0.97f }

  fun person(photo: Bitmap): Mask? {
    val rough = ask("person.tflite", photo, 256, null)
    if (rough.share < 0.02f) return null
    val dots = spine(rough)
    if (dots.size < 3) return rough
    val fine = touch(photo, dots)
    // The finer outline is used when it is about the same person, and not only their shirt.
    return if (fine.likeness(rough) > SAME) fine else rough
  }

  /** Whatever the dots are on. */
  private fun touch(photo: Bitmap, dots: List<Dot>) = ask("touch.tflite", photo, 512, dots)

  /** Points inside the person, from the head to the feet: in every row, the middle of its widest stretch. */
  private fun spine(mask: Mask): List<Dot> = (1 until 20).mapNotNull { i ->
    val row = mask.side * i / 20 * mask.side
    var from = -1
    var best = 0
    var at = 0f
    for (x in 0..mask.side) {
      val on = x < mask.side && mask.values[row + x] > 0.8f
      if (on && from < 0) from = x
      if (on || from < 0) continue
      if (x - from > best) {
        best = x - from
        at = (x + from) / 2f
      }
      from = -1
    }
    if (best > mask.side * 0.03f) Dot(at / mask.side, i / 20f) else null
  }

  private fun ask(model: String, photo: Bitmap, side: Int, dots: List<Dot>?): Mask {
    val pixels = IntArray(side * side)
    small(photo, side).getPixels(pixels, 0, side, 0, 0, side, side)
    val input = numbers(pixels.size * if (dots == null) 3 else 4)
    pixels.forEachIndexed { i, p ->
      input.putFloat(((p shr 16) and 255) / 255f).putFloat(((p shr 8) and 255) / 255f).putFloat((p and 255) / 255f)
      if (dots != null) input.putFloat(if (dots.any { near(it, i % side, i / side, side) }) 1f else 0f)
    }
    input.rewind()
    val output = numbers(pixels.size)
    val options = Interpreter.Options().setNumThreads(min(4, Runtime.getRuntime().availableProcessors()))
    Interpreter(file(model), options).use { it.run(input, output) }
    output.rewind()
    return Mask(side, FloatArray(pixels.size).also { output.asFloatBuffer().get(it) })
  }

  private fun near(dot: Dot, x: Int, y: Int, side: Int): Boolean {
    val dx = x - dot.x * side
    val dy = y - dot.y * side
    return dx * dx + dy * dy <= DOT * DOT
  }

  /** Halves the picture until it is close: one big jump would skip most of its pixels. */
  private fun small(photo: Bitmap, side: Int): Bitmap {
    var picture = photo
    while (max(picture.width, picture.height) > side * 2) {
      val (w, h) = max(side, picture.width / 2) to max(side, picture.height / 2)
      picture = Bitmap.createScaledBitmap(picture, w, h, true)
    }
    return Bitmap.createScaledBitmap(picture, side, side, true)
  }

  private fun file(name: String): ByteBuffer {
    val bytes = context.assets.open(name).use { it.readBytes() }
    return ByteBuffer.allocateDirect(bytes.size).order(ByteOrder.nativeOrder()).put(bytes).also { it.rewind() }
  }

  private fun numbers(count: Int) = ByteBuffer.allocateDirect(count * 4).order(ByteOrder.nativeOrder())

  companion object {
    /** From this likeness on, two masks are about the same thing. */
    const val SAME = 0.72f

    /** The size of a dot, in the model's pixels. */
    private const val DOT = 6f

    /** People put a garment in the middle of the photo. Not lower: between the legs of trousers there is the floor. */
    private val MIDDLE = listOf(Dot(0.5f, 0.3f), Dot(0.5f, 0.4f), Dot(0.5f, 0.5f))

    /** What stays of a photo once its background is gone. */
    fun left(cut: Bitmap): Mask {
      val side = 256
      val pixels = IntArray(side * side)
      Bitmap.createScaledBitmap(cut, side, side, true).getPixels(pixels, 0, side, 0, 0, side, side)
      return Mask(side, FloatArray(pixels.size) { (pixels[it] ushr 24) / 255f })
    }
  }
}
