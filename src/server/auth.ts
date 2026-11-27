import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { genericOAuth } from 'better-auth/plugins'
import { database } from './db'
import * as schema from './schema'

export const appOrigin = new URL(process.env.APP_URL || 'http://localhost:4187').origin

function setupAuth() {
  const {
    POCKET_ID_DISCOVERY_URL: discoveryUrl,
    POCKET_ID_CLIENT_ID: clientId,
    POCKET_ID_CLIENT_SECRET: clientSecret,
    BETTER_AUTH_SECRET: secret,
  } = process.env
  if (!discoveryUrl && !clientId && !clientSecret) return null
  if (!discoveryUrl || !clientId || !clientSecret || !secret || secret.length < 32) {
    throw new Error(
      'Pocket ID requires a discovery URL, client ID, client secret, and BETTER_AUTH_SECRET of at least 32 characters',
    )
  }
  return betterAuth({
    appName: 'Piano Practice',
    baseURL: appOrigin,
    secret,
    database: drizzleAdapter(database().db, { provider: 'sqlite', schema }),
    account: { encryptOAuthTokens: true },
    plugins: [
      genericOAuth({
        config: [
          {
            providerId: 'pocket-id',
            clientId,
            clientSecret,
            discoveryUrl,
            scopes: ['openid', 'profile', 'email'],
            pkce: true,
          },
        ],
      }),
    ],
  })
}

let instance: ReturnType<typeof setupAuth> | undefined
export function getAuth() {
  if (instance === undefined) instance = setupAuth()
  return instance
}
