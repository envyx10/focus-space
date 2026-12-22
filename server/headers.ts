/**
 * Security headers for every response the server sends. Same values as the [[headers]] block in netlify.toml
 * (headers.test.ts fails if the two drift apart; drop that check once Netlify is gone).
 *
 * The CSP allows only what the app loads: its own bundle, the YouTube player, Google Fonts and the Supabase
 * project. Frames: YouTube, plus the Spotify and Apple Podcasts embeds of a pasted podcast link. Images may come
 * from any https site (task descriptions are Markdown and can embed them). Images may be a blob too: the
 * whiteboard shrinks a pasted photo from one. Media may be a blob: the Settings
 * preview of a generated sound is a WAV made in memory. UCLA's CDN streams the English guided meditations of the Breathe view; SoundCloud's widget (script and frame) plays the Spanish ones. 'unsafe-inline' is for styles only (React style attributes).
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://w.soundcloud.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https://d1cy5zxxhbcbkk.cloudfront.net",
    'frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://embed.podcasts.apple.com https://w.soundcloud.com',
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.open-meteo.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}
