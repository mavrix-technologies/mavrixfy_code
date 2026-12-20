Pod::Spec.new do |s|
  s.name = 'MavrixfyArtwork'
  s.version = '1.0.0'
  s.summary = 'Native Core Image artwork continuation for Mavrixfy'
  s.description = 'Aspect-preserving, edge-clamped artwork compositing with bounded rendering and caching.'
  s.license = { :type => 'MIT' }
  s.author = 'Mavrixfy'
  s.homepage = 'https://mavrixfy.com'
  s.platforms = { :ios => '15.1' }
  s.source = { :git => '' }
  s.static_framework = true
  s.swift_version = '5.9'
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.frameworks = 'CoreImage', 'CoreGraphics', 'ImageIO', 'CryptoKit', 'UniformTypeIdentifiers'
end
