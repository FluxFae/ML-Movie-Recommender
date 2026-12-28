/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CF_ACCESS_TEAM_DOMAIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.svg' {
  const src: string;
  export default src;
}

declare module '*.jpg' {
  const src: string;
  export default src;
}
