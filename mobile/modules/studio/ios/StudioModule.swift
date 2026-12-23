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
  /// Width of the space the tracks are written in. The output is scaled from it.
  @Field var designWidth: Double = 1080
  @Field var background: [String] = []
  @Field var sprites: [SpriteRecord] = []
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
  private let queue = DispatchQueue(label: "app.wardrobe.studio", qos: .userInitiated)
  private var encoder: ReelEncoder?
  private let lock = NSLock()

  public func definition() -> ModuleDefinition {
    Name("WardrobeStudio")
    Events("onProgress")

    AsyncFunction("cutout") { (input: URL, output: URL) -> [String: Any] in
      try Cutout.run(input: input, output: output)
    }.runOnQueue(queue)

    AsyncFunction("edit") { (input: URL, output: URL, mode: String, points: [Double], width: Double) -> [String: Any] in
      try Cutout.edit(input: input, output: output, keep: mode == "keep", points: points, width: width)
    }.runOnQueue(queue)

    AsyncFunction("renderVideo") { (scene: SceneRecord, output: URL) in
      let encoder = ReelEncoder(scene: scene, output: output)
      self.lock.withLock { self.encoder = encoder }
      defer { self.lock.withLock { self.encoder = nil } }
      try encoder.run { [weak self] progress in
        self?.sendEvent("onProgress", ["progress": progress])
      }
    }.runOnQueue(queue)

    Function("cancelVideo") {
      self.lock.withLock { self.encoder?.cancel() }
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
