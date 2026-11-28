# Setup and configuration

## Playing an exercise

On a Yamaha P-115, connect the **USB TO HOST** port to the computer running Chrome or Edge. You can also play with the on-screen keys or your computer keyboard. Hover over controls to see their shortcuts, or press **?** for the shortcut list.

- **Scales** — Use **Show whole scale** before starting to see the whole note sequence and highlight its keys.
- **Chords** — **Across keyboard** moves through the selected inversions in every register that fits the 88-key range. **Chromatic** plays through all 12 roots for each selected inversion. Both check the octave of the bass note. **One register** accepts the right inversion in any octave. Play each chord together, or select the notes on-screen and click **Check chord**.
- **Licks** — Choose a phrase, change its root to transpose it, and use **Listen** to hear its phrasing at the current tempo.
- **Queue** — Use **Add to queue** in Exercise setup, then **Start queue**. Advance from the results screen with **Next exercise** or turn on auto-advance. The list stays in this browser.
- **Backing** — Pick a bass groove or bass and chords and set the volume. It plays while you practice at the displayed BPM. The metronome can be switched independently.

## Self-hosting

The container binds to loopback by default. Put an HTTPS reverse proxy in front of port `4187` and set `APP_URL` to the origin users will open. Web MIDI requires localhost or HTTPS. The browser reads and grades MIDI locally. The server stores summaries of completed signed-in attempts in SQLite.

For private testing from another computer, forward the loopback port over SSH and open the same localhost URL in Chrome:

```sh
ssh -N -L 4187:127.0.0.1:4187 user@your-server
```

The `practice-data` Docker volume stores accounts and attempt history. Back it up with the app stopped or use SQLite's online backup API. Migrations run automatically when the app opens the database.

### Use a published image

Once a [GitHub release](https://github.com/alex289/piano-practice/releases) is available, set `PIANO_IMAGE=ghcr.io/alex289/piano-practice:latest` in `.env`, then run:

```sh
docker compose up -d --pull always --no-build
```

Use the release number without the `v` to pin a version, for example `ghcr.io/alex289/piano-practice:0.1.0`. Updating the image reuses the existing `practice-data` volume.

### Optional OIDC single sign-on

Piano Practice supports one configurable OpenID Connect provider per deployment, such as Pocket ID, Authentik, Keycloak, or Okta. Configure a provider client that supports discovery, signed ID tokens, the authorization code flow with PKCE, and an email claim. Use the provider to control which accounts may sign in.

1. Copy `.env.example` to `.env` and set `APP_URL` to the exact origin, including any port.
2. Register `<APP_URL>/api/auth/callback/oidc` as the client's redirect URI. If you change `OIDC_PROVIDER_ID`, use that value as the final path segment.
3. Fill in the settings below and run `docker compose up -d`.

| Setting                  | Value                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `OIDC_DISCOVERY_URL`     | The provider's full discovery URL, commonly ending in `/.well-known/openid-configuration`.                 |
| `OIDC_CLIENT_ID`         | The registered client's ID.                                                                                |
| `OIDC_CLIENT_SECRET`     | The client secret. Leave blank for a public client configured with `none`.                                 |
| `OIDC_PROVIDER_ID`       | Defaults to `oidc`. Keep it stable for an existing issuer and use a different slug when switching issuers. |
| `OIDC_TOKEN_AUTH_METHOD` | `client_secret_post` (default), `client_secret_basic`, or `none` for a public client.                      |
| `BETTER_AUTH_SECRET`     | A stable secret of at least 32 characters. Generate one with `openssl rand -hex 32`.                       |

Leave the discovery URL and client credentials blank for guest-only mode. Existing deployments using `POCKET_ID_*` variables can keep their current configuration and `/api/auth/callback/pocket-id` URL. When migrating those settings to `OIDC_*`, set `OIDC_PROVIDER_ID=pocket-id` to retain existing account and callback identifiers.

## Development

Use Node.js 26 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev --host 127.0.0.1 --port 4187
```

The development command reads `.env` if present. The app uses TanStack Start, React, Tailwind CSS, Base UI, Better Auth, and SQLite through Drizzle. Nitro packages the production build as a standalone Node server that runs in Docker.

See [Contributing](../CONTRIBUTING.md) for checks and testing, and [Security](../SECURITY.md) for private vulnerability reports.
