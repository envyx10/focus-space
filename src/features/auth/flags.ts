/**
 * Whether this build offers accounts: on in the self-hosted build (`--mode server`, .env.server), where server/
 * answers /api/auth/. Off in the Netlify build, which has no server behind it. Even when on, the page asks the server
 * (/api/account/config) and shows nothing until BETTER_AUTH_SECRET is set there.
 */
export const SIGN_IN_ON = import.meta.env.VITE_ACCOUNTS === '1'

/** Whether this build comes with the landing, at /conoce: the self-hosted one does (`build:server`), Netlify's doesn't. */
export const LANDING_ON = SIGN_IN_ON
