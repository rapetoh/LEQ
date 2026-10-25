import AVFoundation
import Foundation
import Speech

/// One listening session: frames in, words out, until `arreter`.
@available(iOS 26.0, *)
final class SessionEcoute {
  private static let langue = Locale(identifier: "fr_FR")

  private let transcriber: SpeechTranscriber
  private let analyzer: SpeechAnalyzer
  private let entree: AVAudioFormat
  private let sortie: AVAudioFormat
  private let convertisseur: AVAudioConverter?
  private let flux: AsyncStream<AnalyzerInput>.Continuation
  private var lecture: Task<Void, Never>?

  static func francaisDisponible() async -> Bool {
    let langues = await SpeechTranscriber.supportedLocales
    return langues.contains { $0.identifier(.bcp47) == langue.identifier(.bcp47) }
  }

  static func etat() async -> String {
    let langues = await SpeechTranscriber.supportedLocales
    let installees = await SpeechTranscriber.installedLocales
    let francais = langues.filter { $0.identifier.hasPrefix("fr") }.map { $0.identifier(.bcp47) }
    return "disponible \(SpeechTranscriber.isAvailable), \(langues.count) langues, fr \(francais), installées \(installees.count)"
  }

  init(
    frequence: Double,
    motsCles: [String],
    surTexte: @escaping ([String: Any]) -> Void,
    surErreur: @escaping (String) -> Void
  ) async throws {
    transcriber = SpeechTranscriber(
      locale: Self.langue,
      transcriptionOptions: [],
      reportingOptions: [.volatileResults],
      attributeOptions: [.audioTimeRange]
    )
    // The French model is downloaded once by the system, then kept on the phone.
    if let installation = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
      try await installation.downloadAndInstall()
    }
    analyzer = SpeechAnalyzer(modules: [transcriber])
    if !motsCles.isEmpty {
      let contexte = AnalysisContext()
      contexte.contextualStrings[.general] = motsCles
      try await analyzer.setContext(contexte)
    }
    guard
      let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber]),
      let source = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: frequence, channels: 1, interleaved: false)
    else { throw FormatRefuse() }
    entree = source
    sortie = format
    convertisseur = source == format ? nil : AVAudioConverter(from: source, to: format)

    let (sequence, continuation) = AsyncStream<AnalyzerInput>.makeStream()
    flux = continuation
    let transcriber = self.transcriber
    lecture = Task {
      do {
        for try await resultat in transcriber.results {
          surTexte(Self.charge(resultat))
        }
      } catch {
        surErreur(String(describing: error))
      }
    }
    try await analyzer.start(inputSequence: sequence)
  }

  /// Copies the frame at once: the pointer belongs to the JavaScript array and is only valid
  /// during the call.
  func envoyer(_ echantillons: UnsafePointer<Float>, _ nombre: Int) {
    guard nombre > 0,
      let tampon = AVAudioPCMBuffer(pcmFormat: entree, frameCapacity: AVAudioFrameCount(nombre)),
      let canal = tampon.floatChannelData?[0]
    else { return }
    canal.update(from: echantillons, count: nombre)
    tampon.frameLength = AVAudioFrameCount(nombre)
    guard let convertisseur else {
      flux.yield(AnalyzerInput(buffer: tampon))
      return
    }
    let capacite = AVAudioFrameCount(Double(nombre) * sortie.sampleRate / entree.sampleRate) + 64
    guard let converti = AVAudioPCMBuffer(pcmFormat: sortie, frameCapacity: capacite) else { return }
    var donne = false
    var erreur: NSError?
    convertisseur.convert(to: converti, error: &erreur) { _, statut in
      if donne {
        statut.pointee = .noDataNow
        return nil
      }
      donne = true
      statut.pointee = .haveData
      return tampon
    }
    if erreur == nil, converti.frameLength > 0 { flux.yield(AnalyzerInput(buffer: converti)) }
  }

  func arreter() async {
    flux.finish()
    try? await analyzer.finalizeAndFinishThroughEndOfInput()
    await lecture?.value
    lecture = nil
  }

  /// `{ texte, definitif, mots: [{ mot, debut, fin }] }`, times in seconds from the first frame.
  private static func charge(_ resultat: SpeechTranscriber.Result) -> [String: Any] {
    var mots: [[String: Any]] = []
    for run in resultat.text.runs {
      guard let plage = run.audioTimeRange else { continue }
      let mot = String(resultat.text[run.range].characters)
        .trimmingCharacters(in: .whitespacesAndNewlines)
      if mot.isEmpty { continue }
      mots.append(["mot": mot, "debut": plage.start.seconds, "fin": plage.end.seconds])
    }
    return [
      "texte": String(resultat.text.characters),
      "definitif": resultat.isFinal,
      "mots": mots,
    ]
  }
}

struct FormatRefuse: Error, CustomStringConvertible {
  var description: String { "No audio format accepted by the French transcriber." }
}
