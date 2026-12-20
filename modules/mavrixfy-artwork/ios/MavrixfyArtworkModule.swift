import ExpoModulesCore

public final class MavrixfyArtworkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MavrixfyArtwork")
    AsyncFunction("renderArtwork") { (uri: String, width: Double, height: Double, scale: Double, blur: Double) async throws -> String in
      try await ArtworkRenderer.render(uri: uri, width: width, height: height, scale: scale, blur: blur)
    }
  }
}
