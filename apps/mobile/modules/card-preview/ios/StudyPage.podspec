Pod::Spec.new do |spec|
  spec.name = 'StudyPage'
  spec.version = '1.0.1'
  spec.summary = 'A local single-page review card renderer for 大工同行.'
  spec.author = '大工同行项目组'
  spec.homepage = 'file://' + File.expand_path('../../../../../README.md', __dir__)
  spec.source = { :path => '.' }
  spec.license = { :type => 'UNLICENSED', :text => 'Internal app component. No separate license is provided by this podspec.' }
  spec.platform = :ios, '16.4'
  spec.swift_version = '5.9'
  spec.static_framework = true
  spec.source_files = '*.swift'
  spec.frameworks = 'CoreGraphics', 'UIKit', 'PDFKit', 'Vision', 'UniformTypeIdentifiers'
  spec.dependency 'ExpoModulesCore'
end
