/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string | undefined
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string | undefined
  /** The server, for a dev build; empty in production, where the admin is served by it. */
  readonly VITE_SERVEUR_URL: string | undefined
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
