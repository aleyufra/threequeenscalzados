interface ImportMetaEnv {
  /** ID de medición de Google Analytics 4 (G-XXXXXXXXXX). Si falta o es el placeholder, no se carga GA. */
  readonly PUBLIC_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
