package expo.modules.wardrobestudio

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import android.view.Surface
import java.io.File
import kotlin.math.ceil
import kotlin.math.max

/** Draws the frames JavaScript worked out and writes them as an H.264 video. */
internal class ReelEncoder(
  private val context: Context,
  private val scene: SceneRecord,
  private val output: File,
  private val stopped: () -> Boolean,
) {
  /** Quad size and offset are in design units, the same as the tracks. */
  private class Sprite(val texture: Int, val left: Float, val top: Float, val width: Float, val height: Float, val track: DoubleArray)

  fun run(progress: (Double) -> Unit) {
    if (scene.frames <= 0 || scene.background.size < scene.frames) throw StudioException("Empty scene")
    if (stopped()) return
    output.delete()
    val (codec, width, height) = openEncoder()
    var input: Surface? = null
    var muxer: MediaMuxer? = null
    var gl: SpriteRenderer? = null
    var finished = false
    try {
      val surface = codec.createInputSurface()
      input = surface
      codec.start()
      val writer = MediaMuxer(output.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      muxer = writer
      val drain = Drain(codec, writer, stopped)
      val renderer = SpriteRenderer(surface, width, height, scene.designWidth.toFloat())
      gl = renderer
      val sprites = prepare(renderer, (width / scene.designWidth).toFloat())
      val colors = scene.background.toSet().associateWith { Color.parseColor(it) }
      for (frame in 0 until scene.frames) {
        if (stopped()) return
        renderer.begin(colors.getValue(scene.background[frame]))
        val i = frame * STRIDE
        for (s in sprites) {
          val alpha = s.track[i + 4].toFloat()
          val scale = s.track[i + 2].toFloat()
          if (alpha <= 0.002f || scale <= 0.002f) continue
          renderer.draw(
            s.texture, s.left, s.top, s.width, s.height,
            s.track[i].toFloat(), s.track[i + 1].toFloat(), scale, s.track[i + 3].toFloat(), alpha,
          )
        }
        renderer.end(frame * 1_000_000_000L / scene.fps)
        drain.step(false)
        if (frame % 6 == 0) progress(frame.toDouble() / scene.frames)
      }
      codec.signalEndOfInputStream()
      drain.step(true)
      if (stopped()) return
      writer.stop()
      finished = true
      progress(1.0)
    } catch (error: StudioException) {
      throw error
    } catch (error: Exception) {
      throw StudioException("Could not make the video: ${error.message}", error)
    } finally {
      gl?.release()
      runCatching { codec.stop() }
      codec.release()
      input?.release()
      runCatching { muxer?.release() }
      if (!finished) output.delete()
    }
  }

  /** The first encoder on this phone that takes the size asked for, or the closest one below it. */
  private fun openEncoder(): Triple<MediaCodec, Int, Int> {
    val mime = MediaFormat.MIMETYPE_VIDEO_AVC
    for (width in listOf(scene.width, 720, 540).filter { it <= scene.width }.distinct()) {
      val height = (width * scene.height / scene.width) and 1.inv()
      for (info in MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos) {
        if (!info.isEncoder || mime !in info.supportedTypes) continue
        val video = info.getCapabilitiesForType(mime).videoCapabilities ?: continue
        if (!video.isSizeSupported(width, height)) continue
        val format = MediaFormat.createVideoFormat(mime, width, height).apply {
          setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
          setInteger(MediaFormat.KEY_BIT_RATE, video.bitrateRange.clamp(width * height * 6))
          setInteger(MediaFormat.KEY_FRAME_RATE, scene.fps)
          setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        }
        val codec = runCatching { MediaCodec.createByCodecName(info.name) }.getOrNull() ?: continue
        try {
          codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
          return Triple(codec, width, height)
        } catch (error: Exception) {
          codec.release()
        }
      }
    }
    throw StudioException("This phone has no video encoder")
  }

  private class Drain(private val codec: MediaCodec, private val muxer: MediaMuxer, private val stopped: () -> Boolean) {
    private val info = MediaCodec.BufferInfo()
    private var track = -1
    private var idle = 0

    fun step(untilEnd: Boolean) {
      while (true) {
        val index = codec.dequeueOutputBuffer(info, if (untilEnd) 10_000L else 0L)
        when {
          index == MediaCodec.INFO_TRY_AGAIN_LATER -> {
            if (!untilEnd || stopped()) return
            // About five seconds without an answer: better an error than waiting forever.
            if (++idle > 500) throw StudioException("The encoder stopped answering")
          }
          index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            track = muxer.addTrack(codec.outputFormat)
            muxer.start()
          }
          index >= 0 -> {
            idle = 0
            val config = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
            if (!config && info.size > 0 && track >= 0) {
              muxer.writeSampleData(track, codec.getOutputBuffer(index)!!, info)
            }
            codec.releaseOutputBuffer(index, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
          }
        }
      }
    }
  }

  // Sprites ---------------------------------------------------------------------

  private fun prepare(renderer: SpriteRenderer, scale: Float): List<Sprite> {
    // One texture per picture, at the largest size it is ever shown.
    val sides = HashMap<String, Double>()
    for (s in scene.sprites) s.uri?.let { sides[it] = max(sides[it] ?: 0.0, max(s.w, s.h) * scale * 1.1) }
    val pictures = HashMap<String, Int>()
    val fonts = HashMap<String, Typeface>()
    return scene.sprites.map { s ->
      if (s.track.size < scene.frames * STRIDE) throw StudioException("A track is too short")
      val track = s.track.toDoubleArray()
      when (s.kind) {
        "text" -> {
          val face = s.fontUri?.let { uri -> fonts.getOrPut(uri) { typeface(uri) } } ?: Typeface.DEFAULT_BOLD
          val bitmap = text(s, face, scale)
          val w = bitmap.width / scale
          val h = bitmap.height / scale
          Sprite(renderer.upload(bitmap), if (s.anchor == "left") 0f else -w / 2, -h / 2, w, h, track)
        }
        "rect" -> {
          val bitmap = rect(s, scale)
          val w = s.w.toFloat()
          val h = s.h.toFloat()
          Sprite(renderer.upload(bitmap), -w / 2, -h / 2, w, h, track)
        }
        else -> {
          val uri = s.uri ?: throw StudioException("A picture is missing")
          val texture = pictures.getOrPut(uri) {
            renderer.upload(Cutout(context).load(Uri.parse(uri), ceil(sides.getValue(uri)).toInt()))
          }
          val w = s.w.toFloat()
          val h = s.h.toFloat()
          Sprite(texture, -w / 2, -h / 2, w, h, track)
        }
      }
    }
  }

  private fun typeface(uri: String): Typeface =
    runCatching { Typeface.createFromFile(Uri.parse(uri).path!!) }.getOrDefault(Typeface.DEFAULT_BOLD)

  private fun rect(s: SpriteRecord, scale: Float): Bitmap {
    // A plain colour needs a single pixel, stretched to size by the graphics chip.
    val flat = s.radius <= 0
    val w = if (flat) 1 else max(1, (s.w * scale).toInt())
    val h = if (flat) 1 else max(1, (s.h * scale).toInt())
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor(s.color) }
    val radius = (s.radius * scale).toFloat()
    Canvas(bitmap).drawRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), radius, radius, paint)
    return bitmap
  }

  private fun text(s: SpriteRecord, face: Typeface, scale: Float): Bitmap {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
      typeface = face
      textSize = (s.size * scale).toFloat()
      color = Color.parseColor(s.color)
    }
    val metrics = paint.fontMetrics
    val ink = Rect().also { paint.getTextBounds(s.text, 0, s.text.length, it) }
    val w = ceil(max(paint.measureText(s.text), ink.right.toFloat())).toInt() + 4
    val h = ceil(metrics.descent - metrics.ascent).toInt()
    val bitmap = Bitmap.createBitmap(max(1, w), max(1, h), Bitmap.Config.ARGB_8888)
    Canvas(bitmap).drawText(s.text, 2f, -metrics.ascent, paint)
    return bitmap
  }

  private companion object {
    const val STRIDE = 5
  }
}
