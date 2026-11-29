// Cloudflare Workers bundles .md files as text (see apps/api/wrangler.jsonc "rules").
declare module '*.md' {
  const content: string;
  export default content;
}
