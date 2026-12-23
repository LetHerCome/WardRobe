package expo.modules.wardrobestudio

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorSpace
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailabilityLight
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import java.io.File
import java.io.InputStream
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.roundToInt

internal class Cutout(private val context: Context) {
  fun run(input: Uri, output: File): Map<String, Any> {
    val photo = load(input, 1800)
    val subject = subject(photo)?.let(::trim)
    val final = shrink(subject ?: photo, MAX_SIDE)
    write(final, output)
    return describe(final) + mapOf("method" to if (subject != null) "subject" else "none", "labels" to labels(photo))
  }

  /** [keep] clears everything outside the outline; otherwise the stroke itself is erased. */
  fun edit(input: Uri, output: File, keep: Boolean, points: List<Double>, width: Double): Map<String, Any> {
    val image = load(input, 4096)
    val path = Path()
    for (i in 0 until points.size - 1 step 2) {
      val x = (points[i] * image.width).toFloat()
      val y = (points[i + 1] * image.height).toFloat()
      if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    val result = Bitmap.createBitmap(image.width, image.height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(result)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    if (keep) {
      // Painting the shape first and the photo inside it keeps the edge smooth, which clipping would not.
      path.close()
      canvas.drawPath(path, paint)
      paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
      canvas.drawBitmap(image, 0f, 0f, paint)
    } else {
      canvas.drawBitmap(image, 0f, 0f, paint)
      paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
      paint.style = Paint.Style.STROKE
      paint.strokeCap = Paint.Cap.ROUND
      paint.strokeJoin = Paint.Join.ROUND
      paint.strokeWidth = (width * image.width).toFloat()
      canvas.drawPath(path, paint)
    }
    val trimmed = trim(result) ?: throw StudioException("Nothing left in the picture")
    write(trimmed, output)
    return describe(trimmed)
  }

  // ML Kit ----------------------------------------------------------------------

  private fun subject(photo: Bitmap): Bitmap? {
    // Phones without Play services: the person can still cut the garment out by hand.
    if (GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(context) in NO_PLAY) return null
    val options = SubjectSegmenterOptions.Builder().enableForegroundBitmap().build()
    val client = SubjectSegmentation.getClient(options)
    try {
      while (true) {
        try {
          return Tasks.await(client.process(InputImage.fromBitmap(photo, 0)), 30, TimeUnit.SECONDS).foregroundBitmap
        } catch (error: ExecutionException) {
          // Right after installing, Play services may still be fetching the model.
          val waiting = (error.cause as? MlKitException)?.errorCode == MlKitException.UNAVAILABLE
          if (!waiting) return null
          if (giveUp == 0L) giveUp = System.currentTimeMillis() + MODEL_WAIT_MS
          if (System.currentTimeMillis() > giveUp) return null
          Thread.sleep(1500)
        }
      }
    } catch (error: Exception) {
      return null
    } finally {
      client.close()
    }
  }

  private fun labels(photo: Bitmap): List<Map<String, Any>> {
    val client = ImageLabeling.getClient(ImageLabelerOptions.DEFAULT_OPTIONS)
    return try {
      Tasks.await(client.process(InputImage.fromBitmap(photo, 0)), 10, TimeUnit.SECONDS)
        .map { mapOf("text" to it.text, "confidence" to it.confidence.toDouble()) }
    } catch (error: Exception) {
      emptyList()
    } finally {
      client.close()
    }
  }

  // Pixels ----------------------------------------------------------------------

  private fun <T> open(uri: Uri, read: (InputStream) -> T): T {
    val stream = if (uri.scheme == "content") context.contentResolver.openInputStream(uri) else File(uri.path!!).inputStream()
    return (stream ?: throw StudioException("Could not read the picture")).use(read)
  }

  fun load(uri: Uri, maxSide: Int): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open(uri) { BitmapFactory.decodeStream(it, null, bounds) }
    val options = BitmapFactory.Options().apply {
      inPreferredConfig = Bitmap.Config.ARGB_8888
      inPreferredColorSpace = ColorSpace.get(ColorSpace.Named.SRGB)
      inSampleSize = 1
      while (max(bounds.outWidth, bounds.outHeight) / (inSampleSize * 2) >= maxSide) inSampleSize *= 2
    }
    val raw = open(uri) { BitmapFactory.decodeStream(it, null, options) } ?: throw StudioException("Could not read the picture")
    val turn = Matrix()
    val orientation = try {
      open(uri) { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) }
    } catch (error: Exception) {
      ExifInterface.ORIENTATION_NORMAL
    }
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> turn.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> turn.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> turn.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> turn.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> turn.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { turn.postRotate(90f); turn.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_TRANSVERSE -> { turn.postRotate(270f); turn.postScale(-1f, 1f) }
    }
    val upright = if (turn.isIdentity) raw else Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, turn, true)
    return shrink(upright, maxSide)
  }

  private fun shrink(image: Bitmap, maxSide: Int): Bitmap {
    val k = maxSide.toFloat() / max(image.width, image.height)
    if (k >= 1) return image
    return Bitmap.createScaledBitmap(image, max(1, (image.width * k).roundToInt()), max(1, (image.height * k).roundToInt()), true)
  }

  /** Crops away the empty border. Null when nothing visible is left. */
  private fun trim(image: Bitmap): Bitmap? {
    val (w, h) = image.width to image.height
    val pixels = IntArray(w * h)
    image.getPixels(pixels, 0, w, 0, 0, w, h)
    var minX = w
    var minY = h
    var maxX = -1
    var maxY = -1
    for (y in 0 until h) for (x in 0 until w) {
      if ((pixels[y * w + x] ushr 24) > 12) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
    if (maxX - minX <= 8 || maxY - minY <= 8) return null
    return Bitmap.createBitmap(image, minX, minY, maxX - minX + 1, maxY - minY + 1)
  }

  private fun write(image: Bitmap, file: File) {
    val written = file.outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    if (!written) throw StudioException("Could not write the picture")
  }

  /** Size plus a 32x32 thumbnail, from which JavaScript works out the main colours. */
  private fun describe(image: Bitmap): Map<String, Any> {
    val small = Bitmap.createScaledBitmap(image, 32, 32, true)
    val pixels = IntArray(32 * 32)
    small.getPixels(pixels, 0, 32, 0, 0, 32, 32)
    // Premultiplied RGBA, the same as on iOS.
    val rgba = pixels.flatMap { p ->
      val a = p ushr 24
      listOf(((p shr 16) and 255) * a / 255, ((p shr 8) and 255) * a / 255, (p and 255) * a / 255, a)
    }
    return mapOf("width" to image.width, "height" to image.height, "pixels" to rgba)
  }

  private companion object {
    const val MAX_SIDE = 1200
    const val MODEL_WAIT_MS = 45_000L
    val NO_PLAY = setOf(ConnectionResult.SERVICE_MISSING, ConnectionResult.SERVICE_DISABLED, ConnectionResult.SERVICE_INVALID)

    /** One wait for the whole run of the app, not one for each of twenty photos. */
    @Volatile
    var giveUp = 0L
  }
}
