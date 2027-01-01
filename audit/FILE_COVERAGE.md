# File coverage • working tree before repairs

Baseline a558ac3 plus local changes. 1878 paths including all 750 tracked files. 578 JS/TS syntax trees and 10799 function bodies indexed including tests, callbacks and tooling. 1074 paths had metadata inspection only. Sizes in bytes. Every path is relative to the project root. Audit outputs are listed separately in [Changes](CHANGES.md).

Recursive hidden and ignored file enumeration plus a tracked-file cross-check. Excluded whole trees are .git internals, node_modules, native build outputs and caches named build, .gradle, .kotlin or .cxx. The tracked .eas/build workflow is included. Dependency manifests, installed versions, Media3 resolution and the generated release manifest were examined separately. Binary digest means equality comparison only, without visual or executable inspection. Signing material, local signing values and generated outputs marked metadata only were not read as source. Environment values are withheld.

AST means syntax, function spans, literal imports, re-exports and literal lazy edges were scanned, including platform candidates and Router entries. Text scan means lexical inspection. JSON parse checks syntax. Lines and incoming references are baseline counts. Manual review focused on paths discussed in the other reports. No claim of individual semantic proof for each callback, runtime execution of each path or inspection of remote service implementations.

1 reachable/active, 2 configuration, 3 indirect, asset, declaration, documentation or test, 4 possible orphan, 5 duplicate implementation, 6 deprecated, 7 conflict, 8 generated, 9 obsolete, 10 uncertain or local tooling. Categories indicate primary role. No paths were classified as obsolete just from lack of importers. Five byte-identical splash pairs are intentional density/day-night variants. Festival assets had a test-only consumer at baseline despite a required runtime path.

| Path | Class | Scope | Inspection | Bytes | Lines | JS importers |
|---|---|---|---|---|---|---|
| `.agents/rules/native-ui.md` | 10 | local | text scan | 3370 | 34 | – |
| `.agents/rules/provider-branding.md` | 10 | local | text scan | 1127 | 16 | – |
| `.agents/tasks/artist-youtube-migration-check.md` | 10 | local | text scan | 12296 | 170 | – |
| `.agents/tasks/flac-integration-plan.md` | 10 | local | text scan | 27839 | 339 | – |
| `.agents/tasks/playback-bugs-fix-plan.md` | 10 | local | text scan | 29410 | 440 | – |
| `.agents/tasks/playback-fixes-review.md` | 10 | local | text scan | 4086 | 81 | – |
| `.agents/tasks/playback-fixes-verdict.json` | 10 | local | JSON parse | 133 | 6 | – |
| `.agents/tasks/search-albums-playlists-check.md` | 10 | local | text scan | 10382 | 194 | – |
| `.agents/tasks/search-all-tab-plan.md` | 10 | local | text scan | 13252 | 267 | – |
| `.agents/tasks/search-all-tab-review.json` | 10 | local | JSON parse | 601 | 13 | – |
| `.agents/tasks/search-all-tab-review.md` | 10 | local | text scan | 3895 | 50 | – |
| `.agents/tasks/search-provider-removal-plan.md` | 10 | local | text scan | 9115 | 219 | – |
| `.agents/tasks/search-provider-removal-review.json` | 10 | local | JSON parse | 142 | 6 | – |
| `.agents/tasks/search-provider-removal-review.md` | 10 | local | text scan | 4553 | 66 | – |
| `.agents/tasks/youtube-pipeline-check.md` | 10 | local | text scan | 19841 | 244 | – |
| `.agents/tasks/yt-search-artist-plan.md` | 10 | local | text scan | 16319 | 386 | – |
| `.agents/tasks/yt-search-artist-review.json` | 10 | local | JSON parse | 1705 | 28 | – |
| `.agents/tasks/yt-search-artist-review.md` | 10 | local | text scan | 5791 | 68 | – |
| `.cursor/rules/player-motion.mdc` | 10 | tracked | text scan | 1973 | 21 | – |
| `.cursor/rules/provider-branding.mdc` | 10 | local | text scan | 1738 | 35 | – |
| `.eas/build/ios-development-xtool.yml` | 2 | tracked | text scan | 1850 | 48 | – |
| `.easignore` | 2 | tracked | text scan | 1769 | 129 | – |
| `.env` | 2 | local | key names | 756 | 18 | – |
| `.env.development` | 2 | tracked | key names | 929 | 19 | – |
| `.env.development.local` | 2 | local | key names | 71 | 2 | – |
| `.env.production` | 2 | tracked | key names | 775 | 19 | – |
| `.expo/README.md` | 8 | local | metadata only | 889 | – | – |
| `.expo/artwork-ios-check/_expo/static/js/ios/index-b18d379f994fc61018f77d33da321e27.js` | 8 | local | metadata only | 16342014 | – | – |
| `.expo/artwork-ios-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/artwork-ios-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/artwork-ios-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/artwork-ios-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/artwork-ios-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/artwork-ios-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/artwork-ios-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/artwork-ios-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/artwork-ios-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/artwork-ios-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/artwork-ios-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/artwork-ios-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/artwork-ios-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/artwork-ios-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/artwork-ios-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/artwork-ios-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/artwork-ios-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/artwork-ios-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/artwork-ios-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/artwork-ios-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/artwork-ios-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/artwork-ios-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/artwork-ios-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/artwork-ios-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/artwork-ios-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/artwork-ios-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/artwork-ios-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/artwork-ios-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/artwork-ios-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/artwork-ios-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/artwork-ios-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/artwork-ios-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/artwork-ios-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/artwork-ios-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/artwork-ios-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/artwork-ios-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/artwork-ios-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/artwork-ios-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/artwork-ios-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/artwork-ios-check/assets/dbe07fa628f0ee3e0682a37ea1c57cfe` | 8 | local | metadata only | 121543 | – | – |
| `.expo/artwork-ios-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/artwork-ios-check/metadata.json` | 8 | local | metadata only | 2764 | – | – |
| `.expo/attestation-native-export/_expo/static/js/android/index-7bde269db20519faf9b5aa2e206ccf2f.hbc` | 8 | local | metadata only | 11512070 | – | – |
| `.expo/attestation-native-export/_expo/static/js/ios/index-439537963343d7dc7092708a4c78357a.hbc` | 8 | local | metadata only | 11327869 | – | – |
| `.expo/attestation-native-export/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/attestation-native-export/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/attestation-native-export/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/attestation-native-export/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/attestation-native-export/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/attestation-native-export/assets/08f75a7b35006089ecfb46871891eaa6` | 8 | local | metadata only | 68720 | – | – |
| `.expo/attestation-native-export/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/attestation-native-export/assets/0b46d64e8d5b1ef476fee2b8922818e2` | 8 | local | metadata only | 69172 | – | – |
| `.expo/attestation-native-export/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/attestation-native-export/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/attestation-native-export/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/attestation-native-export/assets/140c53a7643ea949007aa9a282153849` | 8 | local | metadata only | 13456 | – | – |
| `.expo/attestation-native-export/assets/1681f34aaca71b8dfb70756bca331eb2` | 8 | local | metadata only | 25788 | – | – |
| `.expo/attestation-native-export/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/attestation-native-export/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/attestation-native-export/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/attestation-native-export/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/attestation-native-export/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/attestation-native-export/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/attestation-native-export/assets/31b5ffea3daddc69dd01a1f3d6cf63c5` | 8 | local | metadata only | 66200 | – | – |
| `.expo/attestation-native-export/assets/333c7797b69833135d4a24520fac108d` | 8 | local | metadata only | 565 | – | – |
| `.expo/attestation-native-export/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/attestation-native-export/assets/370dd5af19f8364907b6e2c41f45dbbf` | 8 | local | metadata only | 67976 | – | – |
| `.expo/attestation-native-export/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/attestation-native-export/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/attestation-native-export/assets/3f78af31cca60105799838a1a7a59fbd` | 8 | local | metadata only | 130484 | – | – |
| `.expo/attestation-native-export/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/attestation-native-export/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/attestation-native-export/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/attestation-native-export/assets/4a500fd048407ab192170d73ad021c57` | 8 | local | metadata only | 658 | – | – |
| `.expo/attestation-native-export/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/attestation-native-export/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/attestation-native-export/assets/56c8d80832e37783f12c05db7c8849e2` | 8 | local | metadata only | 209376 | – | – |
| `.expo/attestation-native-export/assets/5f5919d7eb46f4ae53762089c805db88` | 8 | local | metadata only | 725 | – | – |
| `.expo/attestation-native-export/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/attestation-native-export/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/attestation-native-export/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/attestation-native-export/assets/67fd7d06cb7e7803883b3f3154620782` | 8 | local | metadata only | 69252 | – | – |
| `.expo/attestation-native-export/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/attestation-native-export/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/attestation-native-export/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/attestation-native-export/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/attestation-native-export/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/attestation-native-export/assets/7ce75086f1539b40100f53503385b5d9` | 8 | local | metadata only | 69160 | – | – |
| `.expo/attestation-native-export/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/attestation-native-export/assets/871378c6eab492a3e689a9385dc45a12` | 8 | local | metadata only | 69436 | – | – |
| `.expo/attestation-native-export/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/attestation-native-export/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/attestation-native-export/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/attestation-native-export/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/attestation-native-export/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/attestation-native-export/assets/aca417a321b959ca2655db67ca03a24b` | 8 | local | metadata only | 465 | – | – |
| `.expo/attestation-native-export/assets/adec7d6f310bc577f05e8fe06a5daccf` | 8 | local | metadata only | 423676 | – | – |
| `.expo/attestation-native-export/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/attestation-native-export/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/attestation-native-export/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/attestation-native-export/assets/b49ae8ab2dbccb02c4d11caaacf09eab` | 8 | local | metadata only | 313528 | – | – |
| `.expo/attestation-native-export/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/attestation-native-export/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/attestation-native-export/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/attestation-native-export/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/attestation-native-export/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/attestation-native-export/assets/d2285965fe34b05465047401b8595dd0` | 8 | local | metadata only | 54056 | – | – |
| `.expo/attestation-native-export/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/attestation-native-export/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/attestation-native-export/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/attestation-native-export/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/attestation-native-export/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/attestation-native-export/assets/dbe07fa628f0ee3e0682a37ea1c57cfe` | 8 | local | metadata only | 121543 | – | – |
| `.expo/attestation-native-export/assets/e20945d7c929279ef7a6f1db184a4470` | 8 | local | metadata only | 56976 | – | – |
| `.expo/attestation-native-export/assets/e4be2541dd148f0e8a6c6b5ff75228f6` | 8 | local | metadata only | 69024 | – | – |
| `.expo/attestation-native-export/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/attestation-native-export/metadata.json` | 8 | local | metadata only | 8242 | – | – |
| `.expo/cache/eslint/.cache_4pl7gx` | 8 | local | metadata only | 193940 | – | – |
| `.expo/dev/logs/export.log` | 8 | local | metadata only | 170951 | – | – |
| `.expo/dev/logs/start.log` | 8 | local | metadata only | 13699861 | – | – |
| `.expo/devices.json` | 8 | local | metadata only | 894 | – | – |
| `.expo/download-verification-check/_expo/static/js/android/index-3a87ef3a316e47431482ee1d887f4c37.js` | 8 | local | metadata only | 16678305 | – | – |
| `.expo/download-verification-check/_expo/static/js/ios/index-ce04c1984eaa384100ad6c7e3a97290e.js` | 8 | local | metadata only | 16361579 | – | – |
| `.expo/download-verification-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/download-verification-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/download-verification-check/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/download-verification-check/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/download-verification-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/download-verification-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/download-verification-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/download-verification-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/download-verification-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/download-verification-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/download-verification-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/download-verification-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/download-verification-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/download-verification-check/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/download-verification-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/download-verification-check/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/download-verification-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/download-verification-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/download-verification-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/download-verification-check/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/download-verification-check/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/download-verification-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/download-verification-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/download-verification-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/download-verification-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/download-verification-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/download-verification-check/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `.expo/download-verification-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/download-verification-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/download-verification-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/download-verification-check/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/download-verification-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/download-verification-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/download-verification-check/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/download-verification-check/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/download-verification-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/download-verification-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/download-verification-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/download-verification-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/download-verification-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/download-verification-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/download-verification-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/download-verification-check/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/download-verification-check/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/download-verification-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/download-verification-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/download-verification-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/download-verification-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/download-verification-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/download-verification-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/download-verification-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/download-verification-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/download-verification-check/metadata.json` | 8 | local | metadata only | 5680 | – | – |
| `.expo/home-banner-ios-check/_expo/static/js/ios/index-ea6e1b68ca9d25001e8c6cf5e03e0bfc.js` | 8 | local | metadata only | 16341296 | – | – |
| `.expo/home-banner-ios-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/home-banner-ios-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/home-banner-ios-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/home-banner-ios-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/home-banner-ios-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/home-banner-ios-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/home-banner-ios-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/home-banner-ios-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/home-banner-ios-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/home-banner-ios-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/home-banner-ios-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/home-banner-ios-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/home-banner-ios-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/home-banner-ios-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/home-banner-ios-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/home-banner-ios-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/home-banner-ios-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/home-banner-ios-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/home-banner-ios-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/home-banner-ios-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/home-banner-ios-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/home-banner-ios-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/home-banner-ios-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/home-banner-ios-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/home-banner-ios-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/home-banner-ios-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/home-banner-ios-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/home-banner-ios-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/home-banner-ios-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/home-banner-ios-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/home-banner-ios-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/home-banner-ios-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/home-banner-ios-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/home-banner-ios-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/home-banner-ios-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/home-banner-ios-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/home-banner-ios-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/home-banner-ios-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/home-banner-ios-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/home-banner-ios-check/assets/dbe07fa628f0ee3e0682a37ea1c57cfe` | 8 | local | metadata only | 121543 | – | – |
| `.expo/home-banner-ios-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/home-banner-ios-check/metadata.json` | 8 | local | metadata only | 2764 | – | – |
| `.expo/launch-check/_expo/static/js/android/index-2708339a5e3700b9ad6e516654fdf460.js` | 8 | local | metadata only | 16664584 | – | – |
| `.expo/launch-check/_expo/static/js/ios/index-21644ab2f7f5aa81de9071118037362b.js` | 8 | local | metadata only | 16347858 | – | – |
| `.expo/launch-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/launch-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/launch-check/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/launch-check/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/launch-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/launch-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/launch-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/launch-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/launch-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/launch-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/launch-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/launch-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/launch-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/launch-check/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/launch-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/launch-check/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/launch-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/launch-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/launch-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/launch-check/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/launch-check/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/launch-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/launch-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/launch-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/launch-check/assets/605a11bf91ff4f15d0824c7b462e69f1` | 8 | local | metadata only | 18260 | – | – |
| `.expo/launch-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/launch-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/launch-check/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `.expo/launch-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/launch-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/launch-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/launch-check/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/launch-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/launch-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/launch-check/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/launch-check/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/launch-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/launch-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/launch-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/launch-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/launch-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/launch-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/launch-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/launch-check/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/launch-check/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/launch-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/launch-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/launch-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/launch-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/launch-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/launch-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/launch-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/launch-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/launch-check/metadata.json` | 8 | local | metadata only | 5808 | – | – |
| `.expo/launch-lines-check/_expo/static/js/android/index-6af7b8e966e90e6632b9978762ce474a.js` | 8 | local | metadata only | 16669741 | – | – |
| `.expo/launch-lines-check/_expo/static/js/ios/index-2d14dcb35c14f187b3d5ab473b2223b8.js` | 8 | local | metadata only | 16353015 | – | – |
| `.expo/launch-lines-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/launch-lines-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/launch-lines-check/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/launch-lines-check/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/launch-lines-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/launch-lines-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/launch-lines-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/launch-lines-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/launch-lines-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/launch-lines-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/launch-lines-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/launch-lines-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/launch-lines-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/launch-lines-check/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/launch-lines-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/launch-lines-check/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/launch-lines-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/launch-lines-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/launch-lines-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/launch-lines-check/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/launch-lines-check/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/launch-lines-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/launch-lines-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/launch-lines-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/launch-lines-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/launch-lines-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/launch-lines-check/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `.expo/launch-lines-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/launch-lines-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/launch-lines-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/launch-lines-check/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/launch-lines-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/launch-lines-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/launch-lines-check/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/launch-lines-check/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/launch-lines-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/launch-lines-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/launch-lines-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/launch-lines-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/launch-lines-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/launch-lines-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/launch-lines-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/launch-lines-check/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/launch-lines-check/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/launch-lines-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/launch-lines-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/launch-lines-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/launch-lines-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/launch-lines-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/launch-lines-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/launch-lines-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/launch-lines-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/launch-lines-check/metadata.json` | 8 | local | metadata only | 5680 | – | – |
| `.expo/launch-smooth-check/_expo/static/js/android/index-d6c00f98b47df5191a18cbe7a0e16a13.js` | 8 | local | metadata only | 16677045 | – | – |
| `.expo/launch-smooth-check/_expo/static/js/ios/index-5b04fe673d8769753fbaa9122b93db40.js` | 8 | local | metadata only | 16360319 | – | – |
| `.expo/launch-smooth-check/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/launch-smooth-check/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/launch-smooth-check/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/launch-smooth-check/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/launch-smooth-check/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/launch-smooth-check/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/launch-smooth-check/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/launch-smooth-check/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/launch-smooth-check/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/launch-smooth-check/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/launch-smooth-check/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/launch-smooth-check/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/launch-smooth-check/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/launch-smooth-check/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/launch-smooth-check/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/launch-smooth-check/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/launch-smooth-check/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/launch-smooth-check/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/launch-smooth-check/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/launch-smooth-check/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/launch-smooth-check/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/launch-smooth-check/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/launch-smooth-check/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/launch-smooth-check/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/launch-smooth-check/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/launch-smooth-check/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/launch-smooth-check/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `.expo/launch-smooth-check/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/launch-smooth-check/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/launch-smooth-check/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/launch-smooth-check/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/launch-smooth-check/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/launch-smooth-check/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/launch-smooth-check/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/launch-smooth-check/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/launch-smooth-check/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/launch-smooth-check/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/launch-smooth-check/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/launch-smooth-check/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/launch-smooth-check/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/launch-smooth-check/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/launch-smooth-check/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/launch-smooth-check/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/launch-smooth-check/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/launch-smooth-check/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/launch-smooth-check/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/launch-smooth-check/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/launch-smooth-check/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/launch-smooth-check/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/launch-smooth-check/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/launch-smooth-check/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/launch-smooth-check/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/launch-smooth-check/metadata.json` | 8 | local | metadata only | 5680 | – | – |
| `.expo/page-attestation-export/_expo/static/js/android/index-7271d4dcac2dcc54774ef75fefe22595.hbc` | 8 | local | metadata only | 11402665 | – | – |
| `.expo/page-attestation-export/_expo/static/js/ios/index-12df767ae3ea3931dec977d069ff8ca0.hbc` | 8 | local | metadata only | 11220340 | – | – |
| `.expo/page-attestation-export/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/page-attestation-export/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/page-attestation-export/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/page-attestation-export/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/page-attestation-export/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/page-attestation-export/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/page-attestation-export/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/page-attestation-export/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/page-attestation-export/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/page-attestation-export/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/page-attestation-export/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/page-attestation-export/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/page-attestation-export/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/page-attestation-export/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/page-attestation-export/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/page-attestation-export/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/page-attestation-export/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/page-attestation-export/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/page-attestation-export/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/page-attestation-export/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/page-attestation-export/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/page-attestation-export/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/page-attestation-export/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/page-attestation-export/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/page-attestation-export/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/page-attestation-export/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/page-attestation-export/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `.expo/page-attestation-export/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/page-attestation-export/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/page-attestation-export/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/page-attestation-export/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/page-attestation-export/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/page-attestation-export/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/page-attestation-export/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/page-attestation-export/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/page-attestation-export/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/page-attestation-export/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/page-attestation-export/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/page-attestation-export/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/page-attestation-export/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/page-attestation-export/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/page-attestation-export/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/page-attestation-export/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/page-attestation-export/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/page-attestation-export/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/page-attestation-export/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/page-attestation-export/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/page-attestation-export/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/page-attestation-export/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/page-attestation-export/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/page-attestation-export/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/page-attestation-export/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/page-attestation-export/metadata.json` | 8 | local | metadata only | 5682 | – | – |
| `.expo/player-html-preview.tsx` | 8 | local | metadata only | 497 | – | – |
| `.expo/player-reference-cover.json` | 8 | local | metadata only | 2377 | – | – |
| `.expo/player-reference-html.json` | 8 | local | metadata only | 29614 | – | – |
| `.expo/player-reference-preview.tsx` | 8 | local | metadata only | 4211 | – | – |
| `.expo/types/router.d.ts` | 8 | local | metadata only | 7785 | – | – |
| `.expo/video-message-export/_expo/static/js/android/index-96002db321cbe20b45514bead2929393.hbc` | 8 | local | metadata only | 11511485 | – | – |
| `.expo/video-message-export/_expo/static/js/ios/index-0836375568ee3c9c0e57fd21d84e0d63.hbc` | 8 | local | metadata only | 11327406 | – | – |
| `.expo/video-message-export/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `.expo/video-message-export/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `.expo/video-message-export/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `.expo/video-message-export/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `.expo/video-message-export/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `.expo/video-message-export/assets/08f75a7b35006089ecfb46871891eaa6` | 8 | local | metadata only | 68720 | – | – |
| `.expo/video-message-export/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `.expo/video-message-export/assets/0b46d64e8d5b1ef476fee2b8922818e2` | 8 | local | metadata only | 69172 | – | – |
| `.expo/video-message-export/assets/0ea69b5077e7c4696db85dbcba75b0e1` | 8 | local | metadata only | 761 | – | – |
| `.expo/video-message-export/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `.expo/video-message-export/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `.expo/video-message-export/assets/140c53a7643ea949007aa9a282153849` | 8 | local | metadata only | 13456 | – | – |
| `.expo/video-message-export/assets/1681f34aaca71b8dfb70756bca331eb2` | 8 | local | metadata only | 25788 | – | – |
| `.expo/video-message-export/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `.expo/video-message-export/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `.expo/video-message-export/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `.expo/video-message-export/assets/2379ae894c2c9f63b852a9f3676c2763` | 8 | local | metadata only | 489 | – | – |
| `.expo/video-message-export/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `.expo/video-message-export/assets/2d0a9133e39524f138be6d4db9f4851f` | 8 | local | metadata only | 809 | – | – |
| `.expo/video-message-export/assets/31b5ffea3daddc69dd01a1f3d6cf63c5` | 8 | local | metadata only | 66200 | – | – |
| `.expo/video-message-export/assets/333c7797b69833135d4a24520fac108d` | 8 | local | metadata only | 565 | – | – |
| `.expo/video-message-export/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `.expo/video-message-export/assets/370dd5af19f8364907b6e2c41f45dbbf` | 8 | local | metadata only | 67976 | – | – |
| `.expo/video-message-export/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `.expo/video-message-export/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `.expo/video-message-export/assets/3f78af31cca60105799838a1a7a59fbd` | 8 | local | metadata only | 130484 | – | – |
| `.expo/video-message-export/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `.expo/video-message-export/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `.expo/video-message-export/assets/46ecc98df8dd5218aa6dba488bebdf7a` | 8 | local | metadata only | 966544 | – | – |
| `.expo/video-message-export/assets/4a500fd048407ab192170d73ad021c57` | 8 | local | metadata only | 658 | – | – |
| `.expo/video-message-export/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `.expo/video-message-export/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `.expo/video-message-export/assets/56c8d80832e37783f12c05db7c8849e2` | 8 | local | metadata only | 209376 | – | – |
| `.expo/video-message-export/assets/5f5919d7eb46f4ae53762089c805db88` | 8 | local | metadata only | 725 | – | – |
| `.expo/video-message-export/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `.expo/video-message-export/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `.expo/video-message-export/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `.expo/video-message-export/assets/67fd7d06cb7e7803883b3f3154620782` | 8 | local | metadata only | 69252 | – | – |
| `.expo/video-message-export/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `.expo/video-message-export/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `.expo/video-message-export/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `.expo/video-message-export/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `.expo/video-message-export/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `.expo/video-message-export/assets/7ce75086f1539b40100f53503385b5d9` | 8 | local | metadata only | 69160 | – | – |
| `.expo/video-message-export/assets/7d40544b395c5949f4646f5e150fe020` | 8 | local | metadata only | 290 | – | – |
| `.expo/video-message-export/assets/871378c6eab492a3e689a9385dc45a12` | 8 | local | metadata only | 69436 | – | – |
| `.expo/video-message-export/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `.expo/video-message-export/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `.expo/video-message-export/assets/a132ecc4ba5c1517ff83c0fb321bc7fc` | 8 | local | metadata only | 405 | – | – |
| `.expo/video-message-export/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `.expo/video-message-export/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `.expo/video-message-export/assets/aca417a321b959ca2655db67ca03a24b` | 8 | local | metadata only | 465 | – | – |
| `.expo/video-message-export/assets/adec7d6f310bc577f05e8fe06a5daccf` | 8 | local | metadata only | 423676 | – | – |
| `.expo/video-message-export/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `.expo/video-message-export/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `.expo/video-message-export/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `.expo/video-message-export/assets/b49ae8ab2dbccb02c4d11caaacf09eab` | 8 | local | metadata only | 313528 | – | – |
| `.expo/video-message-export/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `.expo/video-message-export/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `.expo/video-message-export/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `.expo/video-message-export/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `.expo/video-message-export/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `.expo/video-message-export/assets/d2285965fe34b05465047401b8595dd0` | 8 | local | metadata only | 54056 | – | – |
| `.expo/video-message-export/assets/d62ddc38b69aff346c20a28774933d6a` | 8 | local | metadata only | 839 | – | – |
| `.expo/video-message-export/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `.expo/video-message-export/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `.expo/video-message-export/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `.expo/video-message-export/assets/dad2fa9f4394a630f0f9a0d6dabd44bc` | 8 | local | metadata only | 317 | – | – |
| `.expo/video-message-export/assets/dbe07fa628f0ee3e0682a37ea1c57cfe` | 8 | local | metadata only | 121543 | – | – |
| `.expo/video-message-export/assets/e20945d7c929279ef7a6f1db184a4470` | 8 | local | metadata only | 56976 | – | – |
| `.expo/video-message-export/assets/e4be2541dd148f0e8a6c6b5ff75228f6` | 8 | local | metadata only | 69024 | – | – |
| `.expo/video-message-export/assets/f3a81967828232c893d547162e922764` | 8 | local | metadata only | 589 | – | – |
| `.expo/video-message-export/metadata.json` | 8 | local | metadata only | 8242 | – | – |
| `.expo/web/cache/production/images/android-adaptive-foreground/android-adaptive-foreground-5dfaca4101ed3019ac2e6f2da63cdc34f65cffe8f9ce910b251d6037d8105479-cover-transparent/icon_108.png` | 8 | local | metadata only | 2981 | – | – |
| `.expo/web/cache/production/images/android-adaptive-foreground/android-adaptive-foreground-5dfaca4101ed3019ac2e6f2da63cdc34f65cffe8f9ce910b251d6037d8105479-cover-transparent/icon_162.png` | 8 | local | metadata only | 5203 | – | – |
| `.expo/web/cache/production/images/android-adaptive-foreground/android-adaptive-foreground-5dfaca4101ed3019ac2e6f2da63cdc34f65cffe8f9ce910b251d6037d8105479-cover-transparent/icon_216.png` | 8 | local | metadata only | 8013 | – | – |
| `.expo/web/cache/production/images/android-adaptive-foreground/android-adaptive-foreground-5dfaca4101ed3019ac2e6f2da63cdc34f65cffe8f9ce910b251d6037d8105479-cover-transparent/icon_324.png` | 8 | local | metadata only | 15206 | – | – |
| `.expo/web/cache/production/images/android-adaptive-foreground/android-adaptive-foreground-5dfaca4101ed3019ac2e6f2da63cdc34f65cffe8f9ce910b251d6037d8105479-cover-transparent/icon_432.png` | 8 | local | metadata only | 23677 | – | – |
| `.expo/web/cache/production/images/android-adaptive-monochrome/android-adaptive-monochrome-274b2ba9d0fa9d7279dd735c1e9b1ea23af27a9875a0148a01f387b251f5f6d3-cover-transparent/icon_108.png` | 8 | local | metadata only | 1192 | – | – |
| `.expo/web/cache/production/images/android-adaptive-monochrome/android-adaptive-monochrome-274b2ba9d0fa9d7279dd735c1e9b1ea23af27a9875a0148a01f387b251f5f6d3-cover-transparent/icon_162.png` | 8 | local | metadata only | 1802 | – | – |
| `.expo/web/cache/production/images/android-adaptive-monochrome/android-adaptive-monochrome-274b2ba9d0fa9d7279dd735c1e9b1ea23af27a9875a0148a01f387b251f5f6d3-cover-transparent/icon_216.png` | 8 | local | metadata only | 2558 | – | – |
| `.expo/web/cache/production/images/android-adaptive-monochrome/android-adaptive-monochrome-274b2ba9d0fa9d7279dd735c1e9b1ea23af27a9875a0148a01f387b251f5f6d3-cover-transparent/icon_324.png` | 8 | local | metadata only | 4173 | – | – |
| `.expo/web/cache/production/images/android-adaptive-monochrome/android-adaptive-monochrome-274b2ba9d0fa9d7279dd735c1e9b1ea23af27a9875a0148a01f387b251f5f6d3-cover-transparent/icon_432.png` | 8 | local | metadata only | 5717 | – | – |
| `.expo/web/cache/production/images/android-standard-circle/android-standard-circle-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_144.png` | 8 | local | metadata only | 6321 | – | – |
| `.expo/web/cache/production/images/android-standard-circle/android-standard-circle-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_192.png` | 8 | local | metadata only | 9604 | – | – |
| `.expo/web/cache/production/images/android-standard-circle/android-standard-circle-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_48.png` | 8 | local | metadata only | 1491 | – | – |
| `.expo/web/cache/production/images/android-standard-circle/android-standard-circle-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_72.png` | 8 | local | metadata only | 2456 | – | – |
| `.expo/web/cache/production/images/android-standard-circle/android-standard-circle-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_96.png` | 8 | local | metadata only | 3562 | – | – |
| `.expo/web/cache/production/images/android-standard-square/android-standard-square-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_144.png` | 8 | local | metadata only | 4917 | – | – |
| `.expo/web/cache/production/images/android-standard-square/android-standard-square-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_192.png` | 8 | local | metadata only | 7665 | – | – |
| `.expo/web/cache/production/images/android-standard-square/android-standard-square-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_48.png` | 8 | local | metadata only | 1078 | – | – |
| `.expo/web/cache/production/images/android-standard-square/android-standard-square-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_72.png` | 8 | local | metadata only | 1847 | – | – |
| `.expo/web/cache/production/images/android-standard-square/android-standard-square-86f753b62a87e36dba6fbedd7e526c60b952086344474499031cd7a130a9f311-cover-transparent/icon_96.png` | 8 | local | metadata only | 2652 | – | – |
| `.expo/web/cache/production/images/splash-android/splash-android-e7cfa5e445a30be6d0ecd7e34c821bee80da8c8b995217b6eeb25bd840d650ce-contain/icon_180.png` | 8 | local | metadata only | 6630 | – | – |
| `.expo/web/cache/production/images/splash-android/splash-android-e7cfa5e445a30be6d0ecd7e34c821bee80da8c8b995217b6eeb25bd840d650ce-contain/icon_270.png` | 8 | local | metadata only | 12457 | – | – |
| `.expo/web/cache/production/images/splash-android/splash-android-e7cfa5e445a30be6d0ecd7e34c821bee80da8c8b995217b6eeb25bd840d650ce-contain/icon_360.png` | 8 | local | metadata only | 19813 | – | – |
| `.expo/web/cache/production/images/splash-android/splash-android-e7cfa5e445a30be6d0ecd7e34c821bee80da8c8b995217b6eeb25bd840d650ce-contain/icon_540.png` | 8 | local | metadata only | 38628 | – | – |
| `.expo/web/cache/production/images/splash-android/splash-android-e7cfa5e445a30be6d0ecd7e34c821bee80da8c8b995217b6eeb25bd840d650ce-contain/icon_720.png` | 8 | local | metadata only | 60857 | – | – |
| `.firebaserc` | 2 | tracked | text scan | 55 | 6 | – |
| `.gitattributes` | 2 | tracked | text scan | 121 | 3 | – |
| `.github/workflows/ios-build.yml` | 2 | tracked | text scan | 6118 | 185 | – |
| `.github/workflows/mavrixfy-store-build.yml` | 2 | tracked | text scan | 617 | 21 | – |
| `.github/workflows/native-artwork.yml` | 2 | tracked | text scan | 818 | 26 | – |
| `.github/workflows/react-doctor.yml` | 2 | tracked | text scan | 3354 | 78 | – |
| `.gitignore` | 2 | tracked | text scan | 1438 | 96 | – |
| `.native-doctor/graph.json` | 8 | local | metadata only | 555928 | – | – |
| `.native-doctor/index.json` | 8 | local | metadata only | 328393 | – | – |
| `.native-doctor/memory.json` | 8 | local | metadata only | 610371 | – | – |
| `.npmrc` | 2 | tracked | key names | 135 | 8 | – |
| `.nvmrc` | 2 | tracked | text scan | 8 | 2 | – |
| `.vercel/README.txt` | 10 | local | text scan | 520 | 12 | – |
| `.vercel/project.json` | 10 | local | JSON parse | 117 | 1 | – |
| `.vercel/repo.json` | 10 | local | JSON parse | 235 | 12 | – |
| `.vercelignore` | 2 | tracked | text scan | 214 | 7 | – |
| `.vscode/settings.json` | 10 | local | JSON parse | 128 | 5 | – |
| `.vscode/tasks.json` | 10 | local | JSON parse | 424 | 16 | – |
| `@satvik1234__mavrixfy.jks` | 2 | local | metadata only | 2195 | – | – |
| `GoogleService-Info.plist` | 2 | tracked | text scan | 1289 | 37 | – |
| `PrivacyInfo.xcprivacy` | 2 | tracked | text scan | 982 | 38 | – |
| `android/.gitignore` | 2 | tracked | text scan | 229 | 23 | – |
| `android/.idea/.gitignore` | 2 | local | text scan | 50 | 4 | – |
| `android/.idea/.name` | 2 | local | text scan | 8 | 1 | – |
| `android/.idea/AndroidProjectSystem.xml` | 2 | local | text scan | 217 | 6 | – |
| `android/.idea/caches/deviceStreaming.xml` | 2 | local | text scan | 127675 | 2611 | – |
| `android/.idea/compiler.xml` | 2 | local | text scan | 174 | 6 | – |
| `android/.idea/deploymentTargetSelector.xml` | 2 | local | text scan | 2073 | 51 | – |
| `android/.idea/deviceHardwareInput.xml` | 2 | local | text scan | 309 | 10 | – |
| `android/.idea/deviceManager.xml` | 2 | local | text scan | 363 | 13 | – |
| `android/.idea/gradle.xml` | 2 | local | text scan | 8189 | 104 | – |
| `android/.idea/kotlinc.xml` | 2 | local | text scan | 236 | 7 | – |
| `android/.idea/misc.xml` | 2 | local | text scan | 390 | 8 | – |
| `android/.idea/modules.xml` | 2 | local | text scan | 371 | 8 | – |
| `android/.idea/modules/-675303695/Mavrixfy.react-native-reanimated.main.iml` | 2 | local | text scan | 494 | 9 | – |
| `android/.idea/runConfigurations.xml` | 2 | local | text scan | 980 | 17 | – |
| `android/.idea/vcs.xml` | 2 | local | text scan | 188 | 6 | – |
| `android/.idea/workspace.xml` | 2 | local | text scan | 22335 | 357 | – |
| `android/app/build.gradle` | 2 | tracked | text scan | 10748 | 231 | – |
| `android/app/debug.keystore` | 2 | tracked | metadata only | 2257 | – | – |
| `android/app/google-services.json` | 2 | tracked | JSON parse | 2252 | 72 | – |
| `android/app/mavrixfy-release.keystore` | 2 | local | metadata only | 2780 | – | – |
| `android/app/proguard-rules.pro` | 2 | tracked | text scan | 1137 | 31 | – |
| `android/app/src/debug/AndroidManifest.xml` | 2 | tracked | text scan | 374 | 8 | – |
| `android/app/src/debugOptimized/AndroidManifest.xml` | 2 | tracked | text scan | 374 | 8 | – |
| `android/app/src/main/AndroidManifest.xml` | 2 | tracked | text scan | 5431 | 64 | – |
| `android/app/src/main/java/com/mavrixfy/app/MainActivity.kt` | 1 | tracked | text scan | 2451 | 66 | – |
| `android/app/src/main/java/com/mavrixfy/app/MainApplication.kt` | 1 | tracked | text scan | 1488 | 46 | – |
| `android/app/src/main/res/drawable-hdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 1155 | – | – |
| `android/app/src/main/res/drawable-mdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 753 | – | – |
| `android/app/src/main/res/drawable-night-hdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 1155 | – | – |
| `android/app/src/main/res/drawable-night-mdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 753 | – | – |
| `android/app/src/main/res/drawable-night-xhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 1718 | – | – |
| `android/app/src/main/res/drawable-night-xxhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 3325 | – | – |
| `android/app/src/main/res/drawable-night-xxxhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 5589 | – | – |
| `android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 1718 | – | – |
| `android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 3325 | – | – |
| `android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png` | 3 | tracked | binary digest | 5589 | – | – |
| `android/app/src/main/res/drawable/ic_launcher_background.xml` | 2 | tracked | text scan | 245 | 6 | – |
| `android/app/src/main/res/drawable/rn_edit_text_material.xml` | 2 | tracked | text scan | 1917 | 38 | – |
| `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` | 2 | tracked | text scan | 325 | 6 | – |
| `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` | 2 | tracked | text scan | 325 | 6 | – |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher.webp` | 3 | tracked | binary digest | 1752 | – | – |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.webp` | 3 | tracked | binary digest | 2252 | – | – |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_monochrome.webp` | 3 | tracked | binary digest | 1098 | – | – |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_round.webp` | 3 | tracked | binary digest | 2396 | – | – |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher.webp` | 3 | tracked | binary digest | 1386 | – | – |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.webp` | 3 | tracked | binary digest | 1910 | – | – |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_monochrome.webp` | 3 | tracked | binary digest | 934 | – | – |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_round.webp` | 3 | tracked | binary digest | 1854 | – | – |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher.webp` | 3 | tracked | binary digest | 1946 | – | – |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.webp` | 3 | tracked | binary digest | 2582 | – | – |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_monochrome.webp` | 3 | tracked | binary digest | 1240 | – | – |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.webp` | 3 | tracked | binary digest | 2792 | – | – |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.webp` | 3 | tracked | binary digest | 2346 | – | – |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.webp` | 3 | tracked | binary digest | 3232 | – | – |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_monochrome.webp` | 3 | tracked | binary digest | 1574 | – | – |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.webp` | 3 | tracked | binary digest | 3772 | – | – |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp` | 3 | tracked | binary digest | 2632 | – | – |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.webp` | 3 | tracked | binary digest | 3616 | – | – |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_monochrome.webp` | 3 | tracked | binary digest | 1902 | – | – |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.webp` | 3 | tracked | binary digest | 4444 | – | – |
| `android/app/src/main/res/values-night/colors.xml` | 2 | tracked | text scan | 183 | 6 | – |
| `android/app/src/main/res/values/colors.xml` | 2 | tracked | text scan | 229 | 7 | – |
| `android/app/src/main/res/values/strings.xml` | 2 | tracked | text scan | 528 | 7 | – |
| `android/app/src/main/res/values/styles.xml` | 2 | tracked | text scan | 1368 | 21 | – |
| `android/app/src/main/res/xml/automotive_app_desc.xml` | 2 | tracked | text scan | 53 | 2 | – |
| `android/build.gradle` | 2 | tracked | text scan | 872 | 29 | – |
| `android/gradle.properties` | 2 | tracked | config scan | 3059 | 77 | – |
| `android/gradle/gradle-daemon-jvm.properties` | 2 | tracked | config scan | 63 | 3 | – |
| `android/gradle/wrapper/gradle-wrapper.jar` | 2 | tracked | metadata only | 48462 | – | – |
| `android/gradle/wrapper/gradle-wrapper.properties` | 2 | tracked | config scan | 339 | 9 | – |
| `android/gradlew` | 2 | tracked | text scan | 8618 | 249 | – |
| `android/gradlew.bat` | 2 | tracked | text scan | 3093 | 99 | – |
| `android/keystore.properties` | 2 | local | metadata only | 260 | – | – |
| `android/local.properties` | 2 | local | key names | 439 | 10 | – |
| `android/settings.gradle` | 2 | tracked | text scan | 1261 | 40 | – |
| `app.config.js` | 2 | tracked | AST | 243 | 13 | 1 |
| `app.json` | 2 | tracked | JSON parse | 11392 | 312 | 7 |
| `app/(tabs)/_layout.tsx` | 1 | tracked | AST | 3047 | 84 | – |
| `app/(tabs)/create.tsx` | 1 | tracked | AST | 77 | 2 | – |
| `app/(tabs)/import-songs.tsx` | 1 | tracked | AST | 72 | 2 | – |
| `app/(tabs)/index.tsx` | 1 | tracked | AST | 62 | 2 | – |
| `app/(tabs)/library.tsx` | 1 | tracked | AST | 68 | 2 | – |
| `app/(tabs)/liked-songs.tsx` | 1 | tracked | AST | 71 | 2 | – |
| `app/(tabs)/search.tsx` | 1 | tracked | AST | 66 | 2 | – |
| `app/+native-intent.tsx` | 1 | tracked | AST | 5131 | 145 | – |
| `app/+not-found.tsx` | 1 | tracked | AST | 811 | 40 | – |
| `app/_layout.tsx` | 1 | tracked | AST | 25412 | 653 | – |
| `app/artist-mix.tsx` | 1 | tracked | AST | 70 | 2 | – |
| `app/artist/[id].tsx` | 1 | tracked | AST | 73 | 2 | – |
| `app/artist/_layout.tsx` | 1 | tracked | AST | 486 | 18 | – |
| `app/artist/index.tsx` | 1 | tracked | AST | 777 | 23 | – |
| `app/artists.tsx` | 1 | tracked | AST | 71 | 2 | – |
| `app/assistant.tsx` | 1 | tracked | AST | 74 | 2 | – |
| `app/delete-account.tsx` | 1 | tracked | AST | 75 | 2 | – |
| `app/downloaded-songs.tsx` | 1 | tracked | AST | 39 | 2 | – |
| `app/downloads.tsx` | 1 | tracked | AST | 302 | 7 | 1 |
| `app/equalizer.tsx` | 1 | tracked | AST | 71 | 2 | – |
| `app/force-update.tsx` | 1 | tracked | AST | 8873 | 205 | – |
| `app/import-songs-file.tsx` | 1 | tracked | AST | 76 | 2 | – |
| `app/listening-history.tsx` | 1 | tracked | AST | 95 | 2 | – |
| `app/login.tsx` | 1 | tracked | AST | 73 | 2 | – |
| `app/onboarding.tsx` | 1 | tracked | AST | 3492 | 105 | – |
| `app/player.tsx` | 1 | tracked | AST | 66 | 2 | – |
| `app/playlist/[id].tsx` | 1 | tracked | AST | 77 | 2 | – |
| `app/playlist/_layout.tsx` | 1 | tracked | AST | 483 | 18 | – |
| `app/playlist/index.tsx` | 1 | tracked | AST | 609 | 21 | – |
| `app/profile.tsx` | 1 | tracked | AST | 69 | 2 | – |
| `app/profile/[section].tsx` | 1 | tracked | AST | 70 | 2 | – |
| `app/queue.tsx` | 1 | tracked | AST | 65 | 2 | – |
| `app/song-options.tsx` | 1 | tracked | AST | 71 | 2 | – |
| `assets/Mavrixfy.icon/Assets/foreground-tinted.svg` | 3 | tracked | text scan | 940 | 16 | – |
| `assets/Mavrixfy.icon/Assets/foreground.svg` | 3 | tracked | text scan | 3702 | 49 | – |
| `assets/Mavrixfy.icon/icon.json` | 3 | tracked | JSON parse | 1811 | 88 | – |
| `assets/branding/README.md` | 3 | tracked | text scan | 3686 | 24 | – |
| `assets/branding/launch-motion.json` | 3 | tracked | JSON parse | 236 | 14 | 4 |
| `assets/branding/mavrixfy-ai-orb.png` | 3 | tracked | binary digest | 926606 | – | – |
| `assets/branding/mavrixfy-bars.json` | 3 | tracked | JSON parse | 2279 | 13 | 4 |
| `assets/branding/mavrixfy-icon-4096.png` | 3 | tracked | binary digest | 122268 | – | – |
| `assets/branding/mavrixfy-launch-preview.gif` | 3 | tracked | binary digest | 78860 | – | – |
| `assets/branding/mavrixfy-mark.svg` | 3 | tracked | text scan | 3702 | 49 | – |
| `assets/branding/mavrixfy-play-store-512.png` | 3 | tracked | binary digest | 8483 | – | – |
| `assets/branding/mavrixfy.ico` | 3 | tracked | binary digest | 14505 | – | – |
| `assets/festival/winter-newyear-dark.webp` | 3 | local | binary digest | 16066 | – | 1 |
| `assets/images/mavrixfy_icon.png` | 3 | tracked | binary digest | 15239 | – | 2 |
| `assets/images/mavrixfy_icon.svg` | 3 | tracked | text scan | 3790 | 50 | – |
| `assets/images/mavrixfy_icon_foreground.png` | 3 | tracked | binary digest | 16223 | – | – |
| `assets/images/mavrixfy_icon_foreground.svg` | 3 | tracked | text scan | 3774 | 49 | – |
| `assets/images/mavrixfy_icon_monochrome.png` | 3 | tracked | binary digest | 13088 | – | – |
| `assets/images/mavrixfy_icon_monochrome.svg` | 3 | tracked | text scan | 3744 | 49 | – |
| `assets/images/mavrixfy_launch_background.png` | 3 | tracked | binary digest | 4496 | – | – |
| `assets/images/mavrixfy_splash.png` | 3 | tracked | binary digest | 18260 | – | – |
| `assets/images/mavrixfy_transparent_master.png` | 3 | tracked | binary digest | 207403 | – | 2 |
| `babel.config.js` | 2 | tracked | AST | 413 | 26 | – |
| `dist/_expo/static/js/android/index-cbf5198af910ab1f36b578ab284ba73d.hbc` | 8 | local | metadata only | 9513476 | – | – |
| `dist/_expo/static/js/android/index-cbf5198af910ab1f36b578ab284ba73d.hbc.map` | 8 | local | metadata only | 21159878 | – | – |
| `dist/assetmap.json` | 8 | local | metadata only | 18011 | – | – |
| `dist/assets/007cb86dac704e7477c35c94cc022d80` | 8 | local | metadata only | 207403 | – | – |
| `dist/assets/017bc6ba3fc25503e5eb5e53826d48a8` | 8 | local | metadata only | 9456 | – | – |
| `dist/assets/02bc1fa7c0313217bde2d65ccbff40c9` | 8 | local | metadata only | 167 | – | – |
| `dist/assets/069d99eb1fa6712c0b9034a58c6b57dd` | 8 | local | metadata only | 483 | – | – |
| `dist/assets/0747a1317bbe9c6fc340b889ef8ab3ae` | 8 | local | metadata only | 332 | – | – |
| `dist/assets/0a328cd9c1afd0afe8e3b1ec5165b1b4` | 8 | local | metadata only | 653 | – | – |
| `dist/assets/1190ab078c57159f4245a328118fcd9a` | 8 | local | metadata only | 201 | – | – |
| `dist/assets/137ab18bace28dd0bd83eb3b8ed2bc54` | 8 | local | metadata only | 342892 | – | – |
| `dist/assets/19eeb73b9593a38f8e9f418337fc7d10` | 8 | local | metadata only | 138 | – | – |
| `dist/assets/1f77739ca9ff2188b539c36f30ffa2be` | 8 | local | metadata only | 33736 | – | – |
| `dist/assets/20e71bdf79e3a97bf55fd9e164041578` | 8 | local | metadata only | 4752 | – | – |
| `dist/assets/286d67d3f74808a60a78d3ebf1a5fb57` | 8 | local | metadata only | 928 | – | – |
| `dist/assets/35ba0eaec5a4f5ed12ca16fabeae451d` | 8 | local | metadata only | 207 | – | – |
| `dist/assets/3b89dd103490708d19a95adcae52210e` | 8 | local | metadata only | 134040 | – | – |
| `dist/assets/3cd68ccdb8938e3711da2e8831b85493` | 8 | local | metadata only | 645 | – | – |
| `dist/assets/412dd9275b6b48ad28f5e3d81bb1f626` | 8 | local | metadata only | 465 | – | – |
| `dist/assets/4403c6117ec30c859bc95d70ce4a71d3` | 8 | local | metadata only | 258 | – | – |
| `dist/assets/4e85bc9ebe07e0340c9c4fc2f6c38908` | 8 | local | metadata only | 356840 | – | – |
| `dist/assets/51b6ad87261f18b6433ec52871ddfabc` | 8 | local | metadata only | 342408 | – | – |
| `dist/assets/6016034293c084aa0c056e83938bf1cc` | 8 | local | metadata only | 344900 | – | – |
| `dist/assets/605ed7926cf39a2ad5ec2d1f9d391d3d` | 8 | local | metadata only | 202744 | – | – |
| `dist/assets/61ca7e64b7d605716c57706cef640b9a` | 8 | local | metadata only | 220 | – | – |
| `dist/assets/64911e105054b876c62f7a6cdf8a8137` | 8 | local | metadata only | 15239 | – | – |
| `dist/assets/6e237de4f1f413afa2fcc45c77ac343a` | 8 | local | metadata only | 344072 | – | – |
| `dist/assets/6e435534bd35da5fef04168860a9b8fa` | 8 | local | metadata only | 1307660 | – | – |
| `dist/assets/737b8ee4fe5943038ed2f99cdc408acd` | 8 | local | metadata only | 161588 | – | – |
| `dist/assets/778ffc9fe8773a878e9c30a6304784de` | 8 | local | metadata only | 100 | – | – |
| `dist/assets/78c625386b4d0690b421eb0fc78f7b9c` | 8 | local | metadata only | 266 | – | – |
| `dist/assets/98a4e3d00dbf5d65da99a69b38a7def2` | 8 | local | metadata only | 307 | – | – |
| `dist/assets/9b5cb09b4e669ed0f28f3b3f2871a0a5` | 8 | local | metadata only | 312 | – | – |
| `dist/assets/a5f35888d2da465de352e0dcfaf33324` | 8 | local | metadata only | 343632 | – | – |
| `dist/assets/ab19f4cbc543357183a20571f68380a3` | 8 | local | metadata only | 364 | – | – |
| `dist/assets/aff2c65b39a296d4f7e96d0f58169170` | 8 | local | metadata only | 334 | – | – |
| `dist/assets/b06871f281fee6b241d60582ae9369b9` | 8 | local | metadata only | 165548 | – | – |
| `dist/assets/b2b293064f557c41411aac04d6f6710d` | 8 | local | metadata only | 57676 | – | – |
| `dist/assets/b4eb097d35f44ed943676fd56f6bdc51` | 8 | local | metadata only | 389724 | – | – |
| `dist/assets/c3273c9e5321f20d1e42c2efae2578c4` | 8 | local | metadata only | 728 | – | – |
| `dist/assets/c79c3606a1cf168006ad3979763c7e0c` | 8 | local | metadata only | 134 | – | – |
| `dist/assets/ca4b48e04dc1ce10bfbddb262c8b835f` | 8 | local | metadata only | 55596 | – | – |
| `dist/assets/d1ea1496f9057eb392d5bbf3732a61b7` | 8 | local | metadata only | 469 | – | – |
| `dist/assets/d84e297c3b3e49a614248143d53e40ca` | 8 | local | metadata only | 141 | – | – |
| `dist/assets/d8b800c443b8972542883e0b9de2bdc6` | 8 | local | metadata only | 188 | – | – |
| `dist/assets/d8e7601e3df962f83c62371ac14964d8` | 8 | local | metadata only | 502 | – | – |
| `dist/eas-update-metadata.json` | 8 | local | metadata only | 625 | – | – |
| `dist/metadata.json` | 8 | local | metadata only | 2901 | – | – |
| `docs/EchoMusic-playback-audit.md` | 3 | tracked | text scan | 11618 | 60 | – |
| `docs/code-quality-audit.md` | 3 | tracked | text scan | 3108 | 33 | – |
| `docs/laya-mavrixfy-audio-quality-report.md` | 3 | tracked | text scan | 15436 | 68 | – |
| `docs/standby-artwork-research.md` | 3 | tracked | text scan | 3823 | 30 | – |
| `doctor.config.js` | 2 | tracked | AST | 291 | 16 | – |
| `eas.json` | 2 | tracked | JSON parse | 5415 | 220 | – |
| `eslint.config.js` | 2 | tracked | AST | 2996 | 90 | – |
| `explain/audio-audit/application-flow.md` | 3 | tracked | text scan | 20997 | 121 | – |
| `explain/audio-audit/native-integration.md` | 3 | tracked | text scan | 28012 | 130 | – |
| `explain/audio-audit/streaming-effects.md` | 3 | tracked | text scan | 20427 | 141 | – |
| `explain/audio-device-test-matrix.md` | 3 | tracked | text scan | 37387 | 160 | – |
| `explain/audio-engine-audit.md` | 3 | tracked | text scan | 67746 | 366 | – |
| `explain/liked-songs-server-backfill.md` | 3 | tracked | text scan | 2965 | 31 | – |
| `explain/standby-production-audit.md` | 3 | tracked | text scan | 30114 | 163 | – |
| `explain/youtube-music-implementation.md` | 3 | tracked | text scan | 2293 | 37 | – |
| `expo-env.d.ts` | 2 | local | AST | 110 | 3 | – |
| `firebase.json` | 2 | tracked | JSON parse | 457 | 24 | – |
| `firestore.indexes.json` | 2 | tracked | JSON parse | 3730 | 138 | – |
| `firestore.rules` | 2 | tracked | text scan | 9003 | 242 | – |
| `functions/.nvmrc` | 2 | tracked | text scan | 8 | 2 | – |
| `functions/index.js` | 1 | tracked | AST | 5767 | 104 | – |
| `functions/package-lock.json` | 2 | tracked | JSON parse | 82301 | 2419 | – |
| `functions/package.json` | 2 | tracked | JSON parse | 206 | 13 | – |
| `google-services.json` | 2 | tracked | JSON parse | 2252 | 72 | – |
| `graphify-out/.graphify_labels.json` | 8 | local | metadata only | 3887 | – | – |
| `graphify-out/.graphify_learning.json` | 8 | local | metadata only | 6091 | – | – |
| `graphify-out/.graphify_python` | 8 | local | metadata only | 67 | – | – |
| `graphify-out/.graphify_root` | 8 | local | metadata only | 24 | – | – |
| `graphify-out/.vocab.txt` | 8 | local | metadata only | 10853 | – | – |
| `graphify-out/GRAPH_REPORT.md` | 8 | local | metadata only | 33234 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/0139090a2ff8c43c0e86c735d953069183ec2f102fa980b24d97ac52547245f4.json` | 8 | local | metadata only | 4793 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/2d5195de6954ff9f7e9b53c0d88e3981f8baab04b97e2b709c51100f38b3ea2b.json` | 8 | local | metadata only | 251 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/3df564fe10e3a94be5ac52f15ae9fea462c32e540f9c9c6609c573772429c514.json` | 8 | local | metadata only | 1650 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/3e88db06cc6b2a5c63ffb5dfe37b21d6865edfb354002a1dc328e4cb175e6571.json` | 8 | local | metadata only | 250926 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/5f6fa9524776eda1e57ea9fe6760b59fdb9e57ec562aa0040882197047d48cf3.json` | 8 | local | metadata only | 19315 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/6566f785d4ae180109e87764aef5d265771a184dfa85042560147b2bfbe07ae3.json` | 8 | local | metadata only | 7125 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/6686c6aadff0b3c27643ca73834c1117ce7c4dac7cffa1d2652798237015a030.json` | 8 | local | metadata only | 167517 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/687ce0080e3673452ce036a7c6c866aaf3fe5cd91bf29bb79a0c19e006dae5ae.json` | 8 | local | metadata only | 6354 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/69088180d0e6ed5b73627f0c2a4b23fdede4abc89643f8a77e9fb80ea79a570f.json` | 8 | local | metadata only | 121067 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/ac001c9b61cf21d3e233d9faf14509157c221653e9e7b06a86b7d89df2581cf2.json` | 8 | local | metadata only | 74 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/b3207b9d839c2a1e11d5ec75441ed0aaccac19999bcced3e2a9b1294dfde3640.json` | 8 | local | metadata only | 115933 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/ca3e9b92b44d2cf344c529a1592e4a559ae5adb3681309b6c4215f293ce333fd.json` | 8 | local | metadata only | 6402 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/cbd345c342023db3d467014fceb729856ab53cec94de71e1748b69c4a51682fd.json` | 8 | local | metadata only | 206884 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/cbf08094b8f5649c2f1bf3e159a6a28c7f02b492b305f0588e2a03bcd7a6624f.json` | 8 | local | metadata only | 195599 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/cd3c0f366c8ff500a6308bd82057b2b87cef8a7a958adaaac8e14cebc7c85824.json` | 8 | local | metadata only | 14762 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/cdc1bcaec47be551f3fed5c0dc3fe6afbb60d688e6f257d9366b6acbc5416e13.json` | 8 | local | metadata only | 21252 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/df413eef499609e9ed267d72c10657e0d03495dfb6256b99858dd4ec40b1cff2.json` | 8 | local | metadata only | 121148 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/e175ee46b959688ae7f8c527bb6a2c3dfb1b69c8fc3903c8a8e2cb7744c61bcc.json` | 8 | local | metadata only | 16574 | – | – |
| `graphify-out/cache/ast/v0.9.120-s56-gd93bdf18e146/fd035e1ae3d88b6c232a584395b9a9157c3cb16d12b61c6ac13932f8e153d724.json` | 8 | local | metadata only | 5211 | – | – |
| `graphify-out/cache/last_query_stamp` | 8 | local | metadata only | 18 | – | – |
| `graphify-out/cache/stat-index.json` | 8 | local | metadata only | 81118 | – | – |
| `graphify-out/cost.json` | 8 | local | metadata only | 217 | – | – |
| `graphify-out/graph.html` | 8 | local | metadata only | 4063315 | – | – |
| `graphify-out/graph.json` | 8 | local | metadata only | 4375354 | – | – |
| `graphify-out/manifest.json` | 8 | local | metadata only | 93144 | – | – |
| `graphify-out/memory/query_20261208_065705_7c3f24d5_audit_audio_flow__connections__ui_buttons__and_pla.md` | 8 | local | metadata only | 2269 | – | – |
| `graphify-out/reflections/LESSONS.md` | 8 | local | metadata only | 738 | – | – |
| `index.js` | 1 | tracked | AST | 1401 | 51 | – |
| `mavrixfy-release-2026.jks` | 2 | local | metadata only | 2772 | – | – |
| `mavrixfy-upload-certificate.pem` | 2 | local | metadata only | 1302 | – | – |
| `mavrixfy-upload-key.jks` | 2 | local | metadata only | 2744 | – | – |
| `metro.config.js` | 2 | tracked | AST | 2310 | 65 | – |
| `modules/mavrixfy-artwork/README.md` | 3 | tracked | text scan | 2645 | 30 | – |
| `modules/mavrixfy-artwork/expo-module.config.json` | 2 | tracked | JSON parse | 70 | 2 | – |
| `modules/mavrixfy-artwork/ios/ArtworkRenderer.swift` | 1 | tracked | text scan | 7789 | 141 | – |
| `modules/mavrixfy-artwork/ios/MavrixfyArtwork.podspec` | 2 | tracked | text scan | 624 | 17 | – |
| `modules/mavrixfy-artwork/ios/MavrixfyArtworkModule.swift` | 1 | tracked | text scan | 406 | 11 | – |
| `modules/mavrixfy-artwork/package.json` | 2 | tracked | JSON parse | 61 | 2 | – |
| `modules/mavrixfy-playback/.gitignore` | 2 | tracked | text scan | 105 | 10 | – |
| `modules/mavrixfy-playback/README.md` | 3 | tracked | text scan | 42919 | 666 | – |
| `modules/mavrixfy-playback/android/build.gradle` | 2 | tracked | text scan | 789 | 21 | – |
| `modules/mavrixfy-playback/android/src/androidTest/AndroidManifest.xml` | 2 | tracked | text scan | 228 | 5 | – |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/CarColdStartIntegrationTest.kt` | 3 | tracked | text scan | 7721 | 152 | – |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/CarMediaRepositoryTest.kt` | 3 | tracked | text scan | 8827 | 130 | – |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackBridgeBindingTest.kt` | 3 | tracked | text scan | 1517 | 44 | – |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackIntegrationTest.kt` | 3 | tracked | text scan | 19770 | 329 | – |
| `modules/mavrixfy-playback/android/src/androidTest/java/com/mavrixfy/playback/PlaybackSourceRefreshTest.kt` | 3 | tracked | text scan | 18727 | 369 | – |
| `modules/mavrixfy-playback/android/src/debug/AndroidManifest.xml` | 2 | tracked | text scan | 207 | 4 | – |
| `modules/mavrixfy-playback/android/src/debug/java/com/mavrixfy/playback/PlaybackTestActivity.kt` | 3 | tracked | text scan | 431 | 14 | – |
| `modules/mavrixfy-playback/android/src/main/AndroidManifest.xml` | 2 | tracked | text scan | 882 | 13 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/CarMediaRepository.kt` | 1 | tracked | text scan | 14505 | 253 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/MavrixfyPlaybackModule.kt` | 1 | tracked | text scan | 3204 | 71 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackBridgeBinding.kt` | 1 | tracked | text scan | 545 | 20 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackEngine.kt` | 1 | tracked | text scan | 40228 | 818 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/PlaybackService.kt` | 1 | tracked | text scan | 19258 | 304 | – |
| `modules/mavrixfy-playback/android/src/main/java/com/mavrixfy/playback/UnresolvedMediaSource.kt` | 1 | tracked | text scan | 1167 | 24 | – |
| `modules/mavrixfy-playback/android/src/main/res/values/car_config.xml` | 2 | tracked | text scan | 215 | 5 | – |
| `modules/mavrixfy-playback/expo-module.config.json` | 2 | tracked | JSON parse | 152 | 2 | – |
| `modules/mavrixfy-playback/ios/MavrixfyPlayback.podspec` | 2 | tracked | text scan | 521 | 16 | – |
| `modules/mavrixfy-playback/ios/MavrixfyPlaybackModule.swift` | 1 | tracked | text scan | 755 | 19 | – |
| `modules/mavrixfy-playback/ios/NativePlayback.swift` | 1 | tracked | text scan | 31026 | 534 | – |
| `modules/mavrixfy-playback/ios/PlaybackCommandValues.swift` | 1 | tracked | text scan | 754 | 22 | – |
| `modules/mavrixfy-playback/ios/PlaybackTimeline.swift` | 1 | tracked | text scan | 998 | 25 | – |
| `modules/mavrixfy-playback/package.json` | 2 | tracked | JSON parse | 62 | 2 | – |
| `native-doctor-report.md` | 8 | local | metadata only | 780902 | – | – |
| `outputs/DriveHome37/NightStudio/README.md` | 8 | local | metadata only | 2114 | – | – |
| `outputs/DriveHome37/NightStudio/art.cjs` | 8 | local | metadata only | 13937 | – | – |
| `outputs/DriveHome37/NightStudio/assets/06.jpg` | 8 | local | metadata only | 655943 | – | – |
| `outputs/DriveHome37/NightStudio/assets/09.jpg` | 8 | local | metadata only | 59203 | – | – |
| `outputs/DriveHome37/NightStudio/assets/10.jpg` | 8 | local | metadata only | 99290 | – | – |
| `outputs/DriveHome37/NightStudio/assets/11.jpg` | 8 | local | metadata only | 407177 | – | – |
| `outputs/DriveHome37/NightStudio/assets/12.jpg` | 8 | local | metadata only | 25125 | – | – |
| `outputs/DriveHome37/NightStudio/assets/14.jpg` | 8 | local | metadata only | 653535 | – | – |
| `outputs/DriveHome37/NightStudio/assets/16.jpg` | 8 | local | metadata only | 54068 | – | – |
| `outputs/DriveHome37/NightStudio/assets/500.ttf` | 8 | local | metadata only | 342892 | – | – |
| `outputs/DriveHome37/NightStudio/assets/600.ttf` | 8 | local | metadata only | 343632 | – | – |
| `outputs/DriveHome37/NightStudio/assets/700.ttf` | 8 | local | metadata only | 344072 | – | – |
| `outputs/DriveHome37/NightStudio/assets/800.ttf` | 8 | local | metadata only | 344900 | – | – |
| `outputs/DriveHome37/NightStudio/assets/Icons-license.txt` | 8 | local | metadata only | 1082 | – | – |
| `outputs/DriveHome37/NightStudio/assets/Ionicons.json` | 8 | local | metadata only | 36136 | – | – |
| `outputs/DriveHome37/NightStudio/assets/Ionicons.ttf` | 8 | local | metadata only | 389724 | – | – |
| `outputs/DriveHome37/NightStudio/assets/MaterialCommunityIcons.json` | 8 | local | metadata only | 217499 | – | – |
| `outputs/DriveHome37/NightStudio/assets/MaterialCommunityIcons.ttf` | 8 | local | metadata only | 1307660 | – | – |
| `outputs/DriveHome37/NightStudio/assets/OFL.txt` | 8 | local | metadata only | 4377 | – | – |
| `outputs/DriveHome37/NightStudio/assets/brand.png` | 8 | local | metadata only | 22112 | – | – |
| `outputs/DriveHome37/NightStudio/assets/fx0.wav` | 8 | local | metadata only | 269212 | – | – |
| `outputs/DriveHome37/NightStudio/assets/fx1.wav` | 8 | local | metadata only | 508074 | – | – |
| `outputs/DriveHome37/NightStudio/assets/fx2.wav` | 8 | local | metadata only | 360934 | – | – |
| `outputs/DriveHome37/NightStudio/assets/fx3.wav` | 8 | local | metadata only | 166712 | – | – |
| `outputs/DriveHome37/NightStudio/assets/fx4.wav` | 8 | local | metadata only | 326868 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mavrixfy-ai-orb.png` | 8 | local | metadata only | 926606 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mavrixfy-mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mavrixfy-play-store-512.png` | 8 | local | metadata only | 8483 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mix15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/NightStudio/assets/mix30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/NightStudio/assets/score.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/NightStudio/assets/stage.png` | 8 | local | metadata only | 2329422 | – | – |
| `outputs/DriveHome37/NightStudio/assets/vinyl.png` | 8 | local | metadata only | 4237992 | – | – |
| `outputs/DriveHome37/NightStudio/assets/voice.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/NightStudio/audio/bed15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/NightStudio/audio/bed30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/NightStudio/audio/mix15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/NightStudio/audio/mix30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/NightStudio/audio/narration.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/NightStudio/caption.cjs` | 8 | local | metadata only | 1271 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-15s-CC.mp4` | 8 | local | metadata only | 12782202 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-15s-Music.mp4` | 8 | local | metadata only | 10184747 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-15s.ass` | 8 | local | metadata only | 1241 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-15s.mp4` | 8 | local | metadata only | 10201535 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-15s.srt` | 8 | local | metadata only | 453 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-30s-CC.mp4` | 8 | local | metadata only | 23825826 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-30s-Music.mp4` | 8 | local | metadata only | 19750540 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-30s.ass` | 8 | local | metadata only | 1663 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-30s.mp4` | 8 | local | metadata only | 19760605 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-30s.srt` | 8 | local | metadata only | 730 | – | – |
| `outputs/DriveHome37/NightStudio/delivery/Mavrixfy-37-Studio-Source.zip` | 8 | local | metadata only | 44145488 | – | – |
| `outputs/DriveHome37/NightStudio/edit.cjs` | 8 | local | metadata only | 1006 | – | – |
| `outputs/DriveHome37/NightStudio/materials.cjs` | 8 | local | metadata only | 1863 | – | – |
| `outputs/DriveHome37/NightStudio/mix.cjs` | 8 | local | metadata only | 3154 | – | – |
| `outputs/DriveHome37/NightStudio/music-edit.cjs` | 8 | local | metadata only | 417 | – | – |
| `outputs/DriveHome37/NightStudio/package-lock.json` | 8 | local | metadata only | 152306 | – | – |
| `outputs/DriveHome37/NightStudio/package.json` | 8 | local | metadata only | 612 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/board.jpg` | 8 | local | metadata only | 180754 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/cc.jpg` | 8 | local | metadata only | 14478 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check235920413.wav` | 8 | local | metadata only | 28878 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check521373623.wav` | 8 | local | metadata only | 249678 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check62862991.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check635551073.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check659883516.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/check875665644.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/cut15.jpg` | 8 | local | metadata only | 152149 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/cut30.jpg` | 8 | local | metadata only | 167358 | – | – |
| `outputs/DriveHome37/NightStudio/proofs/studio.png` | 8 | local | metadata only | 275977 | – | – |
| `outputs/DriveHome37/NightStudio/render.cjs` | 8 | local | metadata only | 2838 | – | – |
| `outputs/DriveHome37/NightStudio/studio.jsx` | 8 | local | metadata only | 1727 | – | – |
| `outputs/DriveHome37/Pearl/README.md` | 8 | local | metadata only | 2314 | – | – |
| `outputs/DriveHome37/Pearl/art.cjs` | 8 | local | metadata only | 18427 | – | – |
| `outputs/DriveHome37/Pearl/assets/06.jpg` | 8 | local | metadata only | 655943 | – | – |
| `outputs/DriveHome37/Pearl/assets/09.jpg` | 8 | local | metadata only | 59203 | – | – |
| `outputs/DriveHome37/Pearl/assets/10.jpg` | 8 | local | metadata only | 99290 | – | – |
| `outputs/DriveHome37/Pearl/assets/11.jpg` | 8 | local | metadata only | 407177 | – | – |
| `outputs/DriveHome37/Pearl/assets/12.jpg` | 8 | local | metadata only | 25125 | – | – |
| `outputs/DriveHome37/Pearl/assets/14.jpg` | 8 | local | metadata only | 653535 | – | – |
| `outputs/DriveHome37/Pearl/assets/16.jpg` | 8 | local | metadata only | 54068 | – | – |
| `outputs/DriveHome37/Pearl/assets/500.ttf` | 8 | local | metadata only | 342892 | – | – |
| `outputs/DriveHome37/Pearl/assets/600.ttf` | 8 | local | metadata only | 343632 | – | – |
| `outputs/DriveHome37/Pearl/assets/700.ttf` | 8 | local | metadata only | 344072 | – | – |
| `outputs/DriveHome37/Pearl/assets/800.ttf` | 8 | local | metadata only | 344900 | – | – |
| `outputs/DriveHome37/Pearl/assets/Icons-license.txt` | 8 | local | metadata only | 1082 | – | – |
| `outputs/DriveHome37/Pearl/assets/Ionicons.json` | 8 | local | metadata only | 36136 | – | – |
| `outputs/DriveHome37/Pearl/assets/Ionicons.ttf` | 8 | local | metadata only | 389724 | – | – |
| `outputs/DriveHome37/Pearl/assets/MaterialCommunityIcons.json` | 8 | local | metadata only | 217499 | – | – |
| `outputs/DriveHome37/Pearl/assets/MaterialCommunityIcons.ttf` | 8 | local | metadata only | 1307660 | – | – |
| `outputs/DriveHome37/Pearl/assets/OFL.txt` | 8 | local | metadata only | 4377 | – | – |
| `outputs/DriveHome37/Pearl/assets/brand.png` | 8 | local | metadata only | 22112 | – | – |
| `outputs/DriveHome37/Pearl/assets/fx0.wav` | 8 | local | metadata only | 269212 | – | – |
| `outputs/DriveHome37/Pearl/assets/fx1.wav` | 8 | local | metadata only | 508074 | – | – |
| `outputs/DriveHome37/Pearl/assets/fx2.wav` | 8 | local | metadata only | 360934 | – | – |
| `outputs/DriveHome37/Pearl/assets/fx3.wav` | 8 | local | metadata only | 166712 | – | – |
| `outputs/DriveHome37/Pearl/assets/fx4.wav` | 8 | local | metadata only | 326868 | – | – |
| `outputs/DriveHome37/Pearl/assets/mavrixfy-ai-orb.png` | 8 | local | metadata only | 926606 | – | – |
| `outputs/DriveHome37/Pearl/assets/mavrixfy-mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/DriveHome37/Pearl/assets/mavrixfy-play-store-512.png` | 8 | local | metadata only | 8483 | – | – |
| `outputs/DriveHome37/Pearl/assets/mix15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/Pearl/assets/mix30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/Pearl/assets/score.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/Pearl/assets/voice.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/Pearl/audio/bed15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/Pearl/audio/bed30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/Pearl/batch.cjs` | 8 | local | metadata only | 1710 | – | – |
| `outputs/DriveHome37/Pearl/caption.cjs` | 8 | local | metadata only | 1963 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-15s-CC.mp4` | 8 | local | metadata only | 13401022 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-15s-Music.mp4` | 8 | local | metadata only | 13266150 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-15s.ass` | 8 | local | metadata only | 3153 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-15s.mp4` | 8 | local | metadata only | 13282938 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-15s.srt` | 8 | local | metadata only | 453 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-30s-CC.mp4` | 8 | local | metadata only | 25739872 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-30s-Music.mp4` | 8 | local | metadata only | 24984971 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-30s.ass` | 8 | local | metadata only | 4640 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-30s.mp4` | 8 | local | metadata only | 24995036 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-30s.srt` | 8 | local | metadata only | 730 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-Preview.jpg` | 8 | local | metadata only | 83806 | – | – |
| `outputs/DriveHome37/Pearl/delivery/Mavrixfy-37-Pearl-Source.zip` | 8 | local | metadata only | 37588849 | – | – |
| `outputs/DriveHome37/Pearl/edit.cjs` | 8 | local | metadata only | 1006 | – | – |
| `outputs/DriveHome37/Pearl/mix.cjs` | 8 | local | metadata only | 3153 | – | – |
| `outputs/DriveHome37/Pearl/music-edit.cjs` | 8 | local | metadata only | 416 | – | – |
| `outputs/DriveHome37/Pearl/package-lock.json` | 8 | local | metadata only | 152314 | – | – |
| `outputs/DriveHome37/Pearl/package.json` | 8 | local | metadata only | 522 | – | – |
| `outputs/DriveHome37/Pearl/project.cjs` | 8 | local | metadata only | 4932 | – | – |
| `outputs/DriveHome37/Pearl/proofs/board.jpg` | 8 | local | metadata only | 167671 | – | – |
| `outputs/DriveHome37/Pearl/proofs/perf.mp4` | 8 | local | metadata only | 480272 | – | – |
| `outputs/DriveHome37/Pearl/proofs/remotion.png` | 8 | local | metadata only | 331620 | – | – |
| `outputs/DriveHome37/Pearl/proofs/review15.jpg` | 8 | local | metadata only | 158899 | – | – |
| `outputs/DriveHome37/Pearl/proofs/review30.jpg` | 8 | local | metadata only | 186277 | – | – |
| `outputs/DriveHome37/Pearl/proofs/sub.jpg` | 8 | local | metadata only | 41557 | – | – |
| `outputs/DriveHome37/Pearl/proofs/sub2.jpg` | 8 | local | metadata only | 44667 | – | – |
| `outputs/DriveHome37/Pearl/render.cjs` | 8 | local | metadata only | 3073 | – | – |
| `outputs/DriveHome37/Pearl/studio.jsx` | 8 | local | metadata only | 1861 | – | – |
| `outputs/DriveHome37/README.md` | 8 | local | metadata only | 1957 | – | – |
| `outputs/DriveHome37/art.cjs` | 8 | local | metadata only | 15484 | – | – |
| `outputs/DriveHome37/assets/01.jpg` | 8 | local | metadata only | 66088 | – | – |
| `outputs/DriveHome37/assets/02.jpg` | 8 | local | metadata only | 65556 | – | – |
| `outputs/DriveHome37/assets/03.jpg` | 8 | local | metadata only | 423033 | – | – |
| `outputs/DriveHome37/assets/04.jpg` | 8 | local | metadata only | 505027 | – | – |
| `outputs/DriveHome37/assets/05.jpg` | 8 | local | metadata only | 476318 | – | – |
| `outputs/DriveHome37/assets/06.jpg` | 8 | local | metadata only | 655943 | – | – |
| `outputs/DriveHome37/assets/07.jpg` | 8 | local | metadata only | 47284 | – | – |
| `outputs/DriveHome37/assets/08.jpg` | 8 | local | metadata only | 34520 | – | – |
| `outputs/DriveHome37/assets/09.jpg` | 8 | local | metadata only | 59203 | – | – |
| `outputs/DriveHome37/assets/10.jpg` | 8 | local | metadata only | 99290 | – | – |
| `outputs/DriveHome37/assets/11.jpg` | 8 | local | metadata only | 407177 | – | – |
| `outputs/DriveHome37/assets/12.jpg` | 8 | local | metadata only | 25125 | – | – |
| `outputs/DriveHome37/assets/13.jpg` | 8 | local | metadata only | 35969 | – | – |
| `outputs/DriveHome37/assets/14.jpg` | 8 | local | metadata only | 653535 | – | – |
| `outputs/DriveHome37/assets/15.jpg` | 8 | local | metadata only | 61465 | – | – |
| `outputs/DriveHome37/assets/16.jpg` | 8 | local | metadata only | 54068 | – | – |
| `outputs/DriveHome37/assets/500.ttf` | 8 | local | metadata only | 342892 | – | – |
| `outputs/DriveHome37/assets/600.ttf` | 8 | local | metadata only | 343632 | – | – |
| `outputs/DriveHome37/assets/700.ttf` | 8 | local | metadata only | 344072 | – | – |
| `outputs/DriveHome37/assets/800.ttf` | 8 | local | metadata only | 344900 | – | – |
| `outputs/DriveHome37/assets/OFL.txt` | 8 | local | metadata only | 4377 | – | – |
| `outputs/DriveHome37/assets/fx0.wav` | 8 | local | metadata only | 269212 | – | – |
| `outputs/DriveHome37/assets/fx1.wav` | 8 | local | metadata only | 508074 | – | – |
| `outputs/DriveHome37/assets/fx2.wav` | 8 | local | metadata only | 360934 | – | – |
| `outputs/DriveHome37/assets/fx3.wav` | 8 | local | metadata only | 166712 | – | – |
| `outputs/DriveHome37/assets/fx4.wav` | 8 | local | metadata only | 326868 | – | – |
| `outputs/DriveHome37/assets/mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/DriveHome37/assets/mix15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/assets/mix30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/assets/score.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/assets/voice.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/audio/mix15.wav` | 8 | local | metadata only | 4320102 | – | – |
| `outputs/DriveHome37/audio/mix30.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/audio/music-30s-43a88f4fd65d.dat` | 8 | local | metadata only | 409930 | – | – |
| `outputs/DriveHome37/audio/music-30s-43a88f4fd65d.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/audio/music-30s-64c44235b6f4.dat` | 8 | local | metadata only | 410706 | – | – |
| `outputs/DriveHome37/audio/music-30s-64c44235b6f4.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/audio/music-30s-6db25086944e.dat` | 8 | local | metadata only | 410702 | – | – |
| `outputs/DriveHome37/audio/music-30s-6db25086944e.wav` | 8 | local | metadata only | 5760044 | – | – |
| `outputs/DriveHome37/audio/narration.mp3` | 8 | local | metadata only | 692685 | – | – |
| `outputs/DriveHome37/audio/narration.wav` | 8 | local | metadata only | 8640102 | – | – |
| `outputs/DriveHome37/caption.cjs` | 8 | local | metadata only | 1260 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-15s-CC.mp4` | 8 | local | metadata only | 14800195 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-15s.ass` | 8 | local | metadata only | 1241 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-15s.mp4` | 8 | local | metadata only | 13164173 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-15s.srt` | 8 | local | metadata only | 453 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-30s-CC.mp4` | 8 | local | metadata only | 32512534 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-30s.ass` | 8 | local | metadata only | 1663 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-30s.mp4` | 8 | local | metadata only | 28640906 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-30s.srt` | 8 | local | metadata only | 730 | – | – |
| `outputs/DriveHome37/delivery/Mavrixfy-37-Source.zip` | 8 | local | metadata only | 32204066 | – | – |
| `outputs/DriveHome37/edit.cjs` | 8 | local | metadata only | 1227 | – | – |
| `outputs/DriveHome37/mix.cjs` | 8 | local | metadata only | 3040 | – | – |
| `outputs/DriveHome37/package-lock.json` | 8 | local | metadata only | 152306 | – | – |
| `outputs/DriveHome37/package.json` | 8 | local | metadata only | 560 | – | – |
| `outputs/DriveHome37/proofs/board.jpg` | 8 | local | metadata only | 112191 | – | – |
| `outputs/DriveHome37/proofs/captions.jpg` | 8 | local | metadata only | 123482 | – | – |
| `outputs/DriveHome37/proofs/check132722181.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check13914647.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check172916873.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check231971440.wav` | 8 | local | metadata only | 28878 | – | – |
| `outputs/DriveHome37/proofs/check232885640.wav` | 8 | local | metadata only | 28878 | – | – |
| `outputs/DriveHome37/proofs/check299105648.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check407803342.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check420571364.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check549045731.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check635995811.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check65920688.wav` | 8 | local | metadata only | 249678 | – | – |
| `outputs/DriveHome37/proofs/check689954971.wav` | 8 | local | metadata only | 28878 | – | – |
| `outputs/DriveHome37/proofs/check752634511.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check854764876.wav` | 8 | local | metadata only | 28878 | – | – |
| `outputs/DriveHome37/proofs/check883912256.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check932555916.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check981577586.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/check997925676.wav` | 8 | local | metadata only | 480078 | – | – |
| `outputs/DriveHome37/proofs/covers.jpg` | 8 | local | metadata only | 221401 | – | – |
| `outputs/DriveHome37/proofs/cut15.jpg` | 8 | local | metadata only | 153609 | – | – |
| `outputs/DriveHome37/proofs/cut30.jpg` | 8 | local | metadata only | 338042 | – | – |
| `outputs/DriveHome37/proofs/orb.png` | 8 | local | metadata only | 214690 | – | – |
| `outputs/DriveHome37/proofs/studio.png` | 8 | local | metadata only | 306541 | – | – |
| `outputs/DriveHome37/render.cjs` | 8 | local | metadata only | 2572 | – | – |
| `outputs/DriveHome37/studio.jsx` | 8 | local | metadata only | 1408 | – | – |
| `outputs/Mavrixfy - Light Green Showcase.mp4` | 8 | local | metadata only | 27098087 | – | – |
| `outputs/Mavrixfy - Motion Showcase.pptx` | 8 | local | metadata only | 3629255 | – | – |
| `outputs/Mavrixfy-3.7-Motion-Plan.html` | 8 | local | metadata only | 48536 | – | – |
| `outputs/Mavrixfy-3.7-Promo-Plan.html` | 8 | local | metadata only | 346174 | – | – |
| `outputs/instagram-carousel-v2/Mavrixfy - Instagram Carousel V2.pptx` | 8 | local | metadata only | 6488614 | – | – |
| `outputs/instagram-carousel-v2/Mavrixfy V2 - All Static.zip` | 8 | local | metadata only | 2019647 | – | – |
| `outputs/instagram-carousel-v2/Mavrixfy V2 - Post Ready.zip` | 8 | local | metadata only | 1606395 | – | – |
| `outputs/instagram-carousel-v2/carousel-preview.jpg` | 8 | local | metadata only | 219801 | – | – |
| `outputs/instagram-carousel-v2/motion/04-ask-mav-wave.gif` | 8 | local | metadata only | 56450 | – | – |
| `outputs/instagram-carousel-v2/motion/04-ask-mav.mp4` | 8 | local | metadata only | 103295 | – | – |
| `outputs/instagram-carousel-v2/motion/06-standby-wave.gif` | 8 | local | metadata only | 53052 | – | – |
| `outputs/instagram-carousel-v2/motion/06-standby.mp4` | 8 | local | metadata only | 144857 | – | – |
| `outputs/instagram-carousel-v2/slides/01-discover.png` | 8 | local | metadata only | 258195 | – | – |
| `outputs/instagram-carousel-v2/slides/02-now-playing.png` | 8 | local | metadata only | 280573 | – | – |
| `outputs/instagram-carousel-v2/slides/03-synced-lyrics.png` | 8 | local | metadata only | 149298 | – | – |
| `outputs/instagram-carousel-v2/slides/04-ask-mav.png` | 8 | local | metadata only | 208185 | – | – |
| `outputs/instagram-carousel-v2/slides/05-video-backgrounds.png` | 8 | local | metadata only | 264858 | – | – |
| `outputs/instagram-carousel-v2/slides/06-standby.png` | 8 | local | metadata only | 455668 | – | – |
| `outputs/instagram-carousel-v2/slides/07-artist-mixes.png` | 8 | local | metadata only | 262653 | – | – |
| `outputs/instagram-carousel-v2/slides/08-playlist-import.png` | 8 | local | metadata only | 160663 | – | – |
| `outputs/instagram-carousel-v2/slides/09-google-play.png` | 8 | local | metadata only | 48823 | – | – |
| `outputs/instagram-carousel-v2/swipe-preview.jpg` | 8 | local | metadata only | 165473 | – | – |
| `outputs/instagram-carousel/Instagram caption.md` | 8 | local | metadata only | 496 | – | – |
| `outputs/instagram-carousel/Mavrixfy - Instagram Carousel.pptx` | 8 | local | metadata only | 10562881 | – | – |
| `outputs/instagram-carousel/Mavrixfy Instagram Slides.zip` | 8 | local | metadata only | 2564709 | – | – |
| `outputs/instagram-carousel/carousel-preview.jpg` | 8 | local | metadata only | 221815 | – | – |
| `outputs/instagram-carousel/slides/01-discover.png` | 8 | local | metadata only | 402701 | – | – |
| `outputs/instagram-carousel/slides/02-now-playing.png` | 8 | local | metadata only | 395874 | – | – |
| `outputs/instagram-carousel/slides/03-synced-lyrics.png` | 8 | local | metadata only | 145418 | – | – |
| `outputs/instagram-carousel/slides/04-ask-mav.png` | 8 | local | metadata only | 284809 | – | – |
| `outputs/instagram-carousel/slides/05-video-backgrounds.png` | 8 | local | metadata only | 261096 | – | – |
| `outputs/instagram-carousel/slides/06-standby.png` | 8 | local | metadata only | 451532 | – | – |
| `outputs/instagram-carousel/slides/07-artist-mixes.png` | 8 | local | metadata only | 412396 | – | – |
| `outputs/instagram-carousel/slides/08-equalizer-import.png` | 8 | local | metadata only | 242650 | – | – |
| `outputs/instagram-carousel/slides/09-google-play.png` | 8 | local | metadata only | 39905 | – | – |
| `outputs/marketing/mavrixfy-3.5-launch-prompt.txt` | 8 | local | metadata only | 2151 | – | – |
| `outputs/marketing/mavrixfy-3.5-launch.png` | 8 | local | metadata only | 1886034 | – | – |
| `outputs/mavrixfy-3.5-launch/build-clean-launch-story.cjs` | 8 | local | metadata only | 3726 | – | – |
| `outputs/mavrixfy-3.5-launch/build-minimal-story.cjs` | 8 | local | metadata only | 4091 | – | – |
| `outputs/mavrixfy-3.5-launch/generation-prompt-v2.md` | 8 | local | metadata only | 2808 | – | – |
| `outputs/mavrixfy-3.5-launch/generation-prompt.md` | 8 | local | metadata only | 2151 | – | – |
| `outputs/mavrixfy-3.5-launch/instagram-story-research-and-prompt.md` | 8 | local | metadata only | 8267 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-announcement-v2.png` | 8 | local | metadata only | 567135 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-announcement.png` | 8 | local | metadata only | 1589287 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-clean-launch-story.jpg` | 8 | local | metadata only | 214238 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-clean-launch-story.png` | 8 | local | metadata only | 347394 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-instagram-story-official.jpg` | 8 | local | metadata only | 583543 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-instagram-story-official.png` | 8 | local | metadata only | 2662488 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-story-real-screenshots.jpg` | 8 | local | metadata only | 276739 | – | – |
| `outputs/mavrixfy-3.5-launch/mavrixfy-3.5-story-real-screenshots.png` | 8 | local | metadata only | 500724 | – | – |
| `outputs/mavrixfy-3.7-complete-kit.zip` | 8 | local | metadata only | 16952487 | – | – |
| `outputs/mavrixfy-3.7-promo/out/mavrixfy-3.7-final-mint.mp4` | 8 | local | metadata only | 24744051 | – | – |
| `outputs/mavrixfy-3.7-promo/package-lock.json` | 8 | local | metadata only | 141518 | – | – |
| `outputs/mavrixfy-3.7-promo/package.json` | 8 | local | metadata only | 666 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/launch-motion.json` | 8 | local | metadata only | 236 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-ai-orb.png` | 8 | local | metadata only | 926606 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-bars.json` | 8 | local | metadata only | 2279 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-icon-4096.png` | 8 | local | metadata only | 122268 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-launch-preview.gif` | 8 | local | metadata only | 78860 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy-play-store-512.png` | 8 | local | metadata only | 8483 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon.png` | 8 | local | metadata only | 15239 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon.svg` | 8 | local | metadata only | 3790 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon_foreground.png` | 8 | local | metadata only | 16223 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon_foreground.svg` | 8 | local | metadata only | 3774 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon_monochrome.png` | 8 | local | metadata only | 13088 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_icon_monochrome.svg` | 8 | local | metadata only | 3744 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_splash.png` | 8 | local | metadata only | 18260 | – | – |
| `outputs/mavrixfy-3.7-promo/public/brand/mavrixfy_transparent_master.png` | 8 | local | metadata only | 207403 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/01-kesariya-arijit-singh.jpg` | 8 | local | metadata only | 66088 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/02-chaleya-arijit-singh.jpg` | 8 | local | metadata only | 65556 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/03-blinding-lights-the-weeknd.jpg` | 8 | local | metadata only | 423033 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/04-starboy-the-weeknd.jpg` | 8 | local | metadata only | 505027 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/05-levitating-dua-lipa.jpg` | 8 | local | metadata only | 476318 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/06-shape-of-you-ed-sheeran.jpg` | 8 | local | metadata only | 655943 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/07-tauba-tauba-karan-aujla.jpg` | 8 | local | metadata only | 47284 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/08-softly-karan-aujla.jpg` | 8 | local | metadata only | 34520 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/09-apna-bana-le-arijit-singh.jpg` | 8 | local | metadata only | 59203 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/10-tum-hi-ho-arijit-singh.jpg` | 8 | local | metadata only | 99290 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/11-heeriye-arijit-singh.jpg` | 8 | local | metadata only | 407177 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/12-husn-anuv-jain.jpg` | 8 | local | metadata only | 25125 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/13-lovers-diljit-dosanjh.jpg` | 8 | local | metadata only | 35969 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/14-sapphire-ed-sheeran.jpg` | 8 | local | metadata only | 653535 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/15-aaj-ki-raat-stree-2.jpg` | 8 | local | metadata only | 61465 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/16-dooriyan-dino-james.jpg` | 8 | local | metadata only | 54068 | – | – |
| `outputs/mavrixfy-3.7-promo/public/covers/manifest.json` | 8 | local | metadata only | 4413 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/ask-ai.png` | 8 | local | metadata only | 144505 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/country.png` | 8 | local | metadata only | 196935 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/equalizer.png` | 8 | local | metadata only | 117815 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/home.png` | 8 | local | metadata only | 1263670 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/player.png` | 8 | local | metadata only | 2181531 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/search.png` | 8 | local | metadata only | 865848 | – | – |
| `outputs/mavrixfy-3.7-promo/public/screens-37-clean/standby.png` | 8 | local | metadata only | 2916819 | – | – |
| `outputs/mavrixfy-3.7-promo/public/sfx/mavrixfy-3.7-pro-mix.wav` | 8 | local | metadata only | 6336078 | – | – |
| `outputs/mavrixfy-3.7-promo/scripts/build-real-sfx-mix.mjs` | 8 | local | metadata only | 15566 | – | – |
| `outputs/mavrixfy-3.7-promo/src/Root.tsx` | 8 | local | metadata only | 473 | – | – |
| `outputs/mavrixfy-3.7-promo/src/components/DeviceFrame3D.tsx` | 8 | local | metadata only | 6027 | – | – |
| `outputs/mavrixfy-3.7-promo/src/components/DirBackdrop.tsx` | 8 | local | metadata only | 992 | – | – |
| `outputs/mavrixfy-3.7-promo/src/components/FeatureLabel.tsx` | 8 | local | metadata only | 1759 | – | – |
| `outputs/mavrixfy-3.7-promo/src/components/MavrixfyLogoBars.tsx` | 8 | local | metadata only | 2502 | – | – |
| `outputs/mavrixfy-3.7-promo/src/compositions/MavrixfyDirector37.tsx` | 8 | local | metadata only | 2657 | – | – |
| `outputs/mavrixfy-3.7-promo/src/data/directorTimeline.ts` | 8 | local | metadata only | 7369 | – | – |
| `outputs/mavrixfy-3.7-promo/src/index.ts` | 8 | local | metadata only | 109 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/CameraRig.tsx` | 8 | local | metadata only | 10463 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Elements.tsx` | 8 | local | metadata only | 20263 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Field.tsx` | 8 | local | metadata only | 4777 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/MotionBlur.tsx` | 8 | local | metadata only | 5239 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Move.tsx` | 8 | local | metadata only | 7646 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Pixels.tsx` | 8 | local | metadata only | 15364 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/TextFx.tsx` | 8 | local | metadata only | 29260 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/TextPro.tsx` | 8 | local | metadata only | 12408 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Transitions.tsx` | 8 | local | metadata only | 14999 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/Type.tsx` | 8 | local | metadata only | 13960 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/curves.ts` | 8 | local | metadata only | 4398 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/flow.ts` | 8 | local | metadata only | 4517 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/index.ts` | 8 | local | metadata only | 398 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/keyed.ts` | 8 | local | metadata only | 2087 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/theme.ts` | 8 | local | metadata only | 595 | – | – |
| `outputs/mavrixfy-3.7-promo/src/motion-pro/timeline.ts` | 8 | local | metadata only | 2860 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirAiScene.tsx` | 8 | local | metadata only | 4943 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirDataScene.tsx` | 8 | local | metadata only | 4914 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirEndScene.tsx` | 8 | local | metadata only | 5111 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirHomeScene.tsx` | 8 | local | metadata only | 5071 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirHookScene.tsx` | 8 | local | metadata only | 5350 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirPlayerScene.tsx` | 8 | local | metadata only | 4602 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirSearchScene.tsx` | 8 | local | metadata only | 4999 | – | – |
| `outputs/mavrixfy-3.7-promo/src/scenes/director/DirStandByScene.tsx` | 8 | local | metadata only | 3191 | – | – |
| `outputs/mavrixfy-3.7-promo/src/theme/mavrixfyTokens.ts` | 8 | local | metadata only | 3366 | – | – |
| `outputs/mavrixfy-3.7-promo/tsconfig.json` | 8 | local | metadata only | 346 | – | – |
| `outputs/player-transition-source.zip` | 8 | local | metadata only | 252518 | – | – |
| `outputs/playstore-carousel-instagram/Mavrixfy Play Store Carousel - Instagram 4x5.zip` | 8 | local | metadata only | 3893092 | – | – |
| `outputs/playstore-carousel-instagram/instagram-preview.jpg` | 8 | local | metadata only | 192089 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-01.png` | 8 | local | metadata only | 661757 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-02.png` | 8 | local | metadata only | 723333 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-03.png` | 8 | local | metadata only | 257223 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-04.png` | 8 | local | metadata only | 474702 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-05.png` | 8 | local | metadata only | 429301 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-06.png` | 8 | local | metadata only | 371509 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-07.png` | 8 | local | metadata only | 689605 | – | – |
| `outputs/playstore-carousel-instagram/slides/instagram-slide-08.png` | 8 | local | metadata only | 402720 | – | – |
| `outputs/playstore-carousel/00_panoramic_preview.jpg` | 8 | local | metadata only | 1769804 | – | – |
| `outputs/playstore-carousel/feature_graphic_1024x500.jpg` | 8 | local | metadata only | 272104 | – | – |
| `outputs/playstore-carousel/feature_graphic_1024x500.png` | 8 | local | metadata only | 268534 | – | – |
| `outputs/playstore-carousel/playstore_slide_01.jpg` | 8 | local | metadata only | 2407056 | – | – |
| `outputs/playstore-carousel/playstore_slide_01.png` | 8 | local | metadata only | 3507212 | – | – |
| `outputs/playstore-carousel/playstore_slide_02.jpg` | 8 | local | metadata only | 2464767 | – | – |
| `outputs/playstore-carousel/playstore_slide_02.png` | 8 | local | metadata only | 3926804 | – | – |
| `outputs/playstore-carousel/playstore_slide_03.jpg` | 8 | local | metadata only | 1340652 | – | – |
| `outputs/playstore-carousel/playstore_slide_03.png` | 8 | local | metadata only | 1141203 | – | – |
| `outputs/playstore-carousel/playstore_slide_04.jpg` | 8 | local | metadata only | 1688213 | – | – |
| `outputs/playstore-carousel/playstore_slide_04.png` | 8 | local | metadata only | 1963428 | – | – |
| `outputs/playstore-carousel/playstore_slide_05.jpg` | 8 | local | metadata only | 2133601 | – | – |
| `outputs/playstore-carousel/playstore_slide_05.png` | 8 | local | metadata only | 2926973 | – | – |
| `outputs/playstore-carousel/playstore_slide_06.jpg` | 8 | local | metadata only | 1369695 | – | – |
| `outputs/playstore-carousel/playstore_slide_06.png` | 8 | local | metadata only | 2043456 | – | – |
| `outputs/playstore-carousel/playstore_slide_07.jpg` | 8 | local | metadata only | 2200138 | – | – |
| `outputs/playstore-carousel/playstore_slide_07.png` | 8 | local | metadata only | 3687221 | – | – |
| `outputs/playstore-carousel/playstore_slide_08.jpg` | 8 | local | metadata only | 1464507 | – | – |
| `outputs/playstore-carousel/playstore_slide_08.png` | 8 | local | metadata only | 1595416 | – | – |
| `outputs/playstore-carousel/standby_new_framed.png` | 8 | local | metadata only | 3676462 | – | – |
| `outputs/promo-assets/brand/launch-motion.json` | 8 | local | metadata only | 236 | – | – |
| `outputs/promo-assets/brand/mavrixfy-ai-orb.png` | 8 | local | metadata only | 926606 | – | – |
| `outputs/promo-assets/brand/mavrixfy-bars.json` | 8 | local | metadata only | 2279 | – | – |
| `outputs/promo-assets/brand/mavrixfy-icon-4096.png` | 8 | local | metadata only | 122268 | – | – |
| `outputs/promo-assets/brand/mavrixfy-launch-preview.gif` | 8 | local | metadata only | 78860 | – | – |
| `outputs/promo-assets/brand/mavrixfy-mark.svg` | 8 | local | metadata only | 3702 | – | – |
| `outputs/promo-assets/brand/mavrixfy-play-store-512.png` | 8 | local | metadata only | 8483 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon.png` | 8 | local | metadata only | 15239 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon.svg` | 8 | local | metadata only | 3790 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon_foreground.png` | 8 | local | metadata only | 16223 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon_foreground.svg` | 8 | local | metadata only | 3774 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon_monochrome.png` | 8 | local | metadata only | 13088 | – | – |
| `outputs/promo-assets/brand/mavrixfy_icon_monochrome.svg` | 8 | local | metadata only | 3744 | – | – |
| `outputs/promo-assets/brand/mavrixfy_splash.png` | 8 | local | metadata only | 18260 | – | – |
| `outputs/promo-assets/brand/mavrixfy_transparent_master.png` | 8 | local | metadata only | 207403 | – | – |
| `outputs/promo-assets/covers/01-kesariya-arijit-singh.jpg` | 8 | local | metadata only | 66088 | – | – |
| `outputs/promo-assets/covers/02-chaleya-arijit-singh.jpg` | 8 | local | metadata only | 65556 | – | – |
| `outputs/promo-assets/covers/03-blinding-lights-the-weeknd.jpg` | 8 | local | metadata only | 423033 | – | – |
| `outputs/promo-assets/covers/04-starboy-the-weeknd.jpg` | 8 | local | metadata only | 505027 | – | – |
| `outputs/promo-assets/covers/05-levitating-dua-lipa.jpg` | 8 | local | metadata only | 476318 | – | – |
| `outputs/promo-assets/covers/06-shape-of-you-ed-sheeran.jpg` | 8 | local | metadata only | 655943 | – | – |
| `outputs/promo-assets/covers/07-tauba-tauba-karan-aujla.jpg` | 8 | local | metadata only | 47284 | – | – |
| `outputs/promo-assets/covers/08-softly-karan-aujla.jpg` | 8 | local | metadata only | 34520 | – | – |
| `outputs/promo-assets/covers/09-apna-bana-le-arijit-singh.jpg` | 8 | local | metadata only | 59203 | – | – |
| `outputs/promo-assets/covers/10-tum-hi-ho-arijit-singh.jpg` | 8 | local | metadata only | 99290 | – | – |
| `outputs/promo-assets/covers/11-heeriye-arijit-singh.jpg` | 8 | local | metadata only | 407177 | – | – |
| `outputs/promo-assets/covers/12-husn-anuv-jain.jpg` | 8 | local | metadata only | 25125 | – | – |
| `outputs/promo-assets/covers/13-lovers-diljit-dosanjh.jpg` | 8 | local | metadata only | 35969 | – | – |
| `outputs/promo-assets/covers/14-sapphire-ed-sheeran.jpg` | 8 | local | metadata only | 653535 | – | – |
| `outputs/promo-assets/covers/15-aaj-ki-raat-stree-2.jpg` | 8 | local | metadata only | 61465 | – | – |
| `outputs/promo-assets/covers/16-dooriyan-dino-james.jpg` | 8 | local | metadata only | 54068 | – | – |
| `outputs/promo-assets/covers/manifest.json` | 8 | local | metadata only | 4413 | – | – |
| `outputs/spotify-colors/GradientView.evidence.json` | 8 | local | metadata only | 6572 | – | – |
| `outputs/spotify-colors/PlayerActivity.evidence.json` | 8 | local | metadata only | 7468 | – | – |
| `outputs/spotify-colors/REPORT.md` | 8 | local | metadata only | 10003 | – | – |
| `outputs/spotify-colors/activity-create.evidence.json` | 8 | local | metadata only | 10052 | – | – |
| `outputs/spotify-colors/artwork-transform.evidence.json` | 8 | local | metadata only | 6216 | – | – |
| `outputs/spotify-colors/background-callback.evidence.json` | 8 | local | metadata only | 6127 | – | – |
| `outputs/spotify-colors/background-delivery.evidence.json` | 8 | local | metadata only | 14137 | – | – |
| `outputs/spotify-colors/background-draw.evidence.json` | 8 | local | metadata only | 9110 | – | – |
| `outputs/spotify-colors/background-drawable.evidence.json` | 8 | local | metadata only | 9249 | – | – |
| `outputs/spotify-colors/background-transition.evidence.json` | 8 | local | metadata only | 8992 | – | – |
| `outputs/spotify-colors/classes.evidence.json` | 8 | local | metadata only | 132363 | – | – |
| `outputs/spotify-colors/evidence-index.json` | 8 | local | metadata only | 7175 | – | – |
| `outputs/spotify-colors/fragment-constructor.evidence.json` | 8 | local | metadata only | 46471 | – | – |
| `outputs/spotify-colors/fragment-p.complete.evidence.json` | 8 | local | metadata only | 64477 | – | – |
| `outputs/spotify-colors/fragment-p.evidence.json` | 8 | local | metadata only | 6662 | – | – |
| `outputs/spotify-colors/fragment-view.evidence.json` | 8 | local | metadata only | 74468 | – | – |
| `outputs/spotify-colors/gradient-constructor.evidence.json` | 8 | local | metadata only | 9496 | – | – |
| `outputs/spotify-colors/package.evidence.json` | 8 | local | metadata only | 118344 | – | – |
| `outputs/spotify-colors/player-bind.evidence.json` | 8 | local | metadata only | 19747 | – | – |
| `outputs/spotify-colors/player-constructor.evidence.json` | 8 | local | metadata only | 19492 | – | – |
| `outputs/spotify-colors/player-content.evidence.json` | 8 | local | metadata only | 22773 | – | – |
| `outputs/spotify-colors/player-update.evidence.json` | 8 | local | metadata only | 18096 | – | – |
| `outputs/spotify-colors/transform-bitmap.evidence.json` | 8 | local | metadata only | 24223 | – | – |
| `outputs/spotify-colors/transform-defaults.evidence.json` | 8 | local | metadata only | 6329 | – | – |
| `package-lock.json` | 2 | tracked | JSON parse | 733157 | 19991 | – |
| `package.json` | 2 | tracked | JSON parse | 6099 | 174 | – |
| `patches/@gorhom+bottom-sheet+5.2.14.patch` | 2 | tracked | text scan | 70685 | 1351 | – |
| `patches/expo-audio+58.0.12.patch` | 2 | tracked | text scan | 3231 | 64 | – |
| `patches/expo-screen-orientation+58.0.4.patch` | 2 | tracked | text scan | 1290 | 23 | – |
| `patches/expo-video+58.0.14.patch` | 2 | tracked | text scan | 12539 | 268 | – |
| `patches/react-native-draggable-flatlist+4.0.3.patch` | 2 | tracked | text scan | 227910 | 1031 | – |
| `patches/react-native-image-colors+2.7.0.patch` | 2 | tracked | text scan | 1278 | 29 | – |
| `plugins/withAndroidAuto.js` | 2 | tracked | AST | 2803 | 47 | 1 |
| `plugins/withOptionalHardware.js` | 2 | tracked | AST | 1133 | 33 | – |
| `plugins/withPlaybackBuild.js` | 2 | tracked | AST | 3869 | 78 | – |
| `scripts/admob-ads.regression.test.cjs` | 3 | tracked | AST | 15684 | 383 | – |
| `scripts/ambient-video.regression.test.cjs` | 3 | tracked | AST | 29872 | 449 | – |
| `scripts/analytics-key-events.regression.test.cjs` | 3 | local | AST | 3185 | 84 | – |
| `scripts/android-auto.regression.test.cjs` | 3 | tracked | AST | 7643 | 168 | – |
| `scripts/android-performance.ps1` | 3 | tracked | text scan | 4906 | 75 | – |
| `scripts/app-showcase.regression.test.cjs` | 3 | tracked | AST | 5853 | 158 | – |
| `scripts/appearance-test-mocks.cjs` | 3 | tracked | AST | 1080 | 38 | 16 |
| `scripts/appearance.regression.test.cjs` | 3 | tracked | AST | 1334 | 29 | – |
| `scripts/audio-app-flow.regression.test.cjs` | 3 | tracked | AST | 59399 | 1138 | – |
| `scripts/audio-details-history.regression.test.cjs` | 3 | tracked | AST | 3118 | 45 | – |
| `scripts/audio-engine-audit.regression.test.cjs` | 3 | tracked | AST | 10116 | 244 | – |
| `scripts/audio-progress.regression.test.cjs` | 3 | tracked | AST | 8657 | 155 | – |
| `scripts/audio-seek.regression.test.cjs` | 3 | tracked | AST | 5548 | 111 | – |
| `scripts/audio-source-quality.regression.test.cjs` | 3 | tracked | AST | 11992 | 195 | – |
| `scripts/audio-transition.regression.test.cjs` | 3 | tracked | AST | 4584 | 69 | – |
| `scripts/backfill-liked-youtube.mjs` | 3 | tracked | AST | 7728 | 126 | – |
| `scripts/background-animation.regression.test.cjs` | 3 | tracked | AST | 5082 | 77 | – |
| `scripts/bottom-sheet-shared-value.regression.test.cjs` | 3 | tracked | AST | 3186 | 65 | – |
| `scripts/build-youtube-po-token.mjs` | 3 | tracked | AST | 863 | 9 | – |
| `scripts/build-yuma-lyrics.cjs` | 3 | tracked | AST | 1437 | 18 | – |
| `scripts/deploy-app-showcase-firestore.cjs` | 3 | tracked | AST | 10992 | 260 | – |
| `scripts/download-audio.regression.test.cjs` | 3 | tracked | AST | 28781 | 519 | – |
| `scripts/equalizer.regression.test.cjs` | 3 | tracked | AST | 7549 | 110 | – |
| `scripts/expo-audio-resume.regression.test.cjs` | 3 | tracked | AST | 11828 | 230 | – |
| `scripts/expo-audio-startup.regression.test.cjs` | 3 | tracked | AST | 2653 | 55 | – |
| `scripts/expo-playlist-flow.regression.test.cjs` | 3 | tracked | AST | 10591 | 143 | – |
| `scripts/festival-theme.regression.test.cjs` | 3 | local | AST | 11074 | 290 | – |
| `scripts/firebase-auth.regression.test.cjs` | 3 | tracked | AST | 13299 | 264 | – |
| `scripts/fixtures/legacy-audio-renderer.txt` | 3 | tracked | text scan | 38837 | 1028 | – |
| `scripts/generate-app-icons.cjs` | 3 | tracked | AST | 6640 | 117 | – |
| `scripts/generate-launch-preview.cjs` | 3 | tracked | AST | 3620 | 55 | – |
| `scripts/helpers/audio-player-fixture.cjs` | 3 | tracked | AST | 6550 | 168 | 9 |
| `scripts/helpers/audio-timeline-fixture.cjs` | 3 | tracked | AST | 421 | 9 | 9 |
| `scripts/helpers/equalizer-dsp-fixture.ts` | 3 | tracked | AST | 2606 | 59 | – |
| `scripts/helpers/expo-player-fixture.cjs` | 3 | tracked | AST | 3191 | 51 | 4 |
| `scripts/helpers/liked-backfill.cjs` | 3 | tracked | AST | 5369 | 85 | 2 |
| `scripts/helpers/load-ts-module.cjs` | 3 | tracked | AST | 3292 | 109 | 22 |
| `scripts/helpers/youtube-artists-fixture.cjs` | 3 | tracked | AST | 438 | 10 | 5 |
| `scripts/helpers/youtube-artwork-fixture.cjs` | 3 | tracked | AST | 436 | 9 | 6 |
| `scripts/helpers/youtube-node-transport.mjs` | 3 | tracked | AST | 3330 | 39 | 1 |
| `scripts/helpers/youtube-page-attestation.mjs` | 3 | tracked | AST | 3507 | 71 | 2 |
| `scripts/helpers/youtube-video-fixture.cjs` | 3 | tracked | AST | 421 | 9 | 2 |
| `scripts/hf-space/__pycache__/app.cpython-312.pyc` | 3 | local | binary digest | 13727 | – | – |
| `scripts/hf-space/app.py` | 3 | tracked | text scan | 10200 | 248 | – |
| `scripts/hf-space/requirements.txt` | 3 | tracked | text scan | 38 | 3 | – |
| `scripts/home-announcement.regression.test.cjs` | 3 | tracked | AST | 8280 | 168 | – |
| `scripts/home-artists.regression.test.cjs` | 3 | tracked | AST | 3067 | 61 | – |
| `scripts/home-cache.regression.test.cjs` | 3 | tracked | AST | 2363 | 35 | – |
| `scripts/home-feed.regression.test.cjs` | 3 | tracked | AST | 18582 | 319 | – |
| `scripts/home-header-scroll.regression.test.cjs` | 3 | tracked | AST | 26162 | 476 | – |
| `scripts/home-layout.regression.test.cjs` | 3 | tracked | AST | 9976 | 140 | – |
| `scripts/home-startup.regression.test.cjs` | 3 | tracked | AST | 4481 | 79 | – |
| `scripts/ios-playback-command-values.test.swift` | 3 | tracked | text scan | 1558 | 36 | – |
| `scripts/ios-playback-engine.test.swift` | 3 | tracked | text scan | 8458 | 147 | – |
| `scripts/ios-playback-timeline.test.swift` | 3 | tracked | text scan | 4098 | 82 | – |
| `scripts/launch-splash.regression.test.cjs` | 3 | tracked | AST | 27494 | 498 | – |
| `scripts/light-ambient.regression.test.cjs` | 3 | tracked | AST | 16674 | 429 | – |
| `scripts/liked-migration.regression.test.cjs` | 3 | tracked | AST | 16844 | 192 | – |
| `scripts/low-end-performance.regression.test.cjs` | 3 | tracked | AST | 28851 | 511 | – |
| `scripts/lyrics-header.regression.test.cjs` | 3 | tracked | AST | 3278 | 64 | – |
| `scripts/lyrics-service.regression.test.cjs` | 3 | tracked | AST | 17446 | 334 | – |
| `scripts/mav-taste.firestore.test.cjs` | 3 | tracked | AST | 2347 | 39 | – |
| `scripts/media-playback.regression.test.cjs` | 3 | tracked | AST | 28747 | 682 | – |
| `scripts/music-assistant.regression.test.cjs` | 3 | tracked | AST | 51671 | 1035 | – |
| `scripts/music-browser/charts.test.mjs` | 3 | tracked | AST | 2113 | 42 | – |
| `scripts/music-browser/package-lock.json` | 3 | tracked | JSON parse | 652 | 26 | – |
| `scripts/music-browser/package.json` | 3 | tracked | JSON parse | 108 | 1 | – |
| `scripts/music-browser/search.mjs` | 3 | tracked | AST | 4888 | 88 | 1 |
| `scripts/music-browser/server.mjs` | 3 | tracked | AST | 1241 | 25 | 1 |
| `scripts/native-artwork-renderer.test.swift` | 3 | tracked | text scan | 4742 | 84 | – |
| `scripts/native-artwork.regression.test.cjs` | 3 | tracked | AST | 4223 | 78 | – |
| `scripts/native-playback.regression.test.cjs` | 3 | tracked | AST | 15303 | 257 | – |
| `scripts/native-runtime.regression.test.cjs` | 3 | tracked | AST | 1106 | 16 | – |
| `scripts/network-state.regression.test.cjs` | 3 | tracked | AST | 2732 | 63 | – |
| `scripts/next-track-preload.regression.test.cjs` | 3 | tracked | AST | 6757 | 115 | – |
| `scripts/offline-license.regression.test.cjs` | 3 | tracked | AST | 4708 | 85 | – |
| `scripts/performance.regression.test.cjs` | 3 | tracked | AST | 35945 | 556 | – |
| `scripts/player-carousel.regression.test.cjs` | 3 | tracked | AST | 2686 | 66 | – |
| `scripts/player-navigation.regression.test.cjs` | 3 | tracked | AST | 8629 | 188 | – |
| `scripts/player-opening.regression.test.cjs` | 3 | tracked | AST | 27262 | 568 | – |
| `scripts/player-restore.regression.test.cjs` | 3 | tracked | AST | 6316 | 115 | – |
| `scripts/player-tools.regression.test.cjs` | 3 | tracked | AST | 10490 | 174 | – |
| `scripts/preferred-jiosaavn.regression.test.cjs` | 3 | tracked | AST | 9423 | 155 | – |
| `scripts/preview-yuma-lyrics.cjs` | 3 | tracked | AST | 3569 | 54 | – |
| `scripts/provider-toggles.regression.test.cjs` | 3 | tracked | AST | 4052 | 66 | – |
| `scripts/quality-change.regression.test.cjs` | 3 | tracked | AST | 11197 | 227 | – |
| `scripts/queue-autoscroll.regression.test.cjs` | 3 | tracked | AST | 7484 | 165 | – |
| `scripts/queue-drag-runtime.regression.test.cjs` | 3 | tracked | AST | 4313 | 89 | – |
| `scripts/queue-drag.regression.test.cjs` | 3 | tracked | AST | 5497 | 123 | – |
| `scripts/queue-mutation.regression.test.cjs` | 3 | tracked | AST | 3493 | 102 | – |
| `scripts/queue-reorder.regression.test.cjs` | 3 | tracked | AST | 15061 | 338 | – |
| `scripts/queue-sheet.regression.test.cjs` | 3 | tracked | AST | 19413 | 429 | – |
| `scripts/rate-limiter.regression.test.cjs` | 3 | tracked | AST | 3652 | 69 | – |
| `scripts/reanimated-dependencies.regression.test.cjs` | 3 | tracked | AST | 3573 | 75 | – |
| `scripts/recommendation-policy.regression.test.cjs` | 3 | tracked | AST | 9526 | 152 | – |
| `scripts/remote-config.regression.test.cjs` | 3 | tracked | AST | 2552 | 49 | – |
| `scripts/search-catalog.regression.test.cjs` | 3 | tracked | AST | 24335 | 358 | – |
| `scripts/shared-tab-header.regression.test.cjs` | 3 | tracked | AST | 4347 | 109 | – |
| `scripts/simplify-liked-song-fields.mjs` | 3 | tracked | AST | 6286 | 110 | – |
| `scripts/sleep-timer.regression.test.cjs` | 3 | tracked | AST | 11383 | 253 | – |
| `scripts/song-import.regression.test.cjs` | 3 | tracked | AST | 9117 | 129 | – |
| `scripts/standby-lifecycle.regression.test.cjs` | 3 | tracked | AST | 19083 | 436 | – |
| `scripts/standby-overlay.regression.test.cjs` | 3 | tracked | AST | 17908 | 281 | – |
| `scripts/startup-native-compat.regression.test.cjs` | 3 | tracked | AST | 3771 | 77 | – |
| `scripts/streaming-quality.regression.test.cjs` | 3 | tracked | AST | 12496 | 224 | – |
| `scripts/switch-festival.ts` | 3 | tracked | AST | 7713 | 182 | – |
| `scripts/test-ios-playback-engine.sh` | 3 | tracked | text scan | 1290 | 29 | – |
| `scripts/vercel-ai/.env` | 3 | local | text scan | 70 | 2 | – |
| `scripts/vercel-ai/api/chat.mjs` | 3 | tracked | AST | 11531 | 267 | 2 |
| `scripts/vercel-ai/lib/indiaCharts.mjs` | 3 | tracked | AST | 5382 | 101 | 2 |
| `scripts/vercel-ai/lib/indiaIntent.d.mts` | 3 | tracked | text scan | 95 | 2 | – |
| `scripts/vercel-ai/lib/indiaIntent.mjs` | 3 | tracked | AST | 1347 | 19 | 2 |
| `scripts/vercel-ai/lib/liveMusic.mjs` | 3 | tracked | AST | 14199 | 244 | 4 |
| `scripts/vercel-ai/local-server.mjs` | 3 | tracked | AST | 2533 | 88 | – |
| `scripts/vercel-ai/vercel.json` | 3 | tracked | JSON parse | 131 | 9 | – |
| `scripts/verify-ios-config.ps1` | 3 | tracked | text scan | 8666 | 224 | – |
| `scripts/youtube-artists.regression.test.cjs` | 3 | tracked | AST | 6551 | 105 | – |
| `scripts/youtube-artwork.regression.test.cjs` | 3 | tracked | AST | 11541 | 182 | – |
| `scripts/youtube-home.regression.test.cjs` | 3 | tracked | AST | 7591 | 157 | – |
| `scripts/youtube-jiosaavn-fallback.regression.test.cjs` | 3 | tracked | AST | 37700 | 907 | – |
| `scripts/youtube-music.regression.test.cjs` | 3 | tracked | AST | 26276 | 455 | – |
| `scripts/youtube-po-token-browser.mjs` | 3 | tracked | AST | 4125 | 70 | – |
| `scripts/youtube-po-token.regression.test.cjs` | 3 | tracked | AST | 15605 | 339 | – |
| `scripts/youtube-transport.regression.test.cjs` | 3 | tracked | AST | 51023 | 806 | – |
| `scripts/yuma-lyrics.regression.test.cjs` | 3 | tracked | AST | 3320 | 68 | – |
| `src/.native-doctor/graph.json` | 2 | local | JSON parse | 255632 | 9852 | – |
| `src/.native-doctor/index.json` | 2 | local | JSON parse | 164336 | 6054 | – |
| `src/.native-doctor/memory.json` | 2 | local | JSON parse | 256932 | 5714 | – |
| `src/components/ActionCircleButton.tsx` | 1 | tracked | AST | 2724 | 99 | 2 |
| `src/components/ActionPlayButton.tsx` | 1 | tracked | AST | 2204 | 84 | 1 |
| `src/components/AdMobBanner.tsx` | 1 | tracked | AST | 5968 | 191 | 8 |
| `src/components/AdMobNativeVideo.tsx` | 1 | tracked | AST | 11325 | 382 | 4 |
| `src/components/AddSongsModal.tsx` | 1 | tracked | AST | 12800 | 446 | 1 |
| `src/components/AppShowcaseModal.tsx` | 1 | tracked | AST | 7478 | 266 | 1 |
| `src/components/AppTopHeader.tsx` | 1 | tracked | AST | 9822 | 357 | 9 |
| `src/components/CollectionActionRow.tsx` | 1 | tracked | AST | 3279 | 94 | 3 |
| `src/components/CollectionHero.tsx` | 1 | tracked | AST | 5214 | 189 | 2 |
| `src/components/ContentCountryPicker.tsx` | 1 | tracked | AST | 8911 | 318 | 1 |
| `src/components/CountryBadge.tsx` | 1 | tracked | AST | 2153 | 80 | 2 |
| `src/components/DownloadButton.tsx` | 1 | tracked | AST | 6691 | 219 | 2 |
| `src/components/DownloadCollectionButton.tsx` | 1 | tracked | AST | 13641 | 384 | 2 |
| `src/components/EqualizerBars.tsx` | 1 | tracked | AST | 3387 | 142 | 2 |
| `src/components/ErrorBoundary.tsx` | 1 | tracked | AST | 1731 | 55 | 1 |
| `src/components/ErrorFallback.tsx` | 1 | tracked | AST | 6937 | 281 | 1 |
| `src/components/FullscreenKaraokeModal.tsx` | 1 | tracked | AST | 9009 | 252 | 2 |
| `src/components/KaraokeLyricsView.tsx` | 1 | tracked | AST | 2839 | 54 | 1 |
| `src/components/LiquidGlassChip.tsx` | 1 | tracked | AST | 2680 | 105 | 5 |
| `src/components/LiquidGlassView.tsx` | 1 | tracked | AST | 2482 | 92 | 16 |
| `src/components/MusicArtwork.tsx` | 1 | tracked | AST | 3233 | 50 | 18 |
| `src/components/MusicLanguagePicker.tsx` | 1 | tracked | AST | 2609 | 87 | 1 |
| `src/components/NativeStackHeader.tsx` | 1 | tracked | AST | 1857 | 57 | 4 |
| `src/components/OfficialNavIcons.tsx` | 1 | tracked | AST | 4033 | 127 | 4 |
| `src/components/OfflineBanner.tsx` | 1 | tracked | AST | 2157 | 70 | 5 |
| `src/components/OfflineScreen.tsx` | 1 | tracked | AST | 4548 | 162 | 2 |
| `src/components/PingPongScroll.tsx` | 1 | tracked | AST | 9757 | 348 | 2 |
| `src/components/PlayerSlider.tsx` | 1 | tracked | AST | 10300 | 297 | 3 |
| `src/components/QueueBottomSheet.tsx` | 1 | tracked | AST | 21109 | 580 | 2 |
| `src/components/RatingPromptModal.tsx` | 1 | tracked | AST | 2913 | 94 | 1 |
| `src/components/SearchHeaderField.tsx` | 1 | tracked | AST | 4497 | 173 | 7 |
| `src/components/ShareModal.tsx` | 1 | tracked | AST | 8036 | 267 | 1 |
| `src/components/SongRow.tsx` | 1 | tracked | AST | 11504 | 402 | 8 |
| `src/components/SongRowSkeleton.tsx` | 1 | tracked | AST | 3034 | 112 | 4 |
| `src/components/karaokeLyricsUtils.ts` | 1 | tracked | AST | 59 | 2 | 2 |
| `src/components/navigation/CircularNavButton.tsx` | 1 | tracked | AST | 6111 | 232 | 4 |
| `src/components/navigation/StandardTopHeader.tsx` | 1 | tracked | AST | 3213 | 129 | 1 |
| `src/components/share/SpotifyPosterCard.tsx` | 1 | tracked | AST | 4374 | 127 | 1 |
| `src/components/share/SpotifyShareActions.tsx` | 1 | tracked | AST | 3463 | 109 | 1 |
| `src/components/share/shareModalStyles.ts` | 1 | tracked | AST | 6620 | 278 | 3 |
| `src/components/styles/karaokeLyricsStyles.ts` | 1 | tracked | AST | 3756 | 172 | 3 |
| `src/components/styles/queueBottomSheetStyles.ts` | 1 | tracked | AST | 5744 | 263 | 1 |
| `src/components/yumaLyrics/LICENSE` | 3 | tracked | text scan | 35823 | 675 | – |
| `src/components/yumaLyrics/LyricsTrackHeader.tsx` | 1 | tracked | AST | 3876 | 80 | 1 |
| `src/components/yumaLyrics/README.md` | 3 | tracked | text scan | 3390 | 20 | – |
| `src/components/yumaLyrics/YumaKaraokeView.tsx` | 1 | tracked | AST | 682 | 12 | 3 |
| `src/components/yumaLyrics/YumaLyricsSurface.tsx` | 1 | tracked | AST | 2605 | 51 | 1 |
| `src/components/yumaLyrics/YumaLyricsSurface.web.tsx` | 1 | tracked | AST | 2156 | 39 | 1 |
| `src/components/yumaLyrics/engine/BetterLyricsPanel.tsx` | 3 | tracked | AST | 23279 | 673 | 1 |
| `src/components/yumaLyrics/engine/Manrope-OFL.txt` | 3 | tracked | text scan | 4387 | 94 | – |
| `src/components/yumaLyrics/engine/Manrope.ttf` | 3 | tracked | binary digest | 164700 | – | – |
| `src/components/yumaLyrics/engine/entry.tsx` | 3 | tracked | AST | 2205 | 58 | – |
| `src/components/yumaLyrics/engine/lyrics.css` | 3 | tracked | text scan | 6035 | 14 | – |
| `src/components/yumaLyrics/engine/lyricsClock.ts` | 3 | tracked | AST | 526 | 11 | 1 |
| `src/components/yumaLyrics/engine/lyricsTypes.ts` | 3 | tracked | AST | 818 | 35 | – |
| `src/components/yumaLyrics/engine/useBetterLyricsEngine.ts` | 3 | tracked | AST | 12455 | 388 | 1 |
| `src/components/yumaLyrics/engine/yumaLyricsMath.ts` | 3 | tracked | AST | 15446 | 543 | 2 |
| `src/components/yumaLyrics/lyricsDocument.ts` | 1 | tracked | AST | 1508 | 30 | 3 |
| `src/components/yumaLyrics/renderer.generated.ts` | 8 | tracked | AST | 473629 | 3 | 2 |
| `src/components/yumaLyrics/useSongLyrics.ts` | 1 | tracked | AST | 1131 | 20 | 3 |
| `src/config/seasonalTheme.ts` | 3 | local | AST | 716 | 26 | – |
| `src/constants/admob.ts` | 1 | tracked | AST | 3241 | 74 | 5 |
| `src/constants/colors.ts` | 1 | tracked | AST | 2791 | 101 | 14 |
| `src/constants/platform.ts` | 1 | tracked | AST | 182 | 7 | 20 |
| `src/contexts/AppearanceContext.tsx` | 1 | tracked | AST | 2494 | 75 | 142 |
| `src/contexts/AuthContext.tsx` | 1 | tracked | AST | 16241 | 430 | 23 |
| `src/contexts/DownloadContext.tsx` | 1 | tracked | AST | 16281 | 446 | 6 |
| `src/contexts/NetworkContext.tsx` | 1 | tracked | AST | 4075 | 138 | 12 |
| `src/contexts/PlayerContext.tsx` | 1 | tracked | AST | 12082 | 317 | 22 |
| `src/contexts/PlayerContextDefs.ts` | 1 | tracked | AST | 1657 | 50 | 4 |
| `src/contexts/PlayerContextProviders.tsx` | 1 | tracked | AST | 879 | 31 | 1 |
| `src/data/providers/ArtistProvider.ts` | 1 | tracked | AST | 8844 | 164 | 12 |
| `src/data/providers/MusicCatalogCategoryService.ts` | 1 | tracked | AST | 18579 | 586 | 3 |
| `src/data/providers/MusicCatalogDetailsProvider.ts` | 1 | tracked | AST | 13617 | 440 | 3 |
| `src/data/providers/MusicCatalogFeedService.ts` | 1 | tracked | AST | 7025 | 198 | 2 |
| `src/data/providers/MusicCatalogNormalizers.ts` | 1 | tracked | AST | 19601 | 653 | 4 |
| `src/data/providers/MusicCatalogProvider.ts` | 1 | tracked | AST | 17023 | 518 | 3 |
| `src/data/providers/MusicCatalogTypes.ts` | 1 | tracked | AST | 5355 | 229 | 2 |
| `src/data/providers/NewReleaseProvider.ts` | 1 | tracked | AST | 20504 | 612 | 3 |
| `src/data/providers/QuickPicksProvider.ts` | 1 | tracked | AST | 4641 | 118 | 3 |
| `src/data/providers/homeFreshness.ts` | 1 | tracked | AST | 805 | 17 | 2 |
| `src/data/providers/quickPicksPolicy.ts` | 1 | tracked | AST | 2983 | 66 | 1 |
| `src/data/providers/spotifyCategoryPresets.ts` | 1 | tracked | AST | 10045 | 274 | 1 |
| `src/features/artists/components/AllArtistsFloatingMixBar.tsx` | 1 | tracked | AST | 1666 | 71 | 1 |
| `src/features/artists/components/AllArtistsHeader.tsx` | 1 | tracked | AST | 2890 | 118 | 1 |
| `src/features/artists/components/AllArtistsSearch.tsx` | 1 | tracked | AST | 772 | 35 | 1 |
| `src/features/artists/components/ArtistLanguageFilters.tsx` | 1 | tracked | AST | 2955 | 124 | 1 |
| `src/features/artists/components/ArtistMixGettingReady.tsx` | 1 | tracked | AST | 2859 | 102 | 1 |
| `src/features/artists/components/ArtistMixHero.tsx` | 1 | tracked | AST | 4279 | 164 | 1 |
| `src/features/artists/components/ArtistProfileCard.tsx` | 1 | tracked | AST | 7284 | 234 | 2 |
| `src/features/artists/hooks/useAllArtistsController.ts` | 1 | tracked | AST | 6590 | 198 | 1 |
| `src/features/artists/screens/AllArtistsScreen.tsx` | 1 | tracked | AST | 5881 | 166 | 1 |
| `src/features/artists/screens/ArtistDetailScreen.tsx` | 1 | tracked | AST | 26509 | 783 | 1 |
| `src/features/artists/screens/ArtistMixScreen.tsx` | 1 | tracked | AST | 11681 | 346 | 1 |
| `src/features/artists/styles/artistDetailStyles.ts` | 1 | tracked | AST | 7901 | 330 | 1 |
| `src/features/assistant/artistPortraits.ts` | 1 | tracked | AST | 3323 | 18 | 2 |
| `src/features/assistant/components/AssistantComposerDock.tsx` | 1 | tracked | AST | 8445 | 221 | 1 |
| `src/features/assistant/components/AssistantMessageItem.tsx` | 1 | tracked | AST | 8499 | 226 | 1 |
| `src/features/assistant/components/AssistantModals.tsx` | 1 | tracked | AST | 10393 | 257 | 1 |
| `src/features/assistant/components/AssistantResults.tsx` | 1 | tracked | AST | 11881 | 392 | 1 |
| `src/features/assistant/components/AssistantRichText.tsx` | 1 | tracked | AST | 6637 | 199 | 3 |
| `src/features/assistant/components/MusicTasteSetup.tsx` | 1 | tracked | AST | 11541 | 276 | 1 |
| `src/features/assistant/components/MusicTasteSteps.tsx` | 1 | tracked | AST | 11507 | 334 | 1 |
| `src/features/assistant/components/SuggestionChip.tsx` | 1 | tracked | AST | 83 | 2 | 2 |
| `src/features/assistant/components/TasteChoices.tsx` | 1 | tracked | AST | 6644 | 116 | 1 |
| `src/features/assistant/components/TasteMediaPicker.tsx` | 1 | tracked | AST | 9414 | 173 | 1 |
| `src/features/assistant/components/ThinkingShimmerText.tsx` | 1 | tracked | AST | 4315 | 153 | 2 |
| `src/features/assistant/components/VoiceAssistantModal.tsx` | 1 | tracked | AST | 17415 | 554 | 1 |
| `src/features/assistant/components/VoiceOrb.tsx` | 1 | tracked | AST | 6060 | 199 | 4 |
| `src/features/assistant/components/assistantRichTextConstants.ts` | 1 | tracked | AST | 1114 | 40 | 2 |
| `src/features/assistant/components/tasteStyles.ts` | 1 | tracked | AST | 39 | 2 | 3 |
| `src/features/assistant/hooks/useAiAssistantController.ts` | 1 | tracked | AST | 28628 | 794 | 2 |
| `src/features/assistant/hooks/useMusicTaste.ts` | 1 | tracked | AST | 4276 | 100 | 3 |
| `src/features/assistant/hooks/useMusicTasteSetupState.ts` | 1 | tracked | AST | 7468 | 227 | 1 |
| `src/features/assistant/hooks/useVoiceAssistant.ts` | 1 | tracked | AST | 6665 | 227 | 1 |
| `src/features/assistant/hooks/useVoiceMode.ts` | 1 | tracked | AST | 11962 | 363 | 1 |
| `src/features/assistant/hooks/useVoiceReply.ts` | 1 | tracked | AST | 10860 | 301 | 1 |
| `src/features/assistant/musicTaste.ts` | 1 | tracked | AST | 3466 | 70 | 6 |
| `src/features/assistant/screens/AiAssistantScreen.tsx` | 1 | tracked | AST | 14578 | 390 | 1 |
| `src/features/assistant/styles/aiAssistantStyles.ts` | 1 | tracked | AST | 8606 | 271 | 3 |
| `src/features/authentication/screens/LoginScreen.tsx` | 1 | tracked | AST | 22602 | 726 | 1 |
| `src/features/authentication/styles/loginStyles.ts` | 1 | tracked | AST | 5566 | 239 | 1 |
| `src/features/downloads/screens/DownloadedSongsScreen.tsx` | 1 | tracked | AST | 15594 | 434 | 1 |
| `src/features/downloads/styles/downloadedSongsStyles.ts` | 1 | tracked | AST | 3972 | 166 | 1 |
| `src/features/history/ListeningHistoryScreen.tsx` | 1 | tracked | AST | 4890 | 95 | 1 |
| `src/features/history/listeningHistory.ts` | 1 | tracked | AST | 1571 | 27 | 1 |
| `src/features/home/components/CategoryTabItem.tsx` | 1 | tracked | AST | 5903 | 210 | 1 |
| `src/features/home/components/FestivalDecorationOverlay.tsx` | 1 | local | AST | 5176 | 166 | 1 |
| `src/features/home/components/FestivalHeaderBanner.tsx` | 1 | tracked | AST | 8794 | 260 | 1 |
| `src/features/home/components/HomeAmbientBackdrop.tsx` | 1 | tracked | AST | 10853 | 308 | 2 |
| `src/features/home/components/HomeAnnouncementBanner.tsx` | 1 | tracked | AST | 8186 | 188 | 1 |
| `src/features/home/components/HomeArtistsSection.tsx` | 1 | tracked | AST | 5672 | 212 | 1 |
| `src/features/home/components/HomeHorizontalSection.tsx` | 1 | tracked | AST | 6822 | 236 | 2 |
| `src/features/home/components/HomeQuickPicks.tsx` | 1 | tracked | AST | 9822 | 338 | 1 |
| `src/features/home/components/HomeRecentlyPlayed.tsx` | 1 | tracked | AST | 7159 | 241 | 1 |
| `src/features/home/components/HomeRefreshIndicator.tsx` | 1 | tracked | AST | 2305 | 58 | 1 |
| `src/features/home/components/HomeRefreshOutline.tsx` | 1 | tracked | AST | 1149 | 31 | 2 |
| `src/features/home/components/HomeSkeletons.tsx` | 1 | tracked | AST | 3586 | 139 | 2 |
| `src/features/home/components/HomeTopBarRow.tsx` | 1 | tracked | AST | 4679 | 162 | 1 |
| `src/features/home/components/HomeUnifiedTopHeader.tsx` | 1 | tracked | AST | 13554 | 385 | 1 |
| `src/features/home/components/HomeYouTubeContent.tsx` | 1 | tracked | AST | 3566 | 57 | 1 |
| `src/features/home/components/festivalArtwork.ts` | 1 | tracked | AST | 687 | 15 | 1 |
| `src/features/home/components/festivalAssets.ts` | 7 | local | AST | 517 | 20 | – |
| `src/features/home/components/homeDisplayText.ts` | 1 | tracked | AST | 532 | 12 | 3 |
| `src/features/home/constants/aiFlowColors.ts` | 1 | tracked | AST | 282 | 20 | 6 |
| `src/features/home/constants/homeNavConstants.ts` | 1 | tracked | AST | 740 | 21 | 2 |
| `src/features/home/hooks/buildHomeSections.ts` | 1 | tracked | AST | 5375 | 132 | 1 |
| `src/features/home/hooks/homeFeedCache.ts` | 1 | tracked | AST | 3842 | 70 | 2 |
| `src/features/home/hooks/homeRefreshProgress.ts` | 1 | tracked | AST | 734 | 21 | 2 |
| `src/features/home/hooks/useAppShowcasePrompt.ts` | 1 | tracked | AST | 4131 | 120 | 3 |
| `src/features/home/hooks/useFestivalTheme.ts` | 1 | tracked | AST | 1568 | 60 | 1 |
| `src/features/home/hooks/useHomeAnnouncement.ts` | 1 | tracked | AST | 3922 | 85 | 1 |
| `src/features/home/hooks/useHomeFeedData.ts` | 1 | tracked | AST | 12584 | 355 | 1 |
| `src/features/home/hooks/useHomeSectionData.ts` | 1 | tracked | AST | 5045 | 154 | 1 |
| `src/features/home/hooks/useYouTubeHomeFeed.ts` | 1 | tracked | AST | 6445 | 129 | 1 |
| `src/features/home/screens/HomeScreen.tsx` | 1 | tracked | AST | 23731 | 649 | 1 |
| `src/features/launch/LaunchSplash.tsx` | 1 | tracked | AST | 7999 | 190 | 1 |
| `src/features/launch/launchMotion.ts` | 1 | tracked | AST | 1882 | 40 | 1 |
| `src/features/launch/launchReadiness.ts` | 1 | tracked | AST | 675 | 22 | 1 |
| `src/features/launch/nativeSplash.ts` | 1 | tracked | AST | 1475 | 38 | 2 |
| `src/features/library/components/ArtistRow.tsx` | 1 | tracked | AST | 2254 | 79 | 1 |
| `src/features/library/components/CreatePlaylistModal.tsx` | 1 | tracked | AST | 7203 | 261 | 1 |
| `src/features/library/components/CreatePlaylistTile.tsx` | 1 | tracked | AST | 4447 | 163 | 1 |
| `src/features/library/components/ImportSongsSubComponents.tsx` | 1 | tracked | AST | 12038 | 341 | 1 |
| `src/features/library/components/LibraryFooter.tsx` | 1 | tracked | AST | 2357 | 93 | 1 |
| `src/features/library/components/LibraryHeader.tsx` | 1 | tracked | AST | 7391 | 235 | 1 |
| `src/features/library/components/PlaylistGridItem.tsx` | 1 | tracked | AST | 3477 | 123 | 1 |
| `src/features/library/components/PlaylistListItem.tsx` | 1 | tracked | AST | 3180 | 114 | 1 |
| `src/features/library/components/SavedCollectionRow.tsx` | 1 | tracked | AST | 1938 | 48 | 1 |
| `src/features/library/hooks/useLibraryData.ts` | 1 | tracked | AST | 4567 | 147 | 1 |
| `src/features/library/screens/ImportSongsFileScreen.tsx` | 1 | tracked | AST | 21119 | 555 | 1 |
| `src/features/library/screens/ImportSongsScreen.tsx` | 1 | tracked | AST | 9073 | 321 | 1 |
| `src/features/library/screens/LibraryScreen.tsx` | 1 | tracked | AST | 12561 | 398 | 1 |
| `src/features/library/screens/LikedSongsScreen.tsx` | 1 | tracked | AST | 23649 | 592 | 1 |
| `src/features/library/services/libraryRepository.ts` | 1 | tracked | AST | 13255 | 386 | 1 |
| `src/features/library/store/libraryStore.ts` | 1 | tracked | AST | 2160 | 73 | 3 |
| `src/features/library/styles/importSongsStyles.ts` | 1 | tracked | AST | 9069 | 429 | 2 |
| `src/features/library/styles/likedSongsStyles.ts` | 1 | tracked | AST | 4783 | 210 | 1 |
| `src/features/navigation/AppNavBar.tsx` | 1 | tracked | AST | 27143 | 691 | 2 |
| `src/features/navigation/NavTabItem.tsx` | 1 | tracked | AST | 3508 | 135 | 1 |
| `src/features/navigation/ScreenWithNavigation.tsx` | 1 | tracked | AST | 669 | 18 | 3 |
| `src/features/navigation/SharedTabHeader.tsx` | 1 | tracked | AST | 8827 | 291 | 1 |
| `src/features/navigation/layoutStyles.ts` | 1 | tracked | AST | 5910 | 260 | 4 |
| `src/features/navigation/layoutUtils.ts` | 1 | tracked | AST | 83 | 3 | 1 |
| `src/features/navigation/layoutView.tsx` | 1 | tracked | AST | 246 | 10 | 1 |
| `src/features/navigation/miniPlayerComponents.tsx` | 1 | tracked | AST | 3432 | 122 | 2 |
| `src/features/navigation/navSwipeUtils.ts` | 4 | tracked | AST | 2262 | 70 | – |
| `src/features/navigation/navTabConstants.ts` | 1 | tracked | AST | 986 | 25 | 3 |
| `src/features/navigation/sharedTabHeaderContext.tsx` | 1 | tracked | AST | 3933 | 127 | 7 |
| `src/features/navigation/useActiveNavTab.ts` | 1 | tracked | AST | 1143 | 22 | 2 |
| `src/features/navigation/useMixChipDrag.ts` | 1 | tracked | AST | 3189 | 88 | 1 |
| `src/features/navigation/usePlayerDockMotion.ts` | 1 | tracked | AST | 572 | 12 | 1 |
| `src/features/player/components/AudioOutputPicker.tsx` | 1 | tracked | AST | 2350 | 34 | 2 |
| `src/features/player/components/BackgroundYoutubeVideo.tsx` | 1 | tracked | AST | 10586 | 223 | 1 |
| `src/features/player/components/PlaybackInfo.tsx` | 1 | tracked | AST | 2207 | 60 | 2 |
| `src/features/player/components/PlayerAmbientBackdrop.tsx` | 1 | tracked | AST | 12786 | 379 | 1 |
| `src/features/player/components/PlayerArtworkViews.tsx` | 1 | tracked | AST | 1032 | 29 | 1 |
| `src/features/player/components/PlayerBottomDetailsSection.tsx` | 1 | tracked | AST | 2303 | 76 | 1 |
| `src/features/player/components/PlayerContainerTransition.tsx` | 1 | tracked | AST | 12882 | 311 | 1 |
| `src/features/player/components/PlayerControlComponents.tsx` | 1 | tracked | AST | 6525 | 219 | 2 |
| `src/features/player/components/PlayerControlsSection.tsx` | 1 | tracked | AST | 15662 | 468 | 1 |
| `src/features/player/components/PlayerDiscoverySections.tsx` | 1 | tracked | AST | 6495 | 187 | 1 |
| `src/features/player/components/PlayerEmptyState.tsx` | 1 | tracked | AST | 1148 | 33 | 1 |
| `src/features/player/components/PlayerStickyHeader.tsx` | 1 | tracked | AST | 14499 | 426 | 1 |
| `src/features/player/components/PlayerTrackCarousel.tsx` | 1 | tracked | AST | 9709 | 263 | 1 |
| `src/features/player/components/QueueSleepTimer.tsx` | 1 | tracked | AST | 10180 | 153 | 2 |
| `src/features/player/components/SongOptionsMainSheet.tsx` | 1 | tracked | AST | 3406 | 110 | 1 |
| `src/features/player/components/SongOptionsSubComponents.tsx` | 1 | tracked | AST | 4550 | 135 | 2 |
| `src/features/player/components/SongOptionsSubViews.tsx` | 1 | tracked | AST | 16342 | 446 | 1 |
| `src/features/player/components/SpotifyMotionSaveButton.tsx` | 1 | tracked | AST | 5947 | 215 | 1 |
| `src/features/player/components/StandByArtwork.tsx` | 1 | tracked | AST | 5603 | 190 | 1 |
| `src/features/player/components/StandByContent.tsx` | 1 | tracked | AST | 5115 | 99 | 1 |
| `src/features/player/components/StandByOverlay.tsx` | 1 | tracked | AST | 17173 | 305 | 1 |
| `src/features/player/components/standByMetrics.ts` | 1 | tracked | AST | 1897 | 43 | 1 |
| `src/features/player/hooks/standByOrientation.ts` | 1 | tracked | AST | 1303 | 33 | 1 |
| `src/features/player/hooks/useActiveAudioRendition.ts` | 1 | tracked | AST | 1586 | 38 | 1 |
| `src/features/player/hooks/useArtistDiscovery.ts` | 1 | tracked | AST | 3124 | 88 | 1 |
| `src/features/player/hooks/useBackgroundVisualVideo.ts` | 1 | tracked | AST | 3700 | 90 | 1 |
| `src/features/player/hooks/useLegacyPlayerViewState.ts` | 1 | tracked | AST | 8334 | 295 | 1 |
| `src/features/player/hooks/usePlayerArtworkMeasurement.ts` | 1 | tracked | AST | 4905 | 92 | 1 |
| `src/features/player/hooks/usePlayerLayoutMetrics.ts` | 1 | tracked | AST | 3677 | 103 | 4 |
| `src/features/player/hooks/usePlayerLiveQueue.ts` | 1 | tracked | AST | 1385 | 44 | 1 |
| `src/features/player/hooks/usePlayerQueueCarousel.ts` | 1 | tracked | AST | 4172 | 134 | 1 |
| `src/features/player/hooks/useStandByMode.ts` | 1 | tracked | AST | 5804 | 148 | 1 |
| `src/features/player/lib/playerMotion.ts` | 1 | tracked | AST | 280 | 8 | 2 |
| `src/features/player/lib/prefetchPlayerArtwork.ts` | 1 | tracked | AST | 1095 | 26 | 1 |
| `src/features/player/screens/PlayerScreen.tsx` | 1 | tracked | AST | 24250 | 517 | 1 |
| `src/features/player/screens/QueueScreen.tsx` | 1 | tracked | AST | 979 | 23 | 1 |
| `src/features/player/screens/SongOptionsScreen.tsx` | 1 | tracked | AST | 11445 | 354 | 1 |
| `src/features/player/styles/playerArtistStyles.ts` | 1 | tracked | AST | 2759 | 129 | 1 |
| `src/features/player/styles/playerScreenStyles.ts` | 1 | tracked | AST | 7045 | 316 | 8 |
| `src/features/player/styles/songOptionsStyles.ts` | 1 | tracked | AST | 5934 | 275 | 4 |
| `src/features/player/utils/songOptionsUtils.ts` | 1 | tracked | AST | 169 | 10 | 2 |
| `src/features/playlists/components/PlaylistEditModal.tsx` | 1 | tracked | AST | 13294 | 397 | 1 |
| `src/features/playlists/components/PlaylistHero.tsx` | 1 | tracked | AST | 6279 | 216 | 1 |
| `src/features/playlists/components/PlaylistStickyHeader.tsx` | 1 | tracked | AST | 4056 | 147 | 1 |
| `src/features/playlists/components/PlaylistTrackListEmpty.tsx` | 1 | tracked | AST | 1089 | 46 | 1 |
| `src/features/playlists/hooks/usePlaylistDetailData.ts` | 1 | tracked | AST | 25657 | 671 | 1 |
| `src/features/playlists/hooks/usePlaylistDetailParams.ts` | 1 | tracked | AST | 2538 | 70 | 1 |
| `src/features/playlists/hooks/usePlaylistEditModalState.ts` | 1 | tracked | AST | 2600 | 96 | 1 |
| `src/features/playlists/screens/CreatePlaylistScreen.tsx` | 1 | tracked | AST | 4998 | 184 | 1 |
| `src/features/playlists/screens/PlaylistDetailScreen.tsx` | 1 | tracked | AST | 18224 | 510 | 1 |
| `src/features/search/components/SearchBrowseSection.tsx` | 1 | tracked | AST | 9909 | 300 | 1 |
| `src/features/search/components/SearchFilterBar.tsx` | 1 | tracked | AST | 4492 | 139 | 1 |
| `src/features/search/components/SearchResultMenuModal.tsx` | 1 | tracked | AST | 8378 | 301 | 1 |
| `src/features/search/components/SearchResultsSection.tsx` | 1 | tracked | AST | 23055 | 723 | 1 |
| `src/features/search/components/SearchResultsSkeleton.tsx` | 1 | tracked | AST | 2889 | 129 | 1 |
| `src/features/search/components/searchTabPagerUtils.ts` | 1 | tracked | AST | 1656 | 42 | 3 |
| `src/features/search/hooks/searchEngineReducer.ts` | 1 | tracked | AST | 2713 | 72 | 1 |
| `src/features/search/hooks/useSearchEngine.ts` | 1 | tracked | AST | 18669 | 505 | 1 |
| `src/features/search/screens/SearchScreen.tsx` | 1 | tracked | AST | 9585 | 306 | 1 |
| `src/features/search/styles/searchStyles.ts` | 1 | tracked | AST | 8713 | 318 | 3 |
| `src/features/search/types.ts` | 1 | tracked | AST | 4908 | 142 | 5 |
| `src/features/settings/components/ProfileAboutSection.tsx` | 1 | tracked | AST | 3853 | 123 | 1 |
| `src/features/settings/components/ProfileAccountHeader.tsx` | 1 | tracked | AST | 2966 | 102 | 1 |
| `src/features/settings/components/ProfileLibrarySection.tsx` | 1 | tracked | AST | 1192 | 41 | 1 |
| `src/features/settings/components/ProfilePlaybackSection.tsx` | 1 | tracked | AST | 12549 | 324 | 1 |
| `src/features/settings/components/SettingsUIComponents.tsx` | 1 | tracked | AST | 5352 | 195 | 4 |
| `src/features/settings/constants/settingsConstants.ts` | 1 | tracked | AST | 1910 | 59 | 2 |
| `src/features/settings/screens/DeleteAccountScreen.tsx` | 1 | tracked | AST | 13273 | 401 | 1 |
| `src/features/settings/screens/EqualizerScreen.tsx` | 1 | tracked | AST | 18581 | 555 | 1 |
| `src/features/settings/screens/ProfileScreen.tsx` | 1 | tracked | AST | 20574 | 555 | 2 |
| `src/hooks/useScreenTracking.ts` | 1 | tracked | AST | 880 | 23 | 1 |
| `src/lib/accountScope.ts` | 1 | tracked | AST | 570 | 22 | 31 |
| `src/lib/addSongsSheetRef.ts` | 1 | tracked | AST | 223 | 10 | 3 |
| `src/lib/analytics.ts` | 1 | tracked | AST | 4598 | 160 | 15 |
| `src/lib/analyticsClient.native.ts` | 1 | tracked | AST | 1364 | 52 | 1 |
| `src/lib/analyticsClient.ts` | 1 | tracked | AST | 1677 | 48 | 1 |
| `src/lib/api-config.ts` | 1 | tracked | AST | 7423 | 200 | 9 |
| `src/lib/apiUrlPolicy.ts` | 1 | tracked | AST | 1659 | 49 | 7 |
| `src/lib/appActivity.ts` | 1 | tracked | AST | 1370 | 44 | 17 |
| `src/lib/appCheck.ts` | 1 | tracked | AST | 1286 | 37 | 1 |
| `src/lib/appShowcaseConfig.ts` | 1 | tracked | AST | 5308 | 167 | 2 |
| `src/lib/appleAuth.ts` | 1 | tracked | AST | 3426 | 115 | 2 |
| `src/lib/arrayUtils.ts` | 1 | tracked | AST | 2399 | 80 | 14 |
| `src/lib/artworkDisplay.ts` | 1 | tracked | AST | 410 | 8 | 5 |
| `src/lib/artworkPreload.ts` | 1 | tracked | AST | 922 | 21 | 2 |
| `src/lib/audioFormats.ts` | 1 | tracked | AST | 1948 | 39 | 8 |
| `src/lib/authFeatures.ts` | 1 | tracked | AST | 44 | 2 | 4 |
| `src/lib/catalogService.ts` | 1 | tracked | AST | 2958 | 101 | 1 |
| `src/lib/cloudinary.ts` | 1 | tracked | AST | 3444 | 123 | 2 |
| `src/lib/colorExtractor.ts` | 1 | tracked | AST | 30165 | 972 | 15 |
| `src/lib/colorMath.ts` | 1 | tracked | AST | 10452 | 339 | 26 |
| `src/lib/countryPreferences.ts` | 1 | tracked | AST | 12817 | 441 | 15 |
| `src/lib/crashlytics.ts` | 1 | tracked | AST | 2699 | 81 | 4 |
| `src/lib/devicePerformance.ts` | 1 | tracked | AST | 1378 | 38 | 1 |
| `src/lib/downloads/audioQuality.ts` | 1 | tracked | AST | 1893 | 53 | 1 |
| `src/lib/downloads/collectionMetadata.ts` | 1 | tracked | AST | 1613 | 56 | 1 |
| `src/lib/downloads/deviceInfo.ts` | 1 | tracked | AST | 2723 | 84 | 1 |
| `src/lib/downloads/downloadManager.ts` | 1 | tracked | AST | 16171 | 413 | 3 |
| `src/lib/downloads/downloadMirrors.ts` | 1 | tracked | AST | 2226 | 52 | 1 |
| `src/lib/downloads/downloadQueue.ts` | 1 | tracked | AST | 29233 | 686 | 3 |
| `src/lib/downloads/downloadStore.ts` | 1 | tracked | AST | 8650 | 223 | 4 |
| `src/lib/downloads/entitlement.ts` | 1 | tracked | AST | 4166 | 115 | 2 |
| `src/lib/downloads/filesystem.ts` | 1 | tracked | AST | 10047 | 263 | 4 |
| `src/lib/downloads/licenseSync.ts` | 1 | tracked | AST | 3939 | 119 | 1 |
| `src/lib/downloads/storagePolicy.ts` | 1 | tracked | AST | 430 | 10 | 4 |
| `src/lib/expoExtra.ts` | 1 | tracked | AST | 1148 | 38 | 2 |
| `src/lib/file-parser.ts` | 1 | tracked | AST | 4484 | 89 | 1 |
| `src/lib/fileValidation.ts` | 1 | tracked | AST | 4947 | 174 | 1 |
| `src/lib/firebase.ts` | 1 | tracked | AST | 2938 | 66 | 20 |
| `src/lib/firestore.ts` | 1 | tracked | AST | 18371 | 607 | 9 |
| `src/lib/followedArtists.ts` | 1 | tracked | AST | 3610 | 90 | 3 |
| `src/lib/googleAuth.ts` | 1 | tracked | AST | 3419 | 99 | 2 |
| `src/lib/googleMobileAds.ts` | 1 | tracked | AST | 10447 | 307 | 7 |
| `src/lib/haptics.ts` | 1 | tracked | AST | 1075 | 39 | 43 |
| `src/lib/homeCache.ts` | 1 | tracked | AST | 6844 | 194 | 5 |
| `src/lib/homeHeroConfig.ts` | 4 | tracked | AST | 8199 | 223 | – |
| `src/lib/homeScrollRef.ts` | 1 | tracked | AST | 274 | 6 | 2 |
| `src/lib/languagePreferences.ts` | 1 | tracked | AST | 2609 | 75 | 3 |
| `src/lib/lastMix.ts` | 1 | tracked | AST | 1035 | 45 | 3 |
| `src/lib/legal.ts` | 1 | tracked | AST | 935 | 29 | 3 |
| `src/lib/logger.ts` | 1 | tracked | AST | 208 | 9 | 42 |
| `src/lib/miniPlayerBannerConfig.ts` | 1 | tracked | AST | 5536 | 185 | 2 |
| `src/lib/musicData.ts` | 1 | tracked | AST | 8729 | 246 | 31 |
| `src/lib/musicLanguages.ts` | 1 | tracked | AST | 5865 | 151 | 7 |
| `src/lib/nativeAnimated.ts` | 1 | tracked | AST | 1276 | 29 | 17 |
| `src/lib/nativeFirebase.ts` | 1 | tracked | AST | 450 | 14 | 4 |
| `src/lib/performance.ts` | 1 | tracked | AST | 3182 | 108 | 4 |
| `src/lib/playerUIState.ts` | 1 | tracked | AST | 3319 | 102 | 7 |
| `src/lib/playlistMemoryCache.ts` | 1 | tracked | AST | 1270 | 52 | 3 |
| `src/lib/query-client.ts` | 1 | tracked | AST | 1683 | 62 | 4 |
| `src/lib/queueRef.ts` | 1 | tracked | AST | 255 | 11 | 4 |
| `src/lib/rateLimiter.ts` | 1 | tracked | AST | 6239 | 192 | 1 |
| `src/lib/remoteConfig.ts` | 1 | tracked | AST | 7432 | 249 | 2 |
| `src/lib/savedCollections.ts` | 1 | tracked | AST | 2064 | 62 | 3 |
| `src/lib/searchRepository.ts` | 1 | tracked | AST | 20153 | 549 | 9 |
| `src/lib/searchResults.ts` | 1 | tracked | AST | 963 | 50 | 2 |
| `src/lib/searchUtils.ts` | 1 | tracked | AST | 16264 | 458 | 2 |
| `src/lib/sliderUtils.ts` | 1 | tracked | AST | 595 | 17 | 3 |
| `src/lib/smartAutoplayConfig.ts` | 1 | tracked | AST | 695 | 26 | 1 |
| `src/lib/song-matcher.ts` | 1 | tracked | AST | 4715 | 95 | 1 |
| `src/lib/storage.ts` | 1 | tracked | AST | 27275 | 738 | 36 |
| `src/lib/useVisibleImageAnimation.ts` | 1 | tracked | AST | 1432 | 32 | 2 |
| `src/lib/validation.ts` | 1 | tracked | AST | 2431 | 80 | 1 |
| `src/services/ads/adDiagnostics.ts` | 1 | tracked | AST | 3094 | 94 | 6 |
| `src/services/ads/appOpenAdService.ts` | 1 | tracked | AST | 6942 | 233 | 1 |
| `src/services/ads/highQualityEntitlementService.ts` | 1 | tracked | AST | 865 | 24 | 1 |
| `src/services/ads/interstitialAdService.ts` | 1 | tracked | AST | 6097 | 207 | 2 |
| `src/services/ads/rewardedAdService.ts` | 1 | tracked | AST | 5754 | 196 | 4 |
| `src/services/ads/rewardedDownloadAdService.ts` | 1 | tracked | AST | 2065 | 65 | 1 |
| `src/services/ai/assistantCatalog.ts` | 1 | tracked | AST | 11945 | 276 | 1 |
| `src/services/ai/assistantIntent.ts` | 1 | tracked | AST | 14288 | 310 | 2 |
| `src/services/ai/assistantTransport.ts` | 1 | tracked | AST | 11283 | 323 | 1 |
| `src/services/ai/assistantTypes.ts` | 1 | tracked | AST | 14254 | 371 | 4 |
| `src/services/ai/geminiKeyStore.ts` | 1 | tracked | AST | 788 | 19 | 2 |
| `src/services/ai/musicAssistantClient.ts` | 1 | tracked | AST | 19550 | 460 | 2 |
| `src/services/artwork/nativeArtwork.ts` | 4 | tracked | AST | 2207 | 48 | – |
| `src/services/audio/ExpoAvAdapter.ts` | 1 | tracked | AST | 15786 | 376 | 5 |
| `src/services/audio/NativePlaybackPlayer.ts` | 1 | tracked | AST | 15390 | 239 | 6 |
| `src/services/audio/PlaybackEngine.ts` | 1 | tracked | AST | 5612 | 195 | 28 |
| `src/services/audio/PlayerPlaybackResolver.ts` | 1 | tracked | AST | 16817 | 396 | 9 |
| `src/services/audio/audioDiagnostics.ts` | 1 | tracked | AST | 3558 | 68 | 3 |
| `src/services/audio/audioEqualizer.ts` | 1 | tracked | AST | 2402 | 48 | 3 |
| `src/services/audio/audioLikedSync.ts` | 1 | tracked | AST | 1107 | 48 | 1 |
| `src/services/audio/audioNativeQueueLane.ts` | 1 | tracked | AST | 6202 | 161 | 2 |
| `src/services/audio/audioPlaybackCommands.ts` | 1 | tracked | AST | 43849 | 1003 | 1 |
| `src/services/audio/audioPlaybackPolicy.ts` | 1 | tracked | AST | 3577 | 95 | 1 |
| `src/services/audio/audioPlaybackValues.ts` | 1 | tracked | AST | 3999 | 174 | 1 |
| `src/services/audio/audioProgressTracking.ts` | 1 | tracked | AST | 12939 | 269 | 1 |
| `src/services/audio/audioQualityControl.ts` | 1 | tracked | AST | 7015 | 172 | 1 |
| `src/services/audio/audioQueueOperations.ts` | 1 | tracked | AST | 25730 | 717 | 1 |
| `src/services/audio/audioSleepTimer.ts` | 1 | tracked | AST | 4026 | 123 | 1 |
| `src/services/audio/audioStartupReconcile.ts` | 1 | tracked | AST | 8625 | 215 | 1 |
| `src/services/audio/audioSyncListeners.ts` | 1 | tracked | AST | 39394 | 772 | 1 |
| `src/services/audio/audioTimeline.ts` | 1 | tracked | AST | 2129 | 40 | 5 |
| `src/services/audio/equalizerConfig.ts` | 1 | tracked | AST | 3071 | 38 | 6 |
| `src/services/audio/flacStream.ts` | 1 | tracked | AST | 1328 | 37 | 1 |
| `src/services/audio/nextTrackPreload.ts` | 1 | tracked | AST | 4869 | 107 | 3 |
| `src/services/audio/playbackContract.ts` | 1 | tracked | AST | 1089 | 10 | 1 |
| `src/services/audio/playbackProgressStore.ts` | 1 | tracked | AST | 2325 | 82 | 12 |
| `src/services/audio/playbackStatusLabel.ts` | 1 | tracked | AST | 575 | 12 | 1 |
| `src/services/audio/preferredJioSaavnStream.ts` | 1 | tracked | AST | 33888 | 857 | 3 |
| `src/services/audio/queueDrag.ts` | 1 | tracked | AST | 1551 | 39 | 1 |
| `src/services/audio/sleepTimerDuration.ts` | 1 | tracked | AST | 472 | 13 | 2 |
| `src/services/audio/smartAutoplayService.ts` | 1 | tracked | AST | 9033 | 249 | 1 |
| `src/services/audio/useAndroidAuto.ts` | 1 | tracked | AST | 10229 | 251 | 1 |
| `src/services/audio/usePlayerCoreState.ts` | 1 | tracked | AST | 19558 | 490 | 1 |
| `src/services/audio/verifyJioSaavnMatch.ts` | 1 | tracked | AST | 14171 | 359 | 1 |
| `src/services/auth/userProfile.ts` | 1 | tracked | AST | 5792 | 137 | 4 |
| `src/services/festivalPresets.ts` | 1 | local | AST | 5891 | 202 | 6 |
| `src/services/festivalThemeService.ts` | 1 | tracked | AST | 11928 | 390 | 1 |
| `src/services/liked-songs/index.ts` | 1 | tracked | AST | 326 | 8 | 3 |
| `src/services/liked-songs/likedSongFormat.ts` | 1 | tracked | AST | 6531 | 105 | 6 |
| `src/services/liked-songs/likedSongsRepository.ts` | 1 | tracked | AST | 10933 | 273 | 2 |
| `src/services/liked-songs/likedSongsStore.ts` | 1 | tracked | AST | 1896 | 69 | 3 |
| `src/services/liked-songs/useLikedSongs.ts` | 1 | tracked | AST | 1579 | 57 | 1 |
| `src/services/lyricsParser.ts` | 1 | tracked | AST | 13081 | 350 | 1 |
| `src/services/lyricsService.ts` | 1 | tracked | AST | 19933 | 483 | 1 |
| `src/services/notificationService.ts` | 1 | tracked | AST | 13025 | 382 | 3 |
| `src/services/player/playerPersistenceService.ts` | 1 | tracked | AST | 3931 | 71 | 7 |
| `src/services/rating/ratingPromptService.ts` | 1 | tracked | AST | 5599 | 190 | 2 |
| `src/services/spotify/SpotifyCatalogService.ts` | 1 | tracked | AST | 16647 | 420 | 4 |
| `src/services/spotify/itunesCatalog.ts` | 1 | tracked | AST | 4435 | 107 | 1 |
| `src/services/spotify/spotifyPresets.ts` | 1 | tracked | AST | 13217 | 343 | 1 |
| `src/services/youtube/SharedYouTubeSession.ts` | 1 | tracked | AST | 12936 | 294 | 2 |
| `src/services/youtube/SharedYouTubeStreamResolver.ts` | 1 | tracked | AST | 21495 | 509 | 1 |
| `src/services/youtube/SharedYouTubeTransport.ts` | 1 | tracked | AST | 27429 | 534 | 1 |
| `src/services/youtube/YouTubeArtists.ts` | 1 | tracked | AST | 1273 | 41 | 5 |
| `src/services/youtube/YouTubeArtwork.ts` | 1 | tracked | AST | 6403 | 122 | 11 |
| `src/services/youtube/YouTubeHomeRecommendations.ts` | 1 | tracked | AST | 9371 | 209 | 1 |
| `src/services/youtube/YouTubeMusic.ts` | 1 | tracked | AST | 35246 | 586 | 31 |
| `src/services/youtube/YouTubePlaylistIdentity.ts` | 1 | tracked | AST | 785 | 14 | 1 |
| `src/services/youtube/YouTubePoToken.ts` | 1 | tracked | AST | 7210 | 157 | 2 |
| `src/services/youtube/YouTubePoTokenHost.tsx` | 1 | tracked | AST | 5109 | 89 | 1 |
| `src/services/youtube/YouTubePoTokenHtml.ts` | 1 | tracked | AST | 12398 | 15 | 1 |
| `src/services/youtube/YouTubePoTokenHttp.ts` | 1 | tracked | AST | 794 | 13 | 1 |
| `src/services/youtube/YouTubeRecommendationPolicy.ts` | 1 | tracked | AST | 3801 | 71 | 2 |
| `src/services/youtube/YouTubeVideoFormats.ts` | 1 | tracked | AST | 711 | 9 | 1 |
| `src/services/youtube/officialMusicVideo.ts` | 1 | tracked | AST | 3282 | 71 | 1 |
| `src/services/youtube/runtime.ts` | 1 | tracked | AST | 659 | 20 | 1 |
| `src/types/downloads.ts` | 1 | tracked | AST | 6651 | 183 | 6 |
| `src/types/event-target-shim.d.ts` | 2 | tracked | AST | 226 | 6 | – |
| `src/types/import.ts` | 1 | tracked | AST | 427 | 19 | 1 |
| `src/types/playbackTypes.ts` | 3 | tracked | AST | 2606 | 82 | – |
| `src/types/react-native.d.ts` | 2 | tracked | AST | 223 | 14 | – |
| `src/utils/asyncUtils.ts` | 1 | tracked | AST | 2183 | 67 | 7 |
| `src/utils/globalToast.ts` | 1 | tracked | AST | 695 | 19 | 21 |
| `src/utils/horizontalPagerUtils.ts` | 1 | tracked | AST | 1875 | 59 | 2 |
| `src/utils/idleTask.ts` | 1 | tracked | AST | 592 | 23 | 5 |
| `src/utils/listenerSet.ts` | 1 | tracked | AST | 798 | 33 | 2 |
| `src/utils/navigation.ts` | 1 | tracked | AST | 295 | 15 | 13 |
| `src/utils/shareSheet.ts` | 1 | tracked | AST | 650 | 27 | 2 |
| `src/utils/shareUtils.ts` | 1 | tracked | AST | 6544 | 241 | 5 |
| `src/utils/stringUtils.ts` | 1 | tracked | AST | 1556 | 51 | 16 |
| `src/utils/timeFormatters.ts` | 1 | tracked | AST | 1367 | 48 | 11 |
| `storage.rules` | 2 | tracked | text scan | 1705 | 47 | – |
| `tsconfig.json` | 2 | tracked | JSON parse | 401 | 26 | – |
| `workers/mavrixfy-ai/README.md` | 3 | tracked | text scan | 7563 | 79 | – |
| `workers/mavrixfy-ai/src/chatAllowance.js` | 1 | tracked | AST | 2283 | 54 | 1 |
| `workers/mavrixfy-ai/src/homeCuration.js` | 1 | tracked | AST | 5992 | 131 | 1 |
| `workers/mavrixfy-ai/src/index.js` | 1 | tracked | AST | 40384 | 850 | 2 |
| `workers/mavrixfy-ai/src/youtubeSearch.js` | 1 | tracked | AST | 3757 | 75 | 1 |
| `workers/mavrixfy-ai/wrangler.toml` | 2 | tracked | text scan | 1705 | 75 | – |


## Final cross-check

Reprocessing the baseline list after all repairs indexed 578 syntax trees and 10839 function bodies including the notification regressions. No tracked path was missing, no literal relative/alias target failed resolution and no static runtime cycle was found within the reachable graph. The change log lists the digest differences across 35 source, config, test and dependency files. The 12 new reports are additional files. Baseline category counts are preserved for reproducibility. The graph contains 52 direct navigation calls. A supplemental pass in the architecture report includes wrapper functions and route declarations. Computed targets still require runtime checks. The ignored android/.idea/workspace.xml changed between sessions and was left alone.

The signing properties path was deliberately excluded from content scanning. Only the local Android release check later consumed its four existing build settings as process inputs. No signing values were added to the reports or source files. The dependency tree, release build products, Android test artifacts and isolated AVDs are separate from the application inventory.

## Follow-up scan

Added `scripts/svg-selector.regression.test.cjs` to the inventory and reviewed its executable assertions. The repeat scan covered 1,879 paths, 579 syntax trees and 10,853 functions with no missing paths, unresolved literal imports or static runtime cycles. Seven paths changed since the previous scan including this new test.
