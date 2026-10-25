Pod::Spec.new do |s|
  s.name           = 'LeqEcoute'
  s.version        = '1.0.0'
  s.summary        = 'Reconnaissance vocale en direct, sur le téléphone, pour les jeux de LEQ'
  s.description    = 'Le texte de ce qui est dit, mot par mot, à mesure, par le SpeechAnalyzer d’Apple.'
  s.author         = 'LEQ'
  s.homepage       = 'https://leq-serveur.fly.dev'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
