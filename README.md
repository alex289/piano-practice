<p align="center">
  <img src="public/logo.png" width="112" height="112" alt="Piano keyboard with a green practice indicator">
</p>

# Piano Practice

Piano Practice is a self-hosted browser trainer for USB MIDI keyboards. Pick an exercise, play along on your piano, and get immediate feedback on the notes or timing. You can practice as a guest, or enable OpenID Connect sign-in to save your attempts.

- **Scales and modes** — Practice in any key, one or two octaves, ascending, descending, or both.
- **Chords and inversions** — Practice triads and seventh chords. The trainer checks the chord tones and the bass note.
- **Rhythm** — Play quarter notes, eighth notes, triplets, or syncopation against a metronome with a count-in.
- **Licks** — Transpose and practice a short blues turnaround.
- **Three ways to play** — Use a MIDI piano, click the on-screen keys, or play with your computer keyboard.

## Quick start

Install Docker with the Compose plugin, then run:

```sh
git clone https://github.com/alex289/piano-practice.git
cd piano-practice
docker compose up -d --build
```

1. Open [http://localhost:4187](http://localhost:4187) in desktop Chrome or Edge.
2. Plug the MIDI keyboard into the same computer as the browser. On a Yamaha P-115, use the **USB TO HOST** port.
3. Click **Connect piano**, grant MIDI access, pick an exercise, and press **Start**.

For on-screen chord practice, click each note and then click **Check chord**. With a MIDI device or computer keyboard, press the notes together. The **?** button shows keyboard shortcuts.

## Self-hosting

The container binds to loopback by default. Put an HTTPS reverse proxy in front of port `4187` and set `APP_URL` to the origin users will open. Web MIDI requires localhost or HTTPS. The browser reads and grades MIDI locally. The server stores summaries of completed signed-in attempts in SQLite.

For private testing from another computer, forward the loopback port over SSH and open the same localhost URL in Chrome:

```sh
ssh -N -L 4187:127.0.0.1:4187 user@your-server
```

The `practice-data` Docker volume stores accounts and attempt history. Back it up with the app stopped or use SQLite's online backup API. Migrations run automatically when the app opens the database.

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

See [Contributing](CONTRIBUTING.md) for checks and testing, and [Security](SECURITY.md) for private vulnerability reports.

## License

Piano Practice is available under the [MIT License](LICENSE).
