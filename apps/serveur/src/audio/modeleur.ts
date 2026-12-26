// Reshapes a spoken line for « Le ton juste »: ffmpeg turns the MP3 into a WAV, Praat narrows or
// widens its melody and slows it (prosodie/modeler.py), ffmpeg makes an MP3 of it again. The
// melody and the pace change; the voice does not.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

import type { Facteurs, Remodeleur } from '../ville/registres.js'

const executer = promisify(execFile)

export interface OptionsModeleur {
  ffmpegPath?: string
  pythonPath?: string
  /** prosodie/modeler.py */
  scriptPath: string
  delaiMs?: number
}

/** The arguments of modeler.py for one reshaping. */
export function argumentsModeleur(
  scriptPath: string,
  entree: string,
  sortie: string,
  f: Facteurs,
): string[] {
  return [
    scriptPath,
    '--entree',
    entree,
    '--sortie',
    sortie,
    '--melodie',
    f.melodie.toFixed(3),
    '--tempo',
    f.tempo.toFixed(3),
  ]
}

export function remodeleurPraat(o: OptionsModeleur): Remodeleur {
  const ffmpeg = o.ffmpegPath ?? 'ffmpeg'
  const python = o.pythonPath ?? 'python3'
  const timeout = o.delaiMs ?? 20_000
  return async (audio, facteurs) => {
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'leq-modeleur-'))
    try {
      const mp3 = path.join(dossier, 'entree.mp3')
      const wav = path.join(dossier, 'entree.wav')
      const modele = path.join(dossier, 'modele.wav')
      const sortie = path.join(dossier, 'sortie.mp3')
      await writeFile(mp3, audio)
      await executer(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp3, '-ac', '1', wav], {
        timeout,
      })
      await executer(python, argumentsModeleur(o.scriptPath, wav, modele, facteurs), {
        timeout,
      })
      await executer(
        ffmpeg,
        [
          '-y',
          '-loglevel',
          'error',
          '-i',
          modele,
          '-codec:a',
          'libmp3lame',
          '-b:a',
          '128k',
          sortie,
        ],
        { timeout },
      )
      return new Uint8Array(await readFile(sortie))
    } finally {
      await rm(dossier, { recursive: true, force: true })
    }
  }
}
