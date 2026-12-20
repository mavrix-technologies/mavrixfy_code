# Native artwork continuation

The iOS renderer uses Apple's public Core Image APIs. It scales the source uniformly to the window height, flattens transparent pixels onto the canvas, clamps the source edges, applies a modest Gaussian blur, and blends the sharp and blurred versions with a horizontal mask. Both versions share the same coordinate system. Output is cropped to the window bounds. This implementation does not claim to reproduce Apple's private Music implementation or generate additional photographic content.

Processing happens outside the UI and JavaScript threads, with a reused `CIContext`, ImageIO thumbnail decoding, a maximum output dimension of 2048 pixels, and a native PNG cache bounded to 24 files / 32 MiB. Identical in-flight JavaScript requests share one promise. Track changes and viewport changes ignore outgoing requests. Failed rendering falls back to a bounded SVG copy of the final source column; it does not create an oversized stretched image.

The wrapper first checks Expo Image's disk cache so cached covers can be rendered offline without a second download. An evicted cache file retries the original URI. The resulting local image does not change the player, queue, controls, audio session, or lyric timing. Theme shading remains a separate lightweight overlay.

This local Expo module is autolinked on Apple platforms. Rebuild the iOS development client to include it:

```sh
npx eas build --platform ios --profile development
```

Expo Go and older development binaries use the compatibility fallback. Metro reload cannot add Core Image bridge code to an installed binary. iOS runtime version includes `artwork1` to keep updates compatible with the new native contract.

The macOS CI workflow compiles the renderer and exercises actual Core Image pixels, white/transparent covers, portrait/square/wide aspect ratios, and native cache bounds. Run it locally on a Mac with:

```sh
swiftc -swift-version 5 -parse-as-library modules/mavrixfy-artwork/ios/ArtworkRenderer.swift scripts/native-artwork-renderer.test.swift -o /tmp/mavrixfy-artwork-tests
/tmp/mavrixfy-artwork-tests
```

Sources:

- [Apple: clamp image edges before blur](https://developer.apple.com/documentation/coreimage/ciimage/clampedtoextent())
- [Apple: Core Image performance guidance](https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/CoreImaging/ci_performance/ci_performance.html)
- [Apple: ImageIO thumbnail decoding](https://developer.apple.com/documentation/imageio/cgimagesourcecreatethumbnailatindex(_:_:_:))
- [Expo: asynchronous native functions](https://docs.expo.dev/modules/module-api/)
