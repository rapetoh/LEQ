import ExpoModulesCore

// The words of the voice games, on the phone, as they are said. Apple's SpeechAnalyzer when the
// phone has it (iOS 26 and later, a recent iPhone), the older SFSpeechRecognizer on the device
// otherwise, and on the simulator, where SpeechAnalyzer never runs. The microphone stays with
// react-native-audio-api (ADR-007): the game hands its frames over with `envoyer`, so this
// module never opens an audio session of its own.
// Checked on a Mac with SpeechAnalyzer on 2026-10-24: a word comes back 0.1 to 0.2 s after it is
// said, « en fait » and « voilà » included; « euh » is never written, by design of the model.
public class LeqEcouteModule: Module {
  private var session: AnyObject?

  public func definition() -> ModuleDefinition {
    Name("LeqEcoute")

    Events("onTexte", "onErreur")

    /// True when this phone can recognise French on the device.
    AsyncFunction("disponible") { () async -> Bool in
      if #available(iOS 26.0, *), await SessionEcoute.francaisDisponible() { return true }
      return SessionAncienne.possible()
    }

    /// What the system says about French on this phone, for the diagnostic screen.
    AsyncFunction("etat") { () async -> String in
      var etat = "ancien \(SessionAncienne.possible())"
      if #available(iOS 26.0, *) { etat += ", " + (await SessionEcoute.etat()) }
      return etat
    }

    /// Asks ahead what `demarrer` needs, so a spoken step asks its permissions when the person
    /// starts it, never after its preparation: nothing more when iOS 26 recognises French on the
    /// device, the speech permission otherwise. True when listening can start.
    AsyncFunction("autoriser") { () async -> Bool in
      if #available(iOS 26.0, *), await SessionEcoute.francaisDisponible() { return true }
      guard SessionAncienne.possible() else { return false }
      return await SessionAncienne.autoriser()
    }

    /// Opens a session for audio at `frequence` Hz, mono. `motsCles` are words the game expects
    /// (a word to place, the words of a text to read): the recogniser leans towards them.
    AsyncFunction("demarrer") { (frequence: Double, motsCles: [String]) async throws in
      await self.fermer()
      let surTexte: ([String: Any]) -> Void = { [weak self] charge in
        self?.sendEvent("onTexte", charge)
      }
      let surErreur: (String) -> Void = { [weak self] message in
        self?.sendEvent("onErreur", ["message": message])
      }
      if #available(iOS 26.0, *), await SessionEcoute.francaisDisponible() {
        self.session = try await SessionEcoute(
          frequence: frequence, motsCles: motsCles, surTexte: surTexte, surErreur: surErreur)
        return
      }
      guard SessionAncienne.possible() else { throw EcouteIndisponible() }
      guard await SessionAncienne.autoriser() else { throw EcouteRefusee() }
      self.session = try SessionAncienne(
        frequence: frequence, motsCles: motsCles, surTexte: surTexte, surErreur: surErreur)
    }

    /// One frame of the microphone, Float32 in [-1, 1], as the recorder gave it.
    Function("envoyer") { (echantillons: Float32Array) in
      let pointeur = echantillons.rawPointer.assumingMemoryBound(to: Float.self)
      if #available(iOS 26.0, *), let session = self.session as? SessionEcoute {
        session.envoyer(pointeur, echantillons.length)
      } else if let session = self.session as? SessionAncienne {
        session.envoyer(pointeur, echantillons.length)
      }
    }

    /// Ends the session; the last words come back as a final text before the promise resolves.
    AsyncFunction("arreter") { () async in
      await self.fermer()
    }
  }

  private func fermer() async {
    let session = self.session
    self.session = nil
    if #available(iOS 26.0, *), let session = session as? SessionEcoute {
      await session.arreter()
    } else if let session = session as? SessionAncienne {
      await session.arreter()
    }
  }
}

struct EcouteIndisponible: Error, CustomStringConvertible {
  var description: String { "No on-device French recognition on this phone." }
}

struct EcouteRefusee: Error, CustomStringConvertible {
  var description: String { "Speech recognition permission refused." }
}
