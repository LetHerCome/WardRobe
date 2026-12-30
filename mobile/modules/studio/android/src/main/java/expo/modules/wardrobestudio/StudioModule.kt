package expo.modules.wardrobestudio

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

class SpriteRecord : Record {
  @Field val kind: String = "image"
  @Field val uri: String? = null
  @Field val text: String = ""
  @Field val fontUri: String? = null
  @Field val size: Double = 0.0
  @Field val color: String = "#000000"
  @Field val w: Double = 0.0
  @Field val h: Double = 0.0
  @Field val radius: Double = 0.0
  @Field val anchor: String = "center"
  @Field val track: List<Double> = emptyList()
}

class SceneRecord : Record {
  @Field val width: Int = 1080
  @Field val height: Int = 1920
  @Field val fps: Int = 30
  @Field val frames: Int = 0

  /** When the person asked for the video, in milliseconds since 1970. */
  @Field val startedAt: Double = 0.0

  /** Width of the space the tracks are written in. The output is scaled from it. */
  @Field val designWidth: Double = 1080.0
  @Field val background: List<String> = emptyList()
  @Field val sprites: List<SpriteRecord> = emptyList()
}

class BendRecord : Record {
  @Field val width: Int = 0
  @Field val height: Int = 0
  @Field val points: List<Double> = emptyList()
  @Field val triangles: List<Int> = emptyList()
}

class StudioException(message: String, cause: Throwable? = null) : CodedException(message, cause)

class StudioModule : Module() {
  // Cutouts and videos are heavy: one at a time.
  private val mutex = Mutex()

  /** Stopping is a moment in time, so it also reaches a video that is still waiting its turn. */
  @Volatile
  private var stoppedAt = 0L

  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WardrobeStudio")
    Events("onProgress")

    AsyncFunction("cutout") Coroutine { input: String, output: String, what: String ->
      heavy { Cutout(context).run(Uri.parse(input), fileOf(output), what == "person") }
    }

    AsyncFunction("edit") Coroutine { input: String, output: String, mode: String, points: List<Double>, width: Double ->
      heavy { Cutout(context).edit(Uri.parse(input), fileOf(output), mode == "keep", points, width) }
    }

    AsyncFunction("outline") Coroutine { input: String, w: Int, h: Int ->
      heavy { Cutout(context).outline(Uri.parse(input), w, h) }
    }

    AsyncFunction("joints") Coroutine { input: String ->
      heavy { Cutout(context).joints(Uri.parse(input)) }
    }

    AsyncFunction("bend") Coroutine { input: String, output: String, bend: BendRecord ->
      heavy { Cutout(context).bend(Uri.parse(input), fileOf(output), bend) }
    }

    AsyncFunction("renderVideo") Coroutine { scene: SceneRecord, output: String ->
      heavy {
        ReelEncoder(context, scene, fileOf(output)) { stoppedAt >= scene.startedAt.toLong() }
          .run { sendEvent("onProgress", mapOf("progress" to it)) }
      }
    }

    Function("cancelVideo") { stoppedAt = System.currentTimeMillis() }

    AsyncFunction("saveToGallery") Coroutine { uri: String ->
      withContext(Dispatchers.IO) { saveToGallery(fileOf(uri)) }
    }
  }

  private suspend fun <T> heavy(block: () -> T): T = mutex.withLock { withContext(Dispatchers.Default) { block() } }

  private fun fileOf(uri: String) = File(Uri.parse(uri).path ?: throw StudioException("Not a file: $uri"))

  /** Needs no permission from Android 10 on. Older phones get the share sheet instead. */
  private fun saveToGallery(file: File): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "unsupported"
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Video.Media.DISPLAY_NAME, file.name)
      put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
      put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/WardRobe")
      put(MediaStore.Video.Media.IS_PENDING, 1)
    }
    val target = resolver.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
      ?: throw StudioException("Could not save the video")
    try {
      resolver.openOutputStream(target)!!.use { out -> file.inputStream().use { it.copyTo(out) } }
      resolver.update(target, ContentValues().apply { put(MediaStore.Video.Media.IS_PENDING, 0) }, null, null)
    } catch (error: Exception) {
      resolver.delete(target, null, null)
      throw StudioException("Could not save the video", error)
    }
    return "saved"
  }
}
