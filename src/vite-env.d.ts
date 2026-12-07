/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_GOLD_OBSERVATION_SHADOW?: 'true' | 'false';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
