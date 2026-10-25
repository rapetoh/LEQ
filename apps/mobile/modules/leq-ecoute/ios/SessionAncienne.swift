import AVFoundation
import Foundation
import Speech

/// The same session on Apple's older recogniser (SFSpeechRecognizer), for the phones where
/// SpeechTranscriber is not available, and for the simulator, where it never is (checked on
/// 2026-10-24: « disponible false, 0 langues »). On a phone it runs on the device only; a phone
/// that cannot recognise French on the device plays the games without words.
final class SessionAncienne {
  private static let langue = Locale(identifier: "fr_FR")

  private let reconnaisseur: SFSpeechRecognizer
  private let demande = SFSpeechAudioBufferRecognitionRequest()
  private let format: AVAudioFormat
  private var tache: SFSpeechRecognitionTask?
  private var fin: CheckedContinuation<Void, Never>?
  private var termine = false

  /// On the device only, except on the simulator, which has no on-device French.
  static func possible() -> Bool {
    guard let reconnaisseur = SFSpeechRecognizer(locale: langue), reconnaisseur.isAvailable else {
      return false
    }
    #if targetEnvironment(simulator)
      return true
    #else
      return reconnaisseur.supportsOnDeviceRecognition
    #endif
  }

  static func autoriser() async -> Bool {
    let statut = SFSpeechRecognizer.authorizationStatus()
    if statut == .authorized { return true }
    if statut != .notDetermined { return false }
    return await withCheckedContinuation { suite in
      SFSpeechRecognizer.requestAuthorization { suite.resume(returning: $0 == .authorized) }
    }
  }

  init(
    frequence: Double,
    motsCles: [String],
    surTexte: @escaping ([String: Any]) -> Void,
    surErreur: @escaping (String) -> Void
  ) throws {
    guard let reconnaisseur = SFSpeechRecognizer(locale: Self.langue),
      let format = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: frequence, channels: 1, interleaved: false)
    else { throw FormatRefuse() }
    self.reconnaisseur = reconnaisseur
    self.format = format
    demande.shouldReportPartialResults = true
    demande.contextualStrings = motsCles
    demande.addsPunctuation = false
    #if !targetEnvironment(simulator)
      demande.requiresOnDeviceRecognition = true
    #endif
    tache = reconnaisseur.recognitionTask(with: demande) { [weak self] resultat, erreur in
      if let resultat {
        surTexte(Self.charge(resultat))
      }
      if let erreur, self?.termine != true {
        surErreur(String(describing: erreur))
      }
      if resultat?.isFinal == true || erreur != nil {
        self?.termine = true
        self?.fin?.resume()
        self?.fin = nil
      }
    }
  }

  func envoyer(_ echantillons: UnsafePointer<Float>, _ nombre: Int) {
    guard nombre > 0,
      let tampon = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(nombre)),
      let canal = tampon.floatChannelData?[0]
    else { return }
    canal.update(from: echantillons, count: nombre)
    tampon.frameLength = AVAudioFrameCount(nombre)
    demande.append(tampon)
  }

  func arreter() async {
    if termine { return }
    demande.endAudio()
    // The last text comes back with isFinal; a recogniser that never answers is not waited for.
    await withCheckedContinuation { (suite: CheckedContinuation<Void, Never>) in
      fin = suite
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
        self?.fin?.resume()
        self?.fin = nil
      }
    }
    tache?.cancel()
    tache = nil
  }

  /// The whole text so far, every time: the older recogniser revises everything until the end.
  private static func charge(_ resultat: SFSpeechRecognitionResult) -> [String: Any] {
    let transcription = resultat.bestTranscription
    let mots: [[String: Any]] = transcription.segments.map {
      ["mot": $0.substring, "debut": $0.timestamp, "fin": $0.timestamp + $0.duration]
    }
    return [
      "texte": transcription.formattedString,
      "definitif": resultat.isFinal,
      "mots": mots,
    ]
  }
}
