package expo.modules.wardrobestudio

import android.graphics.Bitmap
import android.graphics.Color
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLExt
import android.opengl.EGLSurface
import android.opengl.GLES30
import android.opengl.GLUtils
import android.view.Surface
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.cos
import kotlin.math.sin

/** Draws textured rectangles onto the video encoder's surface. */
internal class SpriteRenderer(surface: Surface, private val width: Int, private val height: Int, private val designWidth: Float) {
  private val display: EGLDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
  private val context: EGLContext
  private val target: EGLSurface
  private val program: Int
  private val textures = ArrayList<Int>()
  private val corner = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
    .apply { put(floatArrayOf(0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f)); position(0) }
  private val uRect: Int
  private val uPlace: Int
  private val uTurn: Int
  private val uView: Int
  private val uAlpha: Int

  init {
    val version = IntArray(2)
    check(EGL14.eglInitialize(display, version, 0, version, 1)) { "No graphics display" }
    val attributes = intArrayOf(
      EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
      EGL14.EGL_RENDERABLE_TYPE, EGLExt.EGL_OPENGL_ES3_BIT_KHR,
      EGL_RECORDABLE_ANDROID, 1,
      EGL14.EGL_NONE,
    )
    val configs = arrayOfNulls<EGLConfig>(1)
    val count = IntArray(1)
    check(EGL14.eglChooseConfig(display, attributes, 0, configs, 0, 1, count, 0) && count[0] > 0) { "No graphics setup for video" }
    context = EGL14.eglCreateContext(
      display, configs[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE), 0,
    )
    check(context != EGL14.EGL_NO_CONTEXT) { "No graphics context" }
    target = EGL14.eglCreateWindowSurface(display, configs[0], surface, intArrayOf(EGL14.EGL_NONE), 0)
    check(EGL14.eglMakeCurrent(display, target, target, context)) { "Could not draw on the video" }

    program = GLES30.glCreateProgram().also { p ->
      GLES30.glAttachShader(p, compile(GLES30.GL_VERTEX_SHADER, VERTEX))
      GLES30.glAttachShader(p, compile(GLES30.GL_FRAGMENT_SHADER, FRAGMENT))
      GLES30.glLinkProgram(p)
      val ok = IntArray(1)
      GLES30.glGetProgramiv(p, GLES30.GL_LINK_STATUS, ok, 0)
      check(ok[0] == GLES30.GL_TRUE) { GLES30.glGetProgramInfoLog(p) }
    }
    uRect = GLES30.glGetUniformLocation(program, "uRect")
    uPlace = GLES30.glGetUniformLocation(program, "uPlace")
    uTurn = GLES30.glGetUniformLocation(program, "uTurn")
    uView = GLES30.glGetUniformLocation(program, "uView")
    uAlpha = GLES30.glGetUniformLocation(program, "uAlpha")
    GLES30.glUseProgram(program)
    GLES30.glEnable(GLES30.GL_BLEND)
    // Android bitmaps carry premultiplied colour.
    GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE_MINUS_SRC_ALPHA)
    GLES30.glUniform2f(uView, designWidth, designWidth * height / width)
    GLES30.glEnableVertexAttribArray(0)
    GLES30.glVertexAttribPointer(0, 2, GLES30.GL_FLOAT, false, 0, corner)
  }

  private fun compile(type: Int, source: String): Int {
    val shader = GLES30.glCreateShader(type)
    GLES30.glShaderSource(shader, source)
    GLES30.glCompileShader(shader)
    val ok = IntArray(1)
    GLES30.glGetShaderiv(shader, GLES30.GL_COMPILE_STATUS, ok, 0)
    check(ok[0] == GLES30.GL_TRUE) { GLES30.glGetShaderInfoLog(shader) }
    return shader
  }

  fun upload(bitmap: Bitmap): Int {
    val id = IntArray(1)
    GLES30.glGenTextures(1, id, 0)
    GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, id[0])
    GLUtils.texImage2D(GLES30.GL_TEXTURE_2D, 0, bitmap, 0)
    bitmap.recycle()
    // Smaller copies keep clothes smooth when a look is shown in miniature.
    GLES30.glGenerateMipmap(GLES30.GL_TEXTURE_2D)
    GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_MIN_FILTER, GLES30.GL_LINEAR_MIPMAP_LINEAR)
    GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_MAG_FILTER, GLES30.GL_LINEAR)
    GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_S, GLES30.GL_CLAMP_TO_EDGE)
    GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_T, GLES30.GL_CLAMP_TO_EDGE)
    val error = GLES30.glGetError()
    check(error == GLES30.GL_NO_ERROR) { "Could not load a picture (GL $error)" }
    textures.add(id[0])
    return id[0]
  }

  fun begin(color: Int) {
    GLES30.glViewport(0, 0, width, height)
    GLES30.glClearColor(Color.red(color) / 255f, Color.green(color) / 255f, Color.blue(color) / 255f, 1f)
    GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT)
  }

  fun draw(texture: Int, left: Float, top: Float, w: Float, h: Float, x: Float, y: Float, scale: Float, degrees: Float, alpha: Float) {
    val angle = Math.toRadians(degrees.toDouble())
    GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, texture)
    GLES30.glUniform4f(uRect, left, top, w, h)
    GLES30.glUniform3f(uPlace, x, y, scale)
    GLES30.glUniform2f(uTurn, cos(angle).toFloat(), sin(angle).toFloat())
    GLES30.glUniform1f(uAlpha, alpha)
    GLES30.glDrawArrays(GLES30.GL_TRIANGLE_STRIP, 0, 4)
  }

  fun end(nanoseconds: Long) {
    EGLExt.eglPresentationTimeANDROID(display, target, nanoseconds)
    check(EGL14.eglSwapBuffers(display, target)) { "The video was interrupted" }
  }

  fun release() {
    GLES30.glDeleteTextures(textures.size, textures.toIntArray(), 0)
    EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
    EGL14.eglDestroySurface(display, target)
    EGL14.eglDestroyContext(display, context)
    EGL14.eglReleaseThread()
  }

  private companion object {
    const val EGL_RECORDABLE_ANDROID = 0x3142

    const val VERTEX = """#version 300 es
      layout(location = 0) in vec2 corner;
      uniform vec4 uRect;
      uniform vec3 uPlace;
      uniform vec2 uTurn;
      uniform vec2 uView;
      out vec2 uv;
      void main() {
        uv = corner;
        vec2 p = (uRect.xy + corner * uRect.zw) * uPlace.z;
        p = vec2(p.x * uTurn.x - p.y * uTurn.y, p.x * uTurn.y + p.y * uTurn.x) + uPlace.xy;
        vec2 clip = p / uView * 2.0 - 1.0;
        gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
      }"""

    const val FRAGMENT = """#version 300 es
      precision highp float;
      in vec2 uv;
      uniform sampler2D picture;
      uniform float uAlpha;
      out vec4 color;
      void main() { color = texture(picture, uv) * uAlpha; }"""
  }
}
