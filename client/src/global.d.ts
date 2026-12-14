interface Window {
  RUNTIME_ENVIRONMENT_VARIABLES: Record<string, string> | undefined
}

interface WindowEventMap {
  'local-storage': StorageEvent
}

// Build-time configuration injected by Vite's `define` (see vite.config.mts).
declare const __BUILD_TIME_ENV__: Record<string, string | undefined>
