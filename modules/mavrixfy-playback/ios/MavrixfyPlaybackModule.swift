import ExpoModulesCore
import Foundation

public final class MavrixfyPlaybackModule: Module {
  private let bindingID = UUID()

  public func definition() -> ModuleDefinition {
    Name("MavrixfyPlayback")
    Events("playbackEvent")
    AsyncFunction("setup") { [weak self, bindingID] () -> [String: Any] in
      let engine = NativePlayback.shared
      engine.attachEmitter(bindingID) { [weak self] name, data in self?.sendEvent("playbackEvent", ["name": name, "data": data]) }
      return engine.snapshot()
    }.runOnQueue(.main)
    AsyncFunction("command") { (name: String, args: [String: Any]) -> [String: Any] in
      return try NativePlayback.shared.command(name, args)
    }.runOnQueue(.main)
    AsyncFunction("snapshot") { NativePlayback.shared.snapshot() }.runOnQueue(.main)
    OnDestroy { [bindingID] in
      DispatchQueue.main.async { NativePlayback.shared.detachEmitter(bindingID) }
    }
  }
}
