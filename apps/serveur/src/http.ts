// HTTP surface. Both processes answer GET /sante. Only temps-reel is reachable from the
// internet, so it carries the two public things: the WebSocket /debat, which runs one
// face-à-face per connection (Phase 8), and the static pages of apps/web, whose duel invitation
// must work without the application.
import {
  serve,
  upgradeWebSocket,
  type ServerType,
  type WebSocketServerLike,
} from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { routesAbonnements, type DependancesAbonnements } from './abonnements/routes.js'
import { WebSocketServer } from 'ws'
import type { Config, Processus } from './config.js'
import type { Canal, Conduite } from './debat/index.js'
import type { Logger } from './log.js'
import { routesVille, type DependancesVille } from './ville/routes.js'

/** Routes of apps/web that the browser may open directly: each one is answered with the page. */
export const CHEMINS_WEB = ['/duel/:jeton', '/confidentialite', '/conditions'] as const

export const MESSAGE_DEBAT_INDISPONIBLE = {
  type: 'indisponible',
  message: 'Le face-à-face arrive plus tard.',
} as const

/**
 * What Rebecca's assistant needs (admin): drafts she corrects, from her voice, her text, or for
 * some pages from nothing but what the app knows. Each operation answers a draft and writes
 * nothing; the admin saves what she keeps, under its own row-level security. Absent without an
 * OpenAI key.
 */
export interface DependancesAssistant {
  /** True when the token is a signed-in admin's. */
  estAdmin(jeton: string): Promise<boolean>
  transcrire(audio: { octets: Uint8Array; typeMime: string }): Promise<string>
  operations: Readonly<Record<string, OperationAssistant>>
}

export interface OperationAssistant {
  /** True when a draft can be made with nothing said or written (the grid's first draft). */
  accepteVide?: boolean
  executer(entree: { texte: string; parametres: Record<string, unknown> }): Promise<unknown>
}

/** Whisper takes up to 25 MB; five minutes of browser opus is far under it. */
const TAILLE_MAX_DICTEE = 20 * 1024 * 1024

/**
 * A draft can take a minute when it is sent back for correction. A space every few seconds
 * keeps the connection from looking idle to the proxy in front of the server, and a JSON reader
 * skips leading whitespace, so the answer stays one plain JSON document.
 */
export const BATTEMENT_ASSISTANT_MS = 5000

/** What /debat needs to run a session. Absent on a worker, and on a server without a database. */
export interface DependancesDebat {
  creerConduite(canal: Canal): Conduite
}

export function creerApplication(
  processus: Processus,
  dossierWeb?: string,
  debat?: DependancesDebat,
  dossierAdmin?: string,
  assistant?: DependancesAssistant,
  ville?: DependancesVille,
  abonnements?: DependancesAbonnements,
): Hono {
  const app = new Hono()

  // Store subscriptions: RevenueCat's webhook and the phone's call after a purchase
  // (src/abonnements). Absent without the RevenueCat keys.
  if (processus === 'temps-reel' && abonnements) routesAbonnements(app, abonnements)

  // La Ville: the judge of phrases, the characters' replies, the spoken lines, « Ton vrai
  // rendez-vous » (src/ville/routes.ts). Absent without a database or an OpenAI key.
  if (processus === 'temps-reel' && ville) routesVille(app, ville)

  // Rebecca's assistant: her voice or her text in, a draft out (path rules, exercises, the
  // grid). Nothing is written here; the admin saves what she keeps, under its own row-level
  // security.
  if (processus === 'temps-reel') {
    app.post('/admin-api/assistant/:operation', async (c) => {
      if (!assistant) return c.json({ ok: false, erreur: 'indisponible' }, 503)
      const jeton = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (jeton === '' || !(await assistant.estAdmin(jeton)))
        return c.json({ ok: false, erreur: 'interdit' }, 403)
      const operation = assistant.operations[c.req.param('operation')]
      if (!operation) return c.json({ ok: false, erreur: 'inconnue' }, 404)
      const taille = Number(c.req.header('content-length') ?? '0')
      if (taille > TAILLE_MAX_DICTEE) return c.json({ ok: false, erreur: 'trop_long' }, 413)
      const formulaire = await c.req.formData()
      const fichier = formulaire.get('audio')
      const brutTexte = formulaire.get('texte')
      const ecrit = typeof brutTexte === 'string' ? brutTexte.trim() : ''
      const audio =
        fichier instanceof File && fichier.size > 0
          ? {
              octets: new Uint8Array(await fichier.arrayBuffer()),
              typeMime: fichier.type || 'audio/webm',
            }
          : null
      if (!audio && ecrit === '' && !operation.accepteVide)
        return c.json({ ok: false, erreur: 'vide' }, 400)
      let parametres: Record<string, unknown> = {}
      try {
        const brut = formulaire.get('parametres')
        const lu: unknown = typeof brut === 'string' && brut !== '' ? JSON.parse(brut) : {}
        if (typeof lu === 'object' && lu !== null && !Array.isArray(lu))
          parametres = lu as Record<string, unknown>
      } catch {
        return c.json({ ok: false, erreur: 'parametres' }, 400)
      }

      const encodeur = new TextEncoder()
      const corps = new ReadableStream<Uint8Array>({
        async start(flux) {
          const battement = setInterval(
            () => flux.enqueue(encodeur.encode(' ')),
            BATTEMENT_ASSISTANT_MS,
          )
          try {
            const dit = audio ? await assistant.transcrire(audio) : ''
            const texte = [dit, ecrit].filter((x) => x !== '').join('\n')
            const resultat = await operation.executer({ texte, parametres })
            flux.enqueue(
              encodeur.encode(
                JSON.stringify({ ok: true, texte, ...(resultat as Record<string, unknown>) }),
              ),
            )
          } catch (erreur) {
            flux.enqueue(
              encodeur.encode(
                JSON.stringify({
                  ok: false,
                  erreur: 'echec',
                  detail: erreur instanceof Error ? erreur.message.slice(0, 300) : null,
                }),
              ),
            )
          } finally {
            clearInterval(battement)
            flux.close()
          }
        },
      })
      return new Response(corps, {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      })
    })
  }

  app.get('/sante', (c) => c.json({ ok: true, processus }))

  // Rebecca's space, under /admin on the same host. Everything it shows is behind a sign-in and
  // the admin role in row-level security, so serving the bundle publicly gives nothing away.
  // It comes before the public pages so that /admin is never swallowed by their fallback.
  if (processus === 'temps-reel' && dossierAdmin) {
    app.use(
      '/admin/*',
      serveStatic({ root: dossierAdmin, rewriteRequestPath: (c) => c.replace(/^\/admin/, '') }),
    )
    // Anything the bundle does not hold is a route of the space: same document, as a
    // single-page application needs.
    app.get('/admin', serveStatic({ path: `${dossierAdmin}/index.html` }))
    app.get('/admin/*', serveStatic({ path: `${dossierAdmin}/index.html` }))
  }

  if (processus === 'temps-reel' && dossierWeb) {
    // Whatever the build produced, served as it is. Listing the paths by hand is how the brand
    // mark ended up 404ing: a bundle grows files, and the list does not follow.
    // `serveStatic` calls the next handler when the file is not there, so /sante and /debat
    // are untouched.
    app.use('/*', serveStatic({ root: dossierWeb }))
    for (const chemin of CHEMINS_WEB) {
      app.get(chemin, serveStatic({ path: `${dossierWeb}/index.html` }))
    }
  }

  // A person who follows a cut or mistyped link (/duel without its token, a capital letter, a
  // trailing slash) read the API's JSON, « {"ok":false,"erreur":"introuvable"} » (2026-12-15).
  // A browser asking for a page gets the public site, which says what it can; the app and the
  // jobs, which ask for JSON, still get JSON.
  const pagePublique = processus === 'temps-reel' && dossierWeb ? `${dossierWeb}/index.html` : null
  const pageIntrouvable = pagePublique ? serveStatic({ path: pagePublique }) : null

  if (processus === 'temps-reel') {
    app.get(
      '/debat',
      upgradeWebSocket(() => {
        // Without the providers wired in (a worker, or a server with no database), the socket
        // says so plainly instead of hanging.
        if (!debat) {
          return {
            onOpen(_evenement, ws) {
              ws.send(JSON.stringify(MESSAGE_DEBAT_INDISPONIBLE))
              ws.close(1000, 'indisponible')
            },
          }
        }
        let conduite: Conduite | null = null
        return {
          onOpen(_evenement, ws) {
            conduite = debat.creerConduite({
              envoyer: (message) => ws.send(JSON.stringify(message)),
              fermer: () => ws.close(1000, 'fin'),
            })
          },
          onMessage(evenement) {
            const donnees = evenement.data
            if (typeof donnees !== 'string') return
            void conduite?.recevoir(donnees)
          },
          onClose() {
            // The session decides whether this was our cut; it always is, unless it had
            // already ended on its own. The promise is registered so a shutdown can wait for it.
            const fermeture = conduite?.surFermeture()
            if (fermeture) {
              fermeturesEnCours.add(fermeture)
              void fermeture.finally(() => fermeturesEnCours.delete(fermeture))
            }
            conduite = null
          },
        }
      }),
    )
  }

  app.notFound(async (c) => {
    const pageDemandee =
      c.req.method === 'GET' && (c.req.header('accept') ?? '').includes('text/html')
    if (pageIntrouvable && pageDemandee) {
      const page = await pageIntrouvable(c, async () => {})
      if (page) return page
    }
    return c.json({ ok: false, erreur: 'introuvable' }, 404)
  })
  app.onError((erreur, c) => {
    console.error(erreur)
    return c.json({ ok: false, erreur: 'erreur_serveur' }, 500)
  })

  return app
}

export interface ServeurHttp {
  fermer(): Promise<void>
}

/** Closing writes still in flight when the process was asked to stop. */
const fermeturesEnCours = new Set<Promise<void>>()

/**
 * Waits for every debate that was being closed to finish writing. A deploy used to terminate the
 * sockets and tear the pool down in the same breath, so those writes threw into a swallowed
 * catch and the sessions stayed open: the people mid-debate were then blocked for half an hour
 * and finally charged a slot for our own deploy.
 */
export async function attendreFermeturesDebats(): Promise<void> {
  await Promise.allSettled([...fermeturesEnCours])
}

export function demarrerHttp(
  config: Pick<Config, 'port' | 'processus' | 'dossierWeb' | 'dossierAdmin'>,
  log: Logger,
  debat?: DependancesDebat,
  assistant?: DependancesAssistant,
  ville?: DependancesVille,
  abonnements?: DependancesAbonnements,
): ServeurHttp {
  const app = creerApplication(
    config.processus,
    config.dossierWeb,
    debat,
    config.dossierAdmin,
    assistant,
    ville,
    abonnements,
  )
  const wss = new WebSocketServer({ noServer: true })
  // ws types `options.noServer` as `boolean | undefined`; Hono wants `noServer?: boolean`. Same
  // runtime shape, so the cast only bridges exactOptionalPropertyTypes.
  const serveurWs = wss as unknown as WebSocketServerLike
  const serveur: ServerType = serve(
    { fetch: app.fetch, port: config.port, hostname: '0.0.0.0', websocket: { server: serveurWs } },
    (info) => log.info({ port: info.port, processus: config.processus }, 'http demarre'),
  )
  return {
    fermer: () =>
      new Promise<void>((resolve) => {
        for (const client of wss.clients) client.terminate()
        wss.close()
        serveur.close(() => resolve())
      }),
  }
}
