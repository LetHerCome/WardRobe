Pod::Spec.new do |s|
  s.name           = 'WardrobeStudio'
  s.version        = '1.0.0'
  s.summary        = 'Cuts clothes out of photos and renders outfit videos on the phone.'
  s.description    = s.summary
  s.author         = 'WardRobe'
  s.homepage       = 'https://github.com/LetHerCome/WardRobe'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
