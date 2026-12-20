# StandBy artwork rendering research

Reviewed 16 December 2026. The goal is a continuous, lightly blurred artwork scene behind the existing controls, with natural artwork proportions and consistent edges. Apple Music's private renderer is not available as application source; the implementation here uses documented public APIs.

| Approach | Finding |
| --- | --- |
| Large stretched background image | Changes spatial proportions and creates oversized rendering surfaces. Removed from StandBy. |
| `UIImage` cap insets | Official and efficient for resizable backgrounds, but does not provide a registered progressive sharp/blur composition. |
| `expo-image` blur | Useful for displaying a blurred image, but does not expose the full Core Image clamp/composite pipeline. |
| SVG `feGaussianBlur` edge mode | The installed `react-native-svg` 15.16 source explicitly states edge mode is not implemented. Its iOS filter passes the input straight into Gaussian blur without clamping. Unsuitable as the reliability foundation. |
| Native Core Image | Explicit edge extension, controlled Gaussian blur, colour management, coordinate-preserving mask blending and output cropping. Selected for iOS. |
| Android native shaders | `BitmapShader` with `TileMode.CLAMP` and `RenderEffect` are the corresponding public Android building blocks. Android currently uses the bounded compatibility fallback. |

The chosen pipeline uniformly scales the original to window height, composites transparency onto the canvas, calls `clampedToExtent()`, blurs the clamped source, and blends sharp/blurred samples in the same coordinates. Cropping to the window removes the infinite filter extent. Edge pixels continue outward; the cover is neither reflected nor repeated as a second subject. A square cover cannot supply new photographic detail beyond its boundary; a wider source naturally provides more of the original scene.

Rendering uses one reused `CIContext` on a background queue. ImageIO downsamples before processing. Output is limited to a 2048-pixel maximum dimension and cached as a local PNG, bounded to 24 entries / 32 MiB. Expo Image's disk cache is checked first for offline covers; an evicted file retries the original URI. Playback ticks do not rerender the artwork. Outgoing requests and late image events cannot overwrite the current track. Older clients use a bounded one-column SVG clamp rather than the previous oversized stretch.

Validation includes JavaScript request/coalescing/failure tests, track-change races, Expo Apple autolinking, and iOS bundle export. The macOS workflow additionally compiles and checks actual Core Image pixels, opacity, white/transparent artwork, aspect ratios and native cache behavior. Windows cannot execute those Apple-framework tests; a rebuilt iOS client and device review are required for native visual verification.

Primary sources:

- [Apple: edge clamping and prevention of blur fringes](https://developer.apple.com/documentation/coreimage/ciimage/clampedtoextent())
- [Apple: Core Image performance and context reuse](https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/CoreImaging/ci_performance/ci_performance.html)
- [Apple: resizable UIImage cap insets](https://developer.apple.com/documentation/uikit/uiimage/resizableimage(withcapinsets:))
- [Apple: ImageIO thumbnail decoding](https://developer.apple.com/documentation/imageio/cgimagesourcecreatethumbnailatindex(_:_:_:))
- [Expo: asynchronous native functions](https://docs.expo.dev/modules/module-api/)
- [Expo Image: public image-cache API](https://docs.expo.dev/versions/v58.0.0/sdk/image/)
- [Android: BitmapShader](https://developer.android.com/reference/android/graphics/BitmapShader)
- [Android: RenderEffect](https://developer.android.com/reference/android/graphics/RenderEffect)
