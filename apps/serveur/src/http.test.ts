import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { creerApplication } from './http.js'

// The public pages of apps/web are served by the internet-facing process, and only by it: a
// duel invitation has to open in a browser that never installed the application.

const PAGE = '<!doctype html><title>LEQ</title>'
let dossier: string
let relatif: string
let dossierAdmin: string
let relatifAdmin: string

beforeAll(async () => {
  dossier = await mkdtemp(path.join(os.tmpdir(), 'leq-web-'))
  await writeFile(path.join(dossier, 'index.html'), PAGE)
  await writeFile(path.join(dossier, 'favicon.svg'), '<svg/>')
  await mkdir(path.join(dossier, 'assets'))
  await writeFile(path.join(dossier, 'assets', 'index.css'), 'body{}')
  await mkdir(path.join(dossier, 'marque'))
  await writeFile(path.join(dossier, 'marque', 'icone.png'), 'png')
  // serveStatic resolves against the working directory, the way the image does.
  relatif = path.relative(process.cwd(), dossier)

  dossierAdmin = await mkdtemp(path.join(os.tmpdir(), 'leq-admin-'))
  await writeFile(path.join(dossierAdmin, 'index.html'), '<!doctype html><title>Espace</title>')
  await writeFile(path.join(dossierAdmin, 'favicon.svg'), '<svg/>')
  await mkdir(path.join(dossierAdmin, 'assets'))
  await writeFile(path.join(dossierAdmin, 'assets', 'index.js'), 'export {}')
  await mkdir(path.join(dossierAdmin, 'marque'))
  await writeFile(path.join(dossierAdmin, 'marque', 'icone.png'), 'png')
  relatifAdmin = path.relative(process.cwd(), dossierAdmin)
})

afterAll(async () => {
  await rm(dossier, { recursive: true, force: true })
  await rm(dossierAdmin, { recursive: true, force: true })
})

describe("Rebecca's space", () => {
  const espace = () => creerApplication('temps-reel', relatif, undefined, relatifAdmin)

  it('answers /admin and every route under it with the page', async () => {
    for (const chemin of ['/admin', '/admin/theses', '/admin/defis/nouveau']) {
      const reponse = await espace().request(chemin)
      expect(reponse.status).toBe(200)
      await expect(reponse.text()).resolves.toContain('<title>Espace</title>')
    }
  })

  it('serves its bundle from under the same prefix, which is what the build writes', async () => {
    expect((await espace().request('/admin/assets/index.js')).status).toBe(200)
    expect((await espace().request('/admin/favicon.svg')).status).toBe(200)
    expect((await espace().request('/admin/marque/icone.png')).status).toBe(200)
  })

  it('does not shadow the public pages', async () => {
    expect((await espace().request('/duel/abc')).status).toBe(200)
    expect((await espace().request('/sante')).status).toBe(200)
  })

  it('serves nothing when no space was built into the image', async () => {
    const app = creerApplication('temps-reel', relatif)
    expect((await app.request('/admin')).status).toBe(404)
  })

  it('never serves it from the worker', async () => {
    const app = creerApplication('worker', relatif, undefined, relatifAdmin)
    expect((await app.request('/admin')).status).toBe(404)
  })
})

describe('the health route', () => {
  it('answers on both processes, saying which one it is', async () => {
    for (const processus of ['worker', 'temps-reel'] as const) {
      const reponse = await creerApplication(processus).request('/sante')
      expect(reponse.status).toBe(200)
      await expect(reponse.json()).resolves.toEqual({ ok: true, processus })
    }
  })
})

describe('the debate socket', () => {
  it('is offered only by the process the internet can reach', async () => {
    const ouvrier = await creerApplication('worker').request('/debat', {
      headers: { Upgrade: 'websocket' },
    })
    expect(ouvrier.status).toBe(404)
  })
})

describe('the public pages', () => {
  it('answers the duel invitation with the page itself, whatever the token', async () => {
    const app = creerApplication('temps-reel', relatif)
    const reponse = await app.request('/duel/8f3a2b1c')
    expect(reponse.status).toBe(200)
    await expect(reponse.text()).resolves.toContain('<title>LEQ</title>')
  })

  it('answers the legal pages the stores ask for', async () => {
    const app = creerApplication('temps-reel', relatif)
    for (const chemin of ['/confidentialite', '/conditions']) {
      expect((await app.request(chemin)).status).toBe(200)
    }
  })

  it('serves whatever the build produced, not a hand-written list of paths', async () => {
    const app = creerApplication('temps-reel', relatif)
    expect((await app.request('/assets/index.css')).status).toBe(200)
    expect((await app.request('/favicon.svg')).status).toBe(200)
    // The brand mark: a file added to the bundle after the routes were written.
    expect((await app.request('/marque/icone.png')).status).toBe(200)
  })

  it('leaves the health route alone while serving the bundle from the root', async () => {
    const app = creerApplication('temps-reel', relatif)
    const reponse = await app.request('/sante')
    expect(reponse.status).toBe(200)
    await expect(reponse.json()).resolves.toMatchObject({ ok: true })
  })

  it('answers a cut or mistyped link with the page, and the API with JSON', async () => {
    const app = creerApplication('temps-reel', relatif)
    const html = { headers: { accept: 'text/html,application/xhtml+xml' } }
    for (const chemin of ['/duel', '/duel/', '/Confidentialite', '/nimporte']) {
      const reponse = await app.request(chemin, html)
      expect(reponse.status, chemin).toBe(200)
      await expect(reponse.text()).resolves.toContain('<title>LEQ</title>')
    }
    const api = await app.request('/nimporte')
    expect(api.status).toBe(404)
    await expect(api.json()).resolves.toEqual({ ok: false, erreur: 'introuvable' })
    expect((await app.request('/nimporte', { ...html, method: 'POST' })).status).toBe(404)
  })

  it('serves nothing when no bundle was built into the image', async () => {
    const app = creerApplication('temps-reel')
    expect((await app.request('/duel/8f3a2b1c')).status).toBe(404)
  })

  it('never serves them from the worker, which is not reachable from the internet', async () => {
    const app = creerApplication('worker', relatif)
    expect((await app.request('/duel/8f3a2b1c')).status).toBe(404)
    expect((await app.request('/confidentialite')).status).toBe(404)
  })
})

describe('POST /admin-api/assistant/:operation', () => {
  const formulaire = (texte: string, parametres?: string) => {
    const corps = new FormData()
    corps.append('texte', texte)
    if (parametres !== undefined) corps.append('parametres', parametres)
    return corps
  }
  const assistant = {
    estAdmin: async (jeton: string) => jeton === 'admin',
    transcrire: async () => 'dit à voix haute',
    operations: {
      exercices: {
        executer: async ({ texte }: { texte: string }) => ({
          propositions: [],
          incompris: [texte],
        }),
      },
      grille: {
        accepteVide: true,
        executer: async ({ parametres }: { parametres: Record<string, unknown> }) => ({
          proposition: parametres,
        }),
      },
      casse: {
        executer: async () => {
          throw new Error('le modèle ne répond pas')
        },
      },
    },
  }
  const appeler = (operation: string, corps: FormData, jeton = 'admin') =>
    creerApplication('temps-reel', undefined, undefined, undefined, assistant).request(
      `/admin-api/assistant/${operation}`,
      { method: 'POST', headers: { authorization: `Bearer ${jeton}` }, body: corps },
    )

  it('says it is unavailable without a key', async () => {
    const app = creerApplication('temps-reel')
    const r = await app.request('/admin-api/assistant/exercices', {
      method: 'POST',
      body: formulaire('x'),
    })
    expect(r.status).toBe(503)
  })

  it('refuses anyone who is not the admin', async () => {
    const app = creerApplication('temps-reel', undefined, undefined, undefined, assistant)
    const sans = await app.request('/admin-api/assistant/exercices', {
      method: 'POST',
      body: formulaire('x'),
    })
    expect(sans.status).toBe(403)
    expect((await appeler('exercices', formulaire('x'), 'quelquun')).status).toBe(403)
  })

  it('answers the admin with the draft and what was read', async () => {
    const r = await appeler('exercices', formulaire('cinq phrases lentes'))
    expect(r.status).toBe(200)
    expect(JSON.parse(await r.text())).toEqual({
      ok: true,
      texte: 'cinq phrases lentes',
      propositions: [],
      incompris: ['cinq phrases lentes'],
    })
  })

  it('asks for something to read, unless the operation drafts from nothing', async () => {
    expect((await appeler('exercices', formulaire('   '))).status).toBe(400)
    const grille = await appeler('grille', formulaire('', '{"version":2}'))
    expect(JSON.parse(await grille.text())).toEqual({
      ok: true,
      texte: '',
      proposition: { version: 2 },
    })
  })

  it('names an unknown operation and unreadable parameters', async () => {
    expect((await appeler('inconnue', formulaire('x'))).status).toBe(404)
    expect((await appeler('grille', formulaire('', '{pas du json'))).status).toBe(400)
  })

  it('says the draft failed inside the answer, once the stream has started', async () => {
    const r = await appeler('casse', formulaire('x'))
    expect(r.status).toBe(200)
    expect(JSON.parse(await r.text())).toMatchObject({ ok: false, erreur: 'echec' })
  })
})
