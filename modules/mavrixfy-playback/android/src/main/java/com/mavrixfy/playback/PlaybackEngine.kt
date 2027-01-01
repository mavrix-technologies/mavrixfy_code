package com.mavrixfy.playback

import android.content.Context
import android.content.Intent
import android.media.AudioTrack
import android.media.audiofx.DynamicsProcessing
import android.media.audiofx.Equalizer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.common.util.Util
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.FileDataSource
import androidx.media3.datasource.HttpDataSource
import androidx.media3.datasource.cache.CacheDataSink
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheWriter
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.LoadControl
import androidx.media3.exoplayer.analytics.PlayerId
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.audio.DefaultAudioTrackBufferSizeProvider
import androidx.media3.exoplayer.audio.DefaultAudioTrackProvider
import androidx.media3.exoplayer.drm.DrmSessionManagerProvider
import androidx.media3.exoplayer.mediacodec.MediaCodecAdapter
import androidx.media3.exoplayer.mediacodec.SynchronousMediaCodecAdapter
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.WrappingMediaSource
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.DefaultAllocator
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import org.json.JSONObject

/** One process-wide queue, decoder and audio-focus owner. All calls use main. */
@OptIn(UnstableApi::class)
class PlaybackEngine private constructor(private val context: Context) {
  companion object {
    var instance: PlaybackEngine? = null; private set
    fun get(context: Context): PlaybackEngine = instance ?: PlaybackEngine(context.applicationContext).also { instance = it }
    private val EQ_FREQUENCIES_HZ = floatArrayOf(
      25f, 40f, 63f, 100f, 160f, 250f, 400f, 630f,
      1000f, 1600f, 2500f, 4000f, 6300f, 10000f, 16000f
    )
    private const val TARGET_PCM_BUFFER_DURATION_US = 1_000_000
    private const val MAX_AUDIO_CACHE_BYTES = 150L * 1024L * 1024L
    private const val PRELOAD_NEXT_BYTES = 1_536L * 1024L
    private const val PRELOAD_FOLLOWING_BYTES = 768L * 1024L
    @Volatile private var sharedAudioCache: SimpleCache? = null

    @Synchronized
    private fun getAudioCache(context: Context): SimpleCache {
      return sharedAudioCache ?: run {
        val dir = File(context.applicationContext.cacheDir, "mavrixfy_media3_audio_cache")
        SimpleCache(dir, LeastRecentlyUsedCacheEvictor(MAX_AUDIO_CACHE_BYTES), StandaloneDatabaseProvider(context.applicationContext))
          .also { sharedAudioCache = it }
      }
    }
  }
  private val audioCache: SimpleCache by lazy(LazyThreadSafetyMode.SYNCHRONIZED) { getAudioCache(context) }
  private val preloadExecutor = Executors.newSingleThreadExecutor()
  private val defaultLoadErrorPolicy: LoadErrorHandlingPolicy = DefaultLoadErrorHandlingPolicy(6)
  private val sharedEmptyHeadersFactory: MediaSource.Factory by lazy(LazyThreadSafetyMode.NONE) {
    DefaultMediaSourceFactory(buildCacheDataSourceFactory(emptyMap()))
      .setLoadErrorHandlingPolicy(defaultLoadErrorPolicy)
  }
  private val preloadGeneration = AtomicLong(0L)
  @Volatile private var preloadCancelFlag: AtomicBoolean? = null
  @Volatile private var activeCacheWriter: CacheWriter? = null

  private fun requestHeaders(item: MediaItem): Map<String, String> {
    val track = item.localConfiguration?.tag as? Map<*, *>
    return (track?.get("headers") as? Map<*, *>)?.entries?.associate { it.key.toString() to it.value.toString() } ?: emptyMap()
  }
  private fun cacheKeyFor(url: String, headers: Map<String, String>): String {
    // The Media3 index is persistent. Keep signed URLs and header values out
    // of its keys, including inputs that contain '&', '|' or '=' characters.
    val identity = buildString {
      append(url.length).append(':').append(url)
      for ((name, value) in headers.entries.sortedBy { it.key }) {
        append(name.length).append(':').append(name)
        append(value.length).append(':').append(value)
      }
    }
    val digest = MessageDigest.getInstance("SHA-256").digest(identity.toByteArray())
    return "mavrixfy-v2:" + Base64.encodeToString(digest, Base64.NO_WRAP or Base64.URL_SAFE or Base64.NO_PADDING)
  }
  private fun buildCacheDataSourceFactory(headers: Map<String, String>): CacheDataSource.Factory {
    val http = DefaultHttpDataSource.Factory()
      .setDefaultRequestProperties(headers)
      .setAllowCrossProtocolRedirects(false)
      .setConnectTimeoutMs(8000)
      .setReadTimeoutMs(12000)
    return CacheDataSource.Factory()
      .setCache(audioCache)
      .setUpstreamDataSourceFactory(http)
      .setCacheReadDataSourceFactory(FileDataSource.Factory())
      .setCacheWriteDataSinkFactory(CacheDataSink.Factory().setCache(audioCache))
      .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
  }
  private fun isRemotePreloadable(url: String?): Boolean {
    if (url.isNullOrBlank()) return false
    val lower = url.lowercase()
    if (!lower.startsWith("http://") && !lower.startsWith("https://")) return false
    if (lower.contains(".m3u8") || lower.contains(".mpd")) return false
    return true
  }
  fun cancelUpcomingPreload() {
    preloadGeneration.incrementAndGet()
    preloadCancelFlag?.set(true)
    preloadCancelFlag = null
    runCatching { activeCacheWriter?.cancel() }
  }
  fun clearStreamingCache(onComplete: (Throwable?) -> Unit) {
    cancelUpcomingPreload()
    val current = player.currentMediaItem
    val currentUri = current?.localConfiguration?.uri?.toString()
    val currentKey = current?.let { item -> currentUri?.let { cacheKeyFor(it, requestHeaders(item)) } }
    preloadExecutor.execute {
      val failure = runCatching {
        val cache = audioCache
        cache.keys.filter { it != currentKey && it != currentUri }.forEach(cache::removeResource)
      }.exceptionOrNull()
      onComplete(failure)
    }
  }
  private fun scheduleUpcomingPreload() {
    val current = player.currentMediaItemIndex
    if (tracks.isEmpty() || current !in tracks.indices) {
      cancelUpcomingPreload()
      return
    }
    val targets = mutableListOf<Pair<Map<String, Any?>, Long>>()
    val nextIdx = if (current + 1 < tracks.size) current + 1 else if (player.repeatMode == Player.REPEAT_MODE_ALL) 0 else -1
    if (nextIdx in tracks.indices && nextIdx != current) {
      targets.add(tracks[nextIdx] to PRELOAD_NEXT_BYTES)
      val afterIdx = if (nextIdx + 1 < tracks.size) nextIdx + 1 else if (player.repeatMode == Player.REPEAT_MODE_ALL) 0 else -1
      if (afterIdx in tracks.indices && afterIdx != current && afterIdx != nextIdx) {
        targets.add(tracks[afterIdx] to PRELOAD_FOLLOWING_BYTES)
      }
    }
    if (targets.isEmpty()) {
      cancelUpcomingPreload()
      return
    }
    cancelUpcomingPreload()
    val gen = preloadGeneration.get()
    val cancelFlag = AtomicBoolean(false)
    preloadCancelFlag = cancelFlag
    preloadExecutor.execute {
      for ((track, targetBytes) in targets) {
        if (cancelFlag.get() || preloadGeneration.get() != gen) break
        val url = track["url"] as? String ?: continue
        if (!isRemotePreloadable(url)) continue
        @Suppress("UNCHECKED_CAST")
        val headers = (track["headers"] as? Map<*, *>)?.entries?.associate { it.key.toString() to it.value.toString() } ?: emptyMap()
        val key = cacheKeyFor(url, headers)
        val cachedAlready = runCatching { audioCache.getCachedBytes(key, 0L, targetBytes) }.getOrDefault(0L)
        if (cachedAlready >= min(targetBytes, 512L * 1024L)) continue
        runCatching {
          val ds = buildCacheDataSourceFactory(headers).createDataSource()
          val spec = DataSpec.Builder()
            .setUri(Uri.parse(url))
            .setKey(key)
            .setPosition(0L)
            .setLength(targetBytes)
            .build()
          val writer = CacheWriter(ds, spec, null, null)
          activeCacheWriter = writer
          try {
            // A replacement may arrive between building the request and publishing the writer.
            if (!cancelFlag.get() && preloadGeneration.get() == gen) writer.cache()
          } finally {
            if (activeCacheWriter === writer) activeCacheWriter = null
          }
        }
      }
    }
  }
  private fun mediaFactory(): MediaSource.Factory = object : MediaSource.Factory {
    private var drm: DrmSessionManagerProvider? = null
    private var errorPolicy: LoadErrorHandlingPolicy? = null
    override fun getSupportedTypes() = DefaultMediaSourceFactory(context).supportedTypes
    override fun setDrmSessionManagerProvider(provider: DrmSessionManagerProvider) = apply { drm = provider }
    override fun setLoadErrorHandlingPolicy(policy: LoadErrorHandlingPolicy) = apply { errorPolicy = policy }
    override fun createMediaSource(item: MediaItem): MediaSource {
      val uri = item.localConfiguration?.uri
      if (uri?.let { it.scheme == "mavrixfy" && it.host == "unresolved" } == true) return UnresolvedMediaSource(item)
      val headers = requestHeaders(item)
      val isRemote = uri?.scheme?.lowercase() in listOf("http", "https")
      if (isRemote && headers.isEmpty() && drm == null && errorPolicy == null) {
        return object : WrappingMediaSource(sharedEmptyHeadersFactory.createMediaSource(item)) {
          override fun canUpdateMediaItem(mediaItem: MediaItem): Boolean =
            requestHeaders(mediaItem).isEmpty() && super.canUpdateMediaItem(mediaItem)
        }
      }
      val dataSourceFactory = if (isRemote) {
        buildCacheDataSourceFactory(headers)
      } else {
        DefaultDataSource.Factory(context)
      }
      val factory = DefaultMediaSourceFactory(dataSourceFactory)
      drm?.let { factory.setDrmSessionManagerProvider(it) }
      factory.setLoadErrorHandlingPolicy(errorPolicy ?: defaultLoadErrorPolicy)
      // HTTP headers belong to the DataSource factory, not MediaItem metadata.
      // Reject metadata-only replacement when they change so ExoPlayer creates
      // a fresh source instead of retaining the old HTTP request properties.
      return object : WrappingMediaSource(factory.createMediaSource(item)) {
        override fun canUpdateMediaItem(mediaItem: MediaItem): Boolean =
          headers == requestHeaders(mediaItem) && super.canUpdateMediaItem(mediaItem)
      }
    }
  }
  private fun buildRenderersFactory(): DefaultRenderersFactory = object : DefaultRenderersFactory(context) {
    private val synchronousAudioCodecFactory = SynchronousMediaCodecAdapter.Factory()

    override fun getCodecAdapterFactory(): MediaCodecAdapter.Factory {
      val fallback = super.getCodecAdapterFactory()
      return MediaCodecAdapter.Factory { configuration ->
        if (MimeTypes.isAudio(configuration.format.sampleMimeType)) {
          synchronousAudioCodecFactory.createAdapter(configuration)
        } else {
          fallback.createAdapter(configuration)
        }
      }
    }

    override fun buildAudioSink(
      context: Context,
      enableFloatOutput: Boolean,
      enableAudioTrackPlaybackParams: Boolean
    ): AudioSink {
      val builder = DefaultAudioSink.Builder(context)
        .setEnableFloatOutput(true)
        .setEnableAudioOutputPlaybackParameters(enableAudioTrackPlaybackParams)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        builder.setAudioTrackBufferSizeProvider(
          DefaultAudioTrackBufferSizeProvider.Builder()
            .setMinPcmBufferDurationUs(TARGET_PCM_BUFFER_DURATION_US)
            .setMaxPcmBufferDurationUs(TARGET_PCM_BUFFER_DURATION_US)
            .build()
        )
      }
      val trackProvider = DefaultAudioTrackProvider()
      builder.setAudioTrackProvider { config, audioAttributes, audioSessionId, ctx ->
        val track = trackProvider.getAudioTrack(config, audioAttributes, audioSessionId, ctx)
        if (
          Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
          !config.offload &&
          !config.tunneling &&
          Util.isEncodingLinearPcm(config.encoding) &&
          track.state == AudioTrack.STATE_INITIALIZED
        ) {
          runCatching {
            val targetStartFrames = max(1, min(track.startThresholdInFrames, config.sampleRate / 10))
            track.setStartThresholdInFrames(targetStartFrames)
          }
        }
        track
      }
      return builder.build()
    }
  }
  private val loadControl = object : DefaultLoadControl(
    DefaultAllocator(true, C.DEFAULT_BUFFER_SEGMENT_SIZE),
    // Streaming and local values match the existing generic builder settings.
    15_000, 15_000, 50_000, 50_000, 350, 350, 900, 900,
    DEFAULT_TARGET_BUFFER_BYTES, DEFAULT_PRIORITIZE_TIME_OVER_SIZE_THRESHOLDS,
    DEFAULT_PRIORITIZE_TIME_OVER_SIZE_THRESHOLDS, 15_000, true,
    mapOf(PlayerId.PRELOAD.name to DEFAULT_TARGET_BUFFER_BYTES_FOR_PRELOAD)
  ) {
    private val period = Timeline.Period()
    override fun shouldStartPlayback(parameters: LoadControl.Parameters): Boolean {
      if (super.shouldStartPlayback(parameters)) return true
      // A fully buffered tail can be shorter than the startup threshold.
      // Waiting for more audio would deadlock with an unresolved successor.
      val index = parameters.timeline.getIndexOfPeriod(parameters.mediaPeriodId.periodUid)
      if (index == C.INDEX_UNSET || parameters.bufferedDurationUs <= 0) return false
      val endUs = parameters.timeline.getPeriod(index, period).durationUs
      return endUs != C.TIME_UNSET && parameters.playbackPositionUs + parameters.bufferedDurationUs >= endUs
    }
  }
  val player = ExoPlayer.Builder(context, buildRenderersFactory())
    .setLoadControl(loadControl)
    .setMediaSourceFactory(mediaFactory())
    .build().apply {
      setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
      setHandleAudioBecomingNoisy(true)
      setWakeMode(C.WAKE_MODE_NETWORK)
    }
  var emit: ((String, Map<String, Any?>) -> Unit)? = null
  private var serviceAttached = false
  private var serviceStartFailed = false
  fun requestPlaybackService() {
    // A background start can be refused. Keep foreground audio available and
    // distinguish the refused request from a service that is still starting.
    serviceStartFailed = try {
      context.startService(Intent(context, PlaybackService::class.java)) == null
    } catch (_: IllegalStateException) {
      true
    } catch (_: SecurityException) {
      true
    }
  }
  fun attachService() { serviceAttached = true; serviceStartFailed = false }
  fun detachService() { serviceAttached = false; releaseIfUnowned() }
  fun detachBridge() { emit = null; carClientReady = false; releaseIfUnowned() }
  private fun releaseIfUnowned() {
    if (serviceAttached || emit != null) return
    cancelUpcomingPreload()
    preloadExecutor.shutdownNow()
    handler.removeCallbacksAndMessages(null)
    releaseAudioEffects()
    player.release()
    if (instance === this) instance = null
  }
  internal val carLibrary = CarMediaRepository(context)
  var catalogChanged: (() -> Unit)? = null
  var controls = emptyMap<String, Any?>()
  var controlsChanged: (() -> Unit)? = null
  var carClientReady = false
  var carResolutionComplete: ((Map<String, Any?>) -> Unit)? = null
  var cancelCarResolution: (() -> Unit)? = null
  var remoteSelection = false
  var internalChange = false
  private var sourceRequestSerial = 0L
  private var pendingSourceRequest: Map<String, Any?>? = null
  private var sourceRequestDeadline: Runnable? = null
  private var sourceResolutionFailure: String? = null
  private var activeTrackedId: String? = null
  private var activeTrackedIndex = -1
  private var activeLastPosMs = 0L
  private var activeLastDurMs = 0L
  private var recoveryTrackId: String? = null
  private var recoveryAttempts = 0
  private var lastRecovery: Map<String, Any?>? = null
  private var lastPlayWhenReadyReason: Int? = null
  private var refreshingCurrentSource = false
  private fun isLocalTrack(track: Map<String, Any?>?): Boolean {
    val url = track?.get("url") as? String ?: return false
    return url.startsWith("file:", ignoreCase = true) ||
      url.startsWith("content:", ignoreCase = true) ||
      url.startsWith("/")
  }
  private fun recoveryDurationMs(track: Map<String, Any?>?, decoderMs: Long): Long {
    // A partial response may have a valid, shorter decoder timeline. Only
    // compare with the selected rendition, never the catalog song length.
    val resolved = (track?.get("playbackDurationSeconds") as? Number)?.toDouble()
    return if (resolved != null && resolved.isFinite() && resolved > 0 && !isLocalTrack(track)) {
      max(decoderMs, (resolved * 1000).toLong())
    } else decoderMs
  }
  private fun endedEarly(track: Map<String, Any?>?, positionMs: Long, durationMs: Long): Boolean =
    !internalChange && !remoteSelection && track != null && !isLocalTrack(track) &&
      durationMs > 15_000L && positionMs > 2_000L && durationMs - positionMs > 4_000L

  private fun updateTrackedProgress() {
    val index = player.currentMediaItemIndex
    val trackId = tracks.getOrNull(index)?.get("id")?.toString() ?: return
    if (activeTrackedId != trackId || activeTrackedIndex != index) {
      activeTrackedId = trackId
      activeTrackedIndex = index
      activeLastPosMs = 0L
      activeLastDurMs = 0L
    }
    val pos = player.currentPosition.coerceAtLeast(0L)
    if (pos > 0L) activeLastPosMs = max(activeLastPosMs, pos)
    val dur = player.duration
    if (dur != C.TIME_UNSET && dur > 0L) activeLastDurMs = dur
  }
  private fun canRecoverTrack(trackId: String?): Boolean {
    if (trackId.isNullOrBlank()) return false
    if (recoveryTrackId != trackId) {
      recoveryTrackId = trackId
      recoveryAttempts = 0
    }
    return recoveryAttempts < 2
  }
  private fun isRecoverableStreamError(error: PlaybackException): Boolean = when (error.errorCode) {
    PlaybackException.ERROR_CODE_IO_UNSPECIFIED,
    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT,
    PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS,
    PlaybackException.ERROR_CODE_IO_READ_POSITION_OUT_OF_RANGE,
    PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND,
    PlaybackException.ERROR_CODE_TIMEOUT -> true
    else -> false
  }
  private fun requestSourceRefresh(index: Int, trackId: String, positionMs: Long, error: PlaybackException? = null): Boolean {
    if (index !in tracks.indices || tracks[index]["id"]?.toString() != trackId) return false
    if (!canRecoverTrack(trackId)) return false
    recoveryAttempts++
    // Only numeric transport information and Media3 constants cross the bridge.
    // Exception messages and HTTP headers may include private credentials.
    val response = generateSequence<Throwable>(error) { it.cause }.take(8)
      .filterIsInstance<HttpDataSource.InvalidResponseCodeException>().firstOrNull()
    lastRecovery = mapOf(
      "reason" to (error?.errorCodeName ?: "EARLY_END"),
      "attempt" to recoveryAttempts,
      "position" to positionMs / 1000.0,
      "httpStatus" to response?.responseCode
    )
    val oldUrl = tracks[index]["url"] as? String
    if (!oldUrl.isNullOrBlank()) {
      val oldHeaders = (tracks[index]["headers"] as? Map<*, *>)?.entries?.associate { it.key.toString() to it.value.toString() } ?: emptyMap()
      runCatching { audioCache.removeResource(cacheKeyFor(oldUrl, oldHeaders)) }
    }
    val updated = tracks[index].toMutableMap()
    updated["url"] = ""
    tracks[index] = updated
    cancelSourceRequest()
    sourceResolutionFailure = null
    internalChange = true
    refreshingCurrentSource = true
    try {
      val order = player.shuffleOrder
      player.setMediaSources(tracks.map(::source), index, positionMs.coerceAtLeast(0L))
      player.setShuffleOrder(order)
      player.playWhenReady = true
      player.prepare()
    } finally {
      refreshingCurrentSource = false
    }
    requestCurrentSource(refresh = true)
    internalChange = false
    return true
  }
  private var tracks = mutableListOf<Map<String, Any?>>()
  private var equalizer: Equalizer? = null
  private var dynamicsProcessing: DynamicsProcessing? = null
  private var gains = listOf<Double>()
  private var eqEnabled = false
  private var normalizeVolume = false
  private var originalSoundEnabled = false
  private val handler = Handler(Looper.getMainLooper())
  fun event(name: String, data: Map<String, Any?> = emptyMap()) { emit?.invoke(name, data) }
  fun cancelSourceRequest() {
    sourceRequestDeadline?.let(handler::removeCallbacks)
    sourceRequestDeadline = null
    pendingSourceRequest = null
  }
  private fun requestCurrentSource(refresh: Boolean = false) {
    val index = player.currentMediaItemIndex
    val track = tracks.getOrNull(index) ?: return
    if (!player.playWhenReady || !((track["url"] as? String).isNullOrBlank())) return
    val id = track["id"]?.toString() ?: return
    if (!refresh && pendingSourceRequest?.get("index") == index && pendingSourceRequest?.get("trackId") == id) return
    val request = buildMap<String, Any?> {
      put("requestId", ++sourceRequestSerial)
      put("index", index)
      put("trackId", id)
      put("position", player.currentPosition.coerceAtLeast(0) / 1000.0)
      if (refresh) put("refresh", true)
    }
    cancelSourceRequest()
    sourceResolutionFailure = null
    pendingSourceRequest = request
    val deadline = Runnable {
      if (pendingSourceRequest?.get("requestId") != request["requestId"] || player.currentMediaItemIndex != index ||
        tracks.getOrNull(index)?.get("id")?.toString() != id || !((tracks[index]["url"] as? String).isNullOrBlank())) return@Runnable
      cancelSourceRequest()
      sourceResolutionFailure = "SOURCE_RESOLUTION_TIMEOUT"
      internalChange = false
      player.pause()
      event("remote-pause")
      event("playback-error", mapOf("trackId" to id, "code" to sourceResolutionFailure,
        "message" to "This song could not be prepared. Tap Play to retry."))
    }
    sourceRequestDeadline = deadline
    handler.postDelayed(deadline, 45000)
    event("playback-source-required", request)
  }
  init {
    preloadExecutor.execute { runCatching { audioCache } }
    player.addListener(object : Player.Listener {
      override fun onEvents(player: Player, events: Player.Events) {
        if (!events.containsAny(Player.EVENT_TIMELINE_CHANGED, Player.EVENT_MEDIA_ITEM_TRANSITION,
            Player.EVENT_REPEAT_MODE_CHANGED, Player.EVENT_SHUFFLE_MODE_ENABLED_CHANGED)) return
        // An unresolved successor intentionally never publishes a timeline.
        // Finish rendering this item before selecting that pending source.
        val next = player.nextMediaItemIndex
        val pending = player.repeatMode != Player.REPEAT_MODE_ONE && next != C.INDEX_UNSET &&
          next != player.currentMediaItemIndex && player.getMediaItemAt(next).localConfiguration?.uri?.scheme == "mavrixfy"
        this@PlaybackEngine.player.setPauseAtEndOfMediaItems(pending)
      }

      override fun onPositionDiscontinuity(oldPosition: Player.PositionInfo, newPosition: Player.PositionInfo, reason: Int) {
        if (reason == Player.DISCONTINUITY_REASON_AUTO_TRANSITION &&
          oldPosition.mediaItemIndex == activeTrackedIndex && oldPosition.mediaItem?.mediaId == activeTrackedId &&
          oldPosition.positionMs > 0) {
          // Use the boundary clock, even when background progress ticks were delayed.
          activeLastPosMs = oldPosition.positionMs
        }
        if (reason != Player.DISCONTINUITY_REASON_SEEK && reason != Player.DISCONTINUITY_REASON_SEEK_ADJUSTMENT) return
        // A seek starts a new clock. An I/O error must not jump forward to the pre-seek maximum.
        if (newPosition.mediaItemIndex == activeTrackedIndex && newPosition.mediaItem?.mediaId == activeTrackedId) {
          activeLastPosMs = newPosition.positionMs.coerceAtLeast(0L)
        }
      }

      override fun onPlaybackStateChanged(state: Int) {
        updateTrackedProgress()
        event("playback-state", mapOf("state" to status()))
        if (state == Player.STATE_ENDED) {
          val index = player.currentMediaItemIndex
          val activeTrack = tracks.getOrNull(index)
          val activeId = activeTrack?.get("id")?.toString()
          val durMs = recoveryDurationMs(activeTrack, activeLastDurMs)
          val posMs = max(player.currentPosition.coerceAtLeast(0L), activeLastPosMs)
          val premature = player.playWhenReady && endedEarly(activeTrack, posMs, durMs)
          if (premature && activeId != null) {
            if (requestSourceRefresh(index, activeId, posMs)) return
            event("playback-queue-ended", mapOf(
              "premature" to true,
              "position" to posMs / 1000.0,
              "duration" to durMs / 1000.0,
              "trackId" to activeId,
              "index" to index,
            ))
            return
          }
          if (activeId != null) event("playback-queue-ended", mapOf(
            "trackId" to activeId, "index" to index, "position" to posMs / 1000.0
          ))
        }
      }
      override fun onIsPlayingChanged(isPlaying: Boolean) {
        updateTrackedProgress()
        if (!isPlaying) carLibrary.rememberPosition(player.currentMediaItem?.mediaId, player.currentPosition)
        else scheduleUpcomingPreload()
        event("playback-state", mapOf("state" to status()))
      }
      override fun onPlayWhenReadyChanged(ready: Boolean, reason: Int) {
        lastPlayWhenReadyReason = reason
        if (!ready && reason == Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM &&
          player.hasNextMediaItem() && !internalChange) {
          val index = player.currentMediaItemIndex
          val track = tracks.getOrNull(index)
          val id = track?.get("id")?.toString()
          val position = player.currentPosition.coerceAtLeast(0L)
          val duration = recoveryDurationMs(track, activeLastDurMs)
          if (id != null && endedEarly(track, position, duration)) {
            if (!requestSourceRefresh(index, id, position)) {
              event("playback-queue-ended", mapOf("premature" to true, "trackId" to id, "index" to index,
                "position" to position / 1000.0, "duration" to duration / 1000.0))
            }
            return
          }
          player.seekToNextMediaItem()
          player.play()
          return
        }
        if (!ready && !internalChange) cancelSourceRequest()
        if (!ready && (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS || reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY)) event("remote-pause")
        event("playback-play-when-ready", mapOf("playWhenReady" to ready, "reason" to if (internalChange) "source-change" else "pause"))
        if (ready) requestCurrentSource()
      }
      override fun onPlaybackSuppressionReasonChanged(reason: Int) {
        if (reason != Player.PLAYBACK_SUPPRESSION_REASON_NONE) event("playback-interruption", mapOf("resumed" to false))
        else if (player.playWhenReady) event("playback-interruption", mapOf("resumed" to true))
      }
      override fun onMediaItemTransition(item: MediaItem?, reason: Int) {
        val index = player.currentMediaItemIndex
        val prevIndex = activeTrackedIndex
        val prevId = activeTrackedId
        val prevPosMs = activeLastPosMs
        val prevTrack = tracks.getOrNull(prevIndex)
        val prevDurMs = recoveryDurationMs(prevTrack, activeLastDurMs)
        val automatic = (reason == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO && prevIndex != index) ||
          reason == Player.MEDIA_ITEM_TRANSITION_REASON_REPEAT
        val prematureAutoAdvance = player.playWhenReady && automatic && prevId != null &&
          endedEarly(prevTrack, prevPosMs, prevDurMs)
        if (prematureAutoAdvance && requestSourceRefresh(prevIndex, prevId, prevPosMs)) {
          return
        }
        // Media3 may deliver the replacement transition after onPlayerError
        // has returned. Preserve the refresh token for that same occurrence.
        val pending = pendingSourceRequest
        val continuingRefresh = refreshingCurrentSource ||
          (reason == Player.MEDIA_ITEM_TRANSITION_REASON_PLAYLIST_CHANGED && pending?.get("refresh") == true &&
            pending["index"] == index && pending["trackId"] == item?.mediaId)
        if (!continuingRefresh) cancelSourceRequest()
        sourceResolutionFailure = null
        activeTrackedId = item?.mediaId ?: tracks.getOrNull(index)?.get("id")?.toString()
        activeTrackedIndex = index
        if (!continuingRefresh) {
          activeLastPosMs = 0L
          activeLastDurMs = 0L
        }
        tracks.getOrNull(index)?.takeIf { item != null && it["id"] == item.mediaId }?.let {
          carLibrary.rememberSelection(it)
          catalogChanged?.invoke()
        }
        event("playback-active-track", mapOf("index" to index, "track" to tracks.getOrNull(index), "externalSelection" to remoteSelection))
        remoteSelection = false
        if (!continuingRefresh) {
          requestCurrentSource()
          if (player.playWhenReady) scheduleUpcomingPreload()
        }
      }
      override fun onPlayerError(error: PlaybackException) {
        val index = player.currentMediaItemIndex
        val activeTrack = tracks.getOrNull(index)
        val trackId = activeTrack?.get("id")?.toString()
        val resumeMs = max(player.currentPosition.coerceAtLeast(0L), activeLastPosMs)
        if (!internalChange && player.playWhenReady && activeTrack != null && !isLocalTrack(activeTrack) &&
          isRecoverableStreamError(error) && trackId != null && requestSourceRefresh(index, trackId, resumeMs, error)) {
          return
        }
        internalChange = false
        player.pause()
        event("playback-error", mapOf("trackId" to trackId, "code" to error.errorCodeName, "message" to error.errorCodeName))
      }
      override fun onAudioSessionIdChanged(audioSessionId: Int) {
        releaseAudioEffects()
        if (audioSessionId != C.AUDIO_SESSION_ID_UNSET) {
          initAudioEffects(audioSessionId)
          runCatching { applyAudioEffects() }
        }
      }
    })
    handler.post(object : Runnable {
      override fun run() {
        updateTrackedProgress()
        if (player.mediaItemCount > 0) event("playback-progress", mapOf("position" to player.currentPosition / 1000.0, "duration" to duration(), "buffered" to player.bufferedPosition.coerceAtLeast(0) / 1000.0, "track" to player.currentMediaItemIndex, "trackId" to player.currentMediaItem?.mediaId))
        handler.postDelayed(this, if (player.isPlaying) 500 else 1000)
      }
    })
  }
  private fun status(): String = when {
    sourceResolutionFailure != null -> "error"
    player.playerError != null -> "error"
    player.playbackState == Player.STATE_ENDED -> "ended"
    player.playbackState == Player.STATE_BUFFERING -> "buffering"
    player.isPlaying -> "playing"
    player.mediaItemCount == 0 -> "none"
    else -> "paused"
  }
  private fun duration(): Double = if (player.duration == C.TIME_UNSET) 0.0 else player.duration.coerceAtLeast(0) / 1000.0
  fun snapshot(): Map<String, Any?> = mapOf("queue" to tracks, "index" to if (tracks.isEmpty()) -1 else player.currentMediaItemIndex,
    "state" to status(), "position" to player.currentPosition / 1000.0, "duration" to duration(), "buffered" to player.bufferedPosition.coerceAtLeast(0) / 1000.0, "playWhenReady" to player.playWhenReady,
    "equalizerAvailable" to (dynamicsProcessing != null || equalizer != null), "sourceRequest" to pendingSourceRequest, "supportsSourceRequests" to true,
    "audioDiagnostics" to mapOf(
      "serviceAttached" to serviceAttached,
      "serviceStartFailed" to serviceStartFailed,
      "lastPlayWhenReadyReason" to lastPlayWhenReadyReason,
      "lastRecovery" to lastRecovery.takeIf { recoveryTrackId == player.currentMediaItem?.mediaId },
      "trackId" to player.currentMediaItem?.mediaId,
      "codec" to player.audioFormat?.sampleMimeType,
      "bitrate" to player.audioFormat?.bitrate,
      "sampleRate" to player.audioFormat?.sampleRate,
      "channelCount" to player.audioFormat?.channelCount,
      "volume" to player.volume,
      "originalSoundEnabled" to originalSoundEnabled,
      "equalizerActive" to (!originalSoundEnabled && eqEnabled && gains.any { abs(it) > 0.01 } && (dynamicsProcessing?.enabled == true || equalizer?.enabled == true)),
      "compressionActive" to (!originalSoundEnabled && normalizeVolume && dynamicsProcessing?.enabled == true)
    ))
  private fun source(track: Map<String, Any?>): MediaSource {
    val url = track["url"] as? String ?: ""
    val headers = (track["headers"] as? Map<*, *>)?.entries?.associate { it.key.toString() to it.value.toString() } ?: emptyMap()
    val builder = MediaItem.Builder()
      .setUri(url.ifBlank { "mavrixfy://unresolved/${track["id"]}" })
      .setMediaId(track["id"]?.toString() ?: url)
      .setTag(track)
      .setMediaMetadata(MediaMetadata.Builder().setTitle(track["title"]?.toString()).setArtist(track["artist"]?.toString()).setAlbumTitle(track["album"]?.toString())
        .setArtworkUri((track["artwork"] as? String)?.let { Uri.parse(it) }).build())
    if (isRemotePreloadable(url)) builder.setCustomCacheKey(cacheKeyFor(url, headers))
    return mediaFactory().createMediaSource(builder.build())
  }
  private fun publishQueue() {
    carLibrary.rememberQueue(tracks)
    catalogChanged?.invoke()
  }
  private fun clearPlaybackQueue() {
    cancelSourceRequest()
    cancelUpcomingPreload()
    sourceResolutionFailure = null
    internalChange = false
    remoteSelection = false
    // Media3 stop() moves to IDLE but preserves playWhenReady. Never carry a
    // previous session's intent into a replacement queue or another account.
    player.pause()
    player.stop()
    tracks.clear()
    player.clearMediaItems()
    activeTrackedId = null
    activeTrackedIndex = -1
    activeLastPosMs = 0L
    activeLastDurMs = 0L
    recoveryTrackId = null
    recoveryAttempts = 0
    lastRecovery = null
    lastPlayWhenReadyReason = null
  }
  private fun releaseAudioEffects() {
    runCatching { dynamicsProcessing?.release() }
    dynamicsProcessing = null
    runCatching { equalizer?.release() }
    equalizer = null
  }

  private fun initAudioEffects(audioSessionId: Int) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val created = runCatching {
        val config = DynamicsProcessing.Config.Builder(
          DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
          2,
          false, 0,
          true, 3,
          true, EQ_FREQUENCIES_HZ.size,
          true
        ).setPreferredFrameDuration(10.0f).build()
        DynamicsProcessing(0, audioSessionId, config)
      }.getOrNull()
      if (created != null) {
        dynamicsProcessing = created
        return
      }
    }
    runCatching { equalizer = Equalizer(0, audioSessionId) }
  }

  private fun applyAudioEffects() {
    if (originalSoundEnabled) {
      dynamicsProcessing?.enabled = false
      equalizer?.enabled = false
      return
    }
    val dp = dynamicsProcessing
    if (dp != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val hasEqBoost = eqEnabled && gains.any { abs(it) > 0.01 }
      val shouldEnable = hasEqBoost || normalizeVolume
      if (!shouldEnable) {
        dp.enabled = false
        return
      }
      val maxBoost = if (hasEqBoost) (gains.maxOfOrNull { it.coerceAtLeast(0.0) } ?: 0.0) else 0.0
      val preampDb = if (maxBoost > 0.0) (-maxBoost * 0.65).toFloat().coerceIn(-6.0f, 0.0f) else 0.0f
      dp.setInputGainAllChannelsTo(preampDb)

      val postEq = DynamicsProcessing.Eq(true, hasEqBoost, EQ_FREQUENCIES_HZ.size)
      for (i in EQ_FREQUENCIES_HZ.indices) {
        val gainDb = if (hasEqBoost) (gains.getOrNull(i) ?: 0.0).toFloat().coerceIn(-8.0f, 8.0f) else 0.0f
        postEq.setBand(i, DynamicsProcessing.EqBand(hasEqBoost, EQ_FREQUENCIES_HZ[i], gainDb))
      }
      dp.setPostEqAllChannelsTo(postEq)

      val mbc = DynamicsProcessing.Mbc(true, normalizeVolume, 3)
      val mbcCutoffs = floatArrayOf(220.0f, 2400.0f, 20000.0f)
      val mbcPostGains = floatArrayOf(1.5f, 2.0f, 1.5f)
      for (b in 0 until 3) {
        mbc.setBand(
          b,
          DynamicsProcessing.MbcBand(
            normalizeVolume,
            mbcCutoffs[b],
            15.0f,
            180.0f,
            1.6f,
            -18.0f,
            6.0f,
            -80.0f,
            1.0f,
            0.0f,
            mbcPostGains[b]
          )
        )
      }
      dp.setMbcAllChannelsTo(mbc)

      val limiter = DynamicsProcessing.Limiter(true, true, 0, 2.0f, 60.0f, 10.0f, -1.0f, 0.0f)
      dp.setLimiterAllChannelsTo(limiter)
      dp.enabled = true
      return
    }

    val eq = equalizer ?: return
    val frequencies = EQ_FREQUENCIES_HZ
    for (band in 0 until eq.numberOfBands.toInt()) {
      val center = eq.getCenterFreq(band.toShort()) / 1000.0
      val index = frequencies.indices.minByOrNull { abs(kotlin.math.ln(frequencies[it].toDouble() / center)) } ?: 0
      val level = ((gains.getOrNull(index) ?: 0.0) * 100).toInt().coerceIn(eq.bandLevelRange[0].toInt(), eq.bandLevelRange[1].toInt())
      eq.setBandLevel(band.toShort(), level.toShort())
    }
    eq.enabled = eqEnabled
  }
  fun seekTo(positionMs: Long) {
    player.seekTo(positionMs)
    event("playback-progress", mapOf(
      "position" to player.currentPosition / 1000.0,
      "duration" to duration(),
      "track" to player.currentMediaItemIndex,
      "trackId" to player.currentMediaItem?.mediaId,
    ))
  }

  @Suppress("UNCHECKED_CAST")
  fun command(name: String, args: Map<String, Any?>): Map<String, Any?> {
    val index = (args["index"] as? Number)?.toInt() ?: 0
    val position = ((args["position"] as? Number)?.toDouble() ?: 0.0).coerceAtLeast(0.0)
    when (name) {
      "sourceRequestFinished" -> {
        if ((args["requestId"] as? Number)?.toLong() == pendingSourceRequest?.get("requestId")) {
          cancelSourceRequest()
          sourceResolutionFailure = "SOURCE_UNAVAILABLE"
          internalChange = false
          player.pause()
          event("playback-state", mapOf("state" to status()))
        }
      }
      "carSelection" -> {
        val selection = carLibrary.preparedSelection(args["id"] as? String ?: "")
        return snapshot() + mapOf("queue" to selection.tracks, "index" to selection.index)
      }
      "carClient" -> { carClientReady = args["ready"] == true; controlsChanged?.invoke() }
      "carResolution" -> carResolutionComplete?.invoke(args)
      "catalog" -> {
        if (carLibrary.updateCatalog(args["json"] as? String ?: "{}")) {
          cancelCarResolution?.invoke()
          if (tracks.any { (it["accountId"] ?: "guest") != carLibrary.owner }) {
            clearPlaybackQueue()
          }
        }
        catalogChanged?.invoke()
      }
      "controls" -> { controls = args; controlsChanged?.invoke() }
      "setQueue" -> {
        cancelSourceRequest()
        sourceResolutionFailure = null
        val next = (args["tracks"] as? List<Map<String, Any?>> ?: emptyList()).toMutableList()
        val playing = player.playWhenReady
        val current = tracks.getOrNull(player.currentMediaItemIndex)
        val target = next.getOrNull(index)
        val preserve = args["preserveCurrentTrack"] == true && current != null && target != null && current["id"] == target["id"] && current["url"] == target["url"] && current["headers"] == target["headers"]
        tracks = next
        carLibrary.rememberSources(next)
        if (next.isEmpty()) player.clearMediaItems()
        else if (preserve) {
          next.forEachIndexed { at, track ->
            val wanted = source(track)
            val found = (at until player.mediaItemCount).firstOrNull { candidate -> val item = player.getMediaItemAt(candidate); item.mediaId == wanted.mediaItem.mediaId && item.localConfiguration?.uri == wanted.mediaItem.localConfiguration?.uri }
            if (found == null) player.addMediaSource(at, wanted)
            else { if (found != at) player.moveMediaItem(found, at); player.replaceMediaItem(at, wanted.mediaItem) }
          }
          while (player.mediaItemCount > next.size) player.removeMediaItem(player.mediaItemCount - 1)
        } else {
          activeTrackedId = null
          activeTrackedIndex = -1
          activeLastPosMs = 0L
          activeLastDurMs = 0L
          recoveryTrackId = null
          recoveryAttempts = 0
          lastRecovery = null
          player.setMediaSources(next.map(::source), index.coerceIn(0, next.lastIndex), (position * 1000).toLong()); player.prepare(); player.playWhenReady = playing
        }
        publishQueue()
        if (playing || player.playWhenReady) scheduleUpcomingPreload()
      }
      "update" -> if (index in tracks.indices) {
        if (args["expectedTrackId"] != null && args["expectedTrackId"] != tracks[index]["id"]) return snapshot()
        if (args["onlyCurrent"] == true && index != player.currentMediaItemIndex) return snapshot()
        if (args["onlyUpcoming"] == true && index <= player.currentMediaItemIndex) return snapshot()
        val old = tracks[index]
        val metadata = args["metadata"] as? Map<String, Any?> ?: emptyMap()
        // A new rendition can lack duration metadata. Do not carry the old
        // duration into its EOF check when replacing a source.
        val next = if ("url" in metadata && metadata["url"] != old["url"]) {
          (old - "playbackDurationSeconds") + metadata
        } else old + metadata
        tracks[index] = next
        if (index == player.currentMediaItemIndex) { cancelSourceRequest(); sourceResolutionFailure = null }
        carLibrary.rememberSources(listOf(next))
        if (old["url"] != next["url"] || old["headers"] != next["headers"]) {
          val current = player.currentMediaItemIndex; val pos = player.currentPosition; val playing = player.playWhenReady
          if (index == current) {
            // Removing the current source during replaceMediaItem can select
            // a shuffled successor before a restoring seek. Set an explicit
            // index/position in one operation and retain the existing order.
            val order = player.shuffleOrder
            player.setMediaSources(tracks.map(::source), current, pos)
            player.setShuffleOrder(order)
            player.prepare()
            player.playWhenReady = playing
          } else player.replaceMediaItem(index, source(next).mediaItem)
        } else if (old != next) {
          player.replaceMediaItem(index, source(next).mediaItem)
        }
        publishQueue()
        if (player.playWhenReady) scheduleUpcomingPreload()
      }
      "add" -> { val additions = args["tracks"] as? List<Map<String, Any?>> ?: emptyList(); val at = index.coerceIn(0, tracks.size); tracks.addAll(at, additions); carLibrary.rememberSources(additions); player.addMediaSources(at, additions.map(::source)); player.prepare(); publishQueue(); if (player.playWhenReady) scheduleUpcomingPreload() }
      "remove" -> if (index in tracks.indices) { tracks.removeAt(index); player.removeMediaItem(index); publishQueue(); if (player.playWhenReady) scheduleUpcomingPreload() }
      "move" -> { val to = (args["to"] as? Number)?.toInt() ?: index; if (index in tracks.indices && to in tracks.indices) { tracks.add(to, tracks.removeAt(index)); player.moveMediaItem(index, to); publishQueue(); if (player.playWhenReady) scheduleUpcomingPreload() } }
      "skip" -> if (index in tracks.indices) {
        cancelSourceRequest(); sourceResolutionFailure = null
        activeTrackedId = tracks[index]["id"]?.toString(); activeTrackedIndex = index; activeLastPosMs = 0L; activeLastDurMs = 0L
        player.seekTo(index, (position * 1000).toLong())
        if (player.playbackState == Player.STATE_IDLE || player.playbackState == Player.STATE_ENDED) player.prepare()
        requestCurrentSource()
        if (player.playWhenReady) scheduleUpcomingPreload()
      }
      "begin" -> {
        if ((args["sourceRequestId"] as? Number)?.toLong() != pendingSourceRequest?.get("requestId")) cancelSourceRequest()
        internalChange = true
        player.pause()
      }
      "play" -> { sourceResolutionFailure = null; internalChange = false; if (player.playbackState == Player.STATE_ENDED) player.seekToDefaultPosition(); if (player.playbackState == Player.STATE_IDLE) player.prepare(); player.play(); requestCurrentSource() }
      "pause" -> { cancelCarResolution?.invoke(); cancelSourceRequest(); cancelUpcomingPreload(); internalChange = false; player.pause() }
      "stop" -> { cancelCarResolution?.invoke(); cancelSourceRequest(); cancelUpcomingPreload(); internalChange = false; player.pause(); player.seekTo(0) }
      "seek" -> seekTo((position * 1000).toLong())
      "reset" -> {
        cancelCarResolution?.invoke()
        clearPlaybackQueue()
        dynamicsProcessing?.enabled = false
        equalizer?.enabled = false
        publishQueue()
      }
      "repeat" -> { player.repeatMode = when(args["mode"]) { "track" -> Player.REPEAT_MODE_ONE; "queue" -> Player.REPEAT_MODE_ALL; else -> Player.REPEAT_MODE_OFF }; if (player.playWhenReady) scheduleUpcomingPreload() }
      "volume" -> player.volume = ((args["volume"] as? Number)?.toFloat() ?: 1f).coerceIn(0f, 1f)
      "equalizer" -> {
        gains = (args["gains"] as? List<Number> ?: emptyList()).map { it.toDouble() }
        eqEnabled = args["enabled"] == true
        (args["normalizeVolume"] as? Boolean)?.let { normalizeVolume = it }
        (args["originalSoundEnabled"] as? Boolean)?.let { originalSoundEnabled = it }
        runCatching { applyAudioEffects() }
      }
      "normalizeVolume" -> {
        normalizeVolume = args["enabled"] == true
        runCatching { applyAudioEffects() }
      }
      "originalSound" -> {
        originalSoundEnabled = args["enabled"] == true
        applyAudioEffects()
      }
      else -> error("Unknown playback command: $name")
    }
    // Queue edits can move the selected occurrence without a media transition.
    // Retire a token whose index changed, then publish the new occurrence token.
    pendingSourceRequest?.let { pending ->
      val selected = player.currentMediaItemIndex
      if (pending["index"] != selected || pending["trackId"] != tracks.getOrNull(selected)?.get("id")) cancelSourceRequest()
    }
    if (!internalChange) requestCurrentSource()
    return snapshot()
  }
}
