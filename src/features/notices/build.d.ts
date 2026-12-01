export {}

declare global {
  /** The build's id (vite.config.ts); empty in dev and tests, where there is no /version.json to compare with. */
  const __BUILD_ID__: string
}
