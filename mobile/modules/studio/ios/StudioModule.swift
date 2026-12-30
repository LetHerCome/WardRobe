import ExpoModulesCore
import Photos
import UIKit

struct SpriteRecord: Record {
  @Field var kind: String = "image"
  @Field var uri: URL?
  @Field var text: String = ""
  @Field var fontUri: URL?
  @Field var size: Double = 0
  @Field var color: String = "#000000"
  @Field var w: Double = 0
  @Field var h: Double = 0
  @Field var radius: Double = 0
  @Field var anchor: String = "center"
  @Field var track: [Double] = []
}

struct SceneRecord: Record {
  @Field var width: Int = 1080
  @Field var height: Int = 1920
  @Field var fps: Int = 30
  @Field var frames: Int = 0
  /// When the person asked for the video, in milliseconds since 1970.
  @Field var startedAt: Double = 0
  /// Width of the space the tracks are written in. The output is scaled from it.
  @Field var designWidth: Double = 1080
  @Field var background: [String] = []
  @Field var sprites: [SpriteRecord] = []
}

struct BendRecord: Record {
  @Field var width: Int = 0
  @Field var height: Int = 0
  @Field var points: [Double] = []
  @Field var triangles: [Int] = []
}

final class StudioError: Exception, @unchecked Sendable {
  private let text: String

  init(_ text: String) {
    self.text = text
    super.init()
  }

  override var reason: String { text }
}

public class StudioModule: Module {
  // Cutouts and videos are heavy: one at a time, away from the main thread.
  private let queue = DispatchQueue(label: "app.wardrobe.studio", qos: .userInitiated, autoreleaseFrequency: .workItem)
  /// Stopping is a moment in time, so it also reaches a video that is still waiting its turn.
  private var stoppedAt = 0.0
  private let lock = NSLock()

  public func definition() -> ModuleDefinition {
    Name("WardrobeStudio")
    Events("onProgress")

    AsyncFunction("cutout") { (input: URL, output: URL, what: String) -> [String: Any] in
      try Cutout.run(input: input, output: output, person: what == "person")
    }.runOnQueue(queue)

    AsyncFunction("edit") { (input: URL, output: URL, mode: String, points: [Double], width: Double) -> [String: Any] in
      try Cutout.edit(input: input, output: output, keep: mode == "keep", points: points, width: width)
    }.runOnQueue(queue)

    AsyncFunction("outline") { (input: URL, w: Int, h: Int) -> [String: Any] in
      try Cutout.outline(input: input, w: w, h: h)
    }.runOnQueue(queue)

    AsyncFunction("joints") { (input: URL) -> [Double] in
      try Cutout.joints(input: input)
    }.runOnQueue(queue)

    AsyncFunction("bend") { (input: URL, output: URL, bend: BendRecord) in
      try Cutout.bend(input: input, output: output, bend: bend)
    }.runOnQueue(queue)

    AsyncFunction("renderVideo") { (scene: SceneRecord, output: URL) in
      let encoder = ReelEncoder(scene: scene, output: output) { [weak self] in
        guard let self else { return true }
        return self.lock.withLock { self.stoppedAt >= scene.startedAt }
      }
      try encoder.run { [weak self] progress in
        self?.sendEvent("onProgress", ["progress": progress])
      }
    }.runOnQueue(queue)

    Function("cancelVideo") {
      self.lock.withLock { self.stoppedAt = Date().timeIntervalSince1970 * 1000 }
    }

    // Asks only for permission to add, never to read the photo library.
    AsyncFunction("saveToGallery") { (uri: URL, promise: Promise) in
      PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
        guard status == .authorized || status == .limited else {
          promise.resolve("denied")
          return
        }
        PHPhotoLibrary.shared().performChanges {
          PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: uri)
        } completionHandler: { done, error in
          if done {
            promise.resolve("saved")
          } else {
            promise.reject(StudioError(error?.localizedDescription ?? "Could not save the video"))
          }
        }
      }
    }
  }
}
