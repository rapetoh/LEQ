// The 3D city in a web view (docs/VILLE.md, « The 3D city »): the page from @leq/ville, commands
// in, events out. Commands sent before the page says it is ready wait in line. If the page's
// process dies (the system reclaims memory), the view reloads and the last scene is sent again;
// the host hears `pret` again and keeps its veil until the page says `visible`.
import PAGE from '@leq/ville/page'
import { lireEvenement, scriptCommande, type Commande, type Evenement } from '@leq/ville/protocole'
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'

import { couleurs } from '@/theme/tokens'

export interface PageVilleRef {
  envoyer(commande: Commande): void
}

type Props = {
  onEvenement?: (e: Evenement) => void
  style?: StyleProp<ViewStyle>
  /** The page takes touches (the map) or lets them through (a decor behind panels). */
  interactif?: boolean
  /** The ground shown while the page loads: the map's warm white, a scene's night blue. */
  fond?: string
}

const SOURCE = { html: PAGE, baseUrl: '' }

export const PageVille = forwardRef<PageVilleRef, Props>(function PageVille(
  { onEvenement, style, interactif = true, fond = couleurs.fondChaud },
  ref,
) {
  const vue = useRef<WebView>(null)
  const pret = useRef(false)
  const enAttente = useRef<Commande[]>([])
  /** The last scene asked for, to rebuild after a reload. */
  const derniereScene = useRef<Commande | null>(null)
  const [cle, setCle] = useState(0)
  // The page paints the host's ground from its first instant, so nothing lighter shows through.
  const avantChargement = `window.__fond=${JSON.stringify(fond)};document.documentElement.style.setProperty('--fond',${JSON.stringify(fond)});true;`

  const injecter = useCallback((c: Commande) => {
    vue.current?.injectJavaScript(scriptCommande(c))
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      envoyer(c: Commande) {
        if (c.type === 'carte' || c.type === 'decor' || c.type === 'apercu')
          derniereScene.current = c
        if (pret.current) injecter(c)
        else enAttente.current.push(c)
      },
    }),
    [injecter],
  )

  const surMessage = useCallback(
    (e: WebViewMessageEvent) => {
      const evenement = lireEvenement(e.nativeEvent.data)
      if (!evenement) return
      if (evenement.type === 'pret') {
        pret.current = true
        const file = enAttente.current.splice(0)
        // A page that reloads on its own says it is ready again, with nothing on it: the last
        // scene goes back.
        if (file.length === 0 && derniereScene.current) file.push(derniereScene.current)
        for (const c of file) injecter(c)
      }
      onEvenement?.(evenement)
    },
    [injecter, onEvenement],
  )

  const relancer = useCallback(() => {
    pret.current = false
    enAttente.current = derniereScene.current ? [derniereScene.current] : []
    setCle((k) => k + 1)
  }, [])

  return (
    <View
      style={[styles.cadre, { backgroundColor: fond }, style]}
      pointerEvents={interactif ? 'auto' : 'none'}
    >
      <WebView
        key={cle}
        ref={vue}
        source={SOURCE}
        injectedJavaScriptBeforeContentLoaded={avantChargement}
        originWhitelist={['*']}
        onMessage={surMessage}
        onContentProcessDidTerminate={relancer}
        onRenderProcessGone={relancer}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        style={[styles.vue, { backgroundColor: fond }]}
        containerStyle={[styles.vue, { backgroundColor: fond }]}
      />
    </View>
  )
})

const styles = StyleSheet.create({
  cadre: { overflow: 'hidden' },
  vue: { flex: 1 },
})
