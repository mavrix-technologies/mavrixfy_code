package com.mavrixfy.playback

import android.content.Context
import android.content.Intent
import android.media.MediaRouter2
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues

internal fun canUseHighAutoQuality(context: Context?): Boolean {
  val manager = context?.getSystemService(ConnectivityManager::class.java) ?: return false
  val capabilities = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
  val bandwidth = capabilities.linkDownstreamBandwidthKbps
  return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) &&
    capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) &&
    !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) &&
    (capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) &&
    (bandwidth <= 0 || bandwidth >= 3_000)
}

class MavrixfyPlaybackModule : Module() {
  private val engine get() = PlaybackEngine.get(requireNotNull(appContext.reactContext))
  private val binding by lazy(LazyThreadSafetyMode.NONE) {
    PlaybackBridgeBinding { name, data -> sendEvent("playbackEvent", mapOf("name" to name, "data" to data)) }
  }
  override fun definition() = ModuleDefinition {
    Name("MavrixfyPlayback")
    Events("playbackEvent")
    Function("canUseHighAutoQuality") { canUseHighAutoQuality(appContext.reactContext) }
    AsyncFunction("setup") {
      binding.attach(engine)
      val context = requireNotNull(appContext.reactContext)
      runCatching { context.startService(Intent(context, PlaybackService::class.java)) }
      engine.snapshot()
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("command") { name: String, args: Map<String, Any?> ->
      // Media3 may stop its service after a long paused session. A new Play
      // reconnects the OS session without replacing the process-wide player.
      if (name == "play") {
        val context = requireNotNull(appContext.reactContext)
        runCatching { context.startService(Intent(context, PlaybackService::class.java)) }
      }
      engine.command(name, args)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("snapshot") { engine.snapshot() }.runOnQueue(Queues.MAIN)
    AsyncFunction("clearStreamingCache") { promise: Promise ->
      engine.clearStreamingCache { error ->
        if (error == null) promise.resolve(null)
        else promise.reject("E_AUDIO_CACHE", "Could not clear the streaming cache.", error)
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("showAudioOutputPicker") {
      if (Build.VERSION.SDK_INT >= 34) {
        val activity = appContext.currentActivity ?: return@AsyncFunction false
        MediaRouter2.getInstance(activity).showSystemOutputSwitcher()
      } else false
    }.runOnQueue(Queues.MAIN)
    OnDestroy {
      val detach = binding.detachAction()
      Handler(Looper.getMainLooper()).post { detach() }
    }
  }
}
