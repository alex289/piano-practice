# Piano Practice

A browser-based piano trainer for scales and modes, chord inversions, rhythm, and a transposable blues lick. Play on a USB MIDI keyboard, the on-screen keys, or your computer keyboard. Notes are graded in the browser. Signed-in practice summaries are stored in SQLite.

## Run in Docker

From this directory:

```sh
docker compose up -d --build
docker compose ps
```

The service listens on loopback at port 4187. If Docker is running on the same computer as Chrome, open `http://localhost:4187`. If Docker is on a VPS, run this command **on the computer connected to your piano** and leave the terminal open:

```sh
ssh -N -L 4187:127.0.0.1:4187 alex@YOUR_VPS
```

Then open `http://localhost:4187` in desktop Chrome. Plug the P-115's USB TO HOST port into that computer, click **Connect piano**, and grant MIDI access. Press **Start** to grade an exercise. For on-screen chord practice, click the notes to select them and then click **Check chord**. For MIDI and computer keys, press the chord together.

For a network URL, put a reverse proxy with HTTPS in front of port 4187. Set `APP_URL` to the exact browser-facing origin, without a trailing path. Chrome needs HTTPS or localhost for Web MIDI. The container does not need access to USB hardware.

## Enable Pocket ID

Guest practice works immediately. To enable persistent history:

1. Create a **confidential** OIDC client in Pocket ID. Add `http://localhost:4187/api/auth/callback/pocket-id` as the callback URL for the SSH tunnel. If using a reverse proxy, use `https://YOUR_PIANO_HOST/api/auth/callback/pocket-id` instead. Enable PKCE if the client shows a PKCE setting.
2. On the client's Access tab, allow your user group.
3. Copy `.env.example` to `.env` and set the Pocket ID discovery URL, client ID, client secret, and `BETTER_AUTH_SECRET`. Generate the latter with `openssl rand -hex 32`. Keep the secret stable across restarts. Set `APP_URL` to the same origin as the callback you registered.
4. Run `docker compose up -d` to recreate the service with those values.

SQLite migrations run automatically on first use. The named `practice-data` volume persists across rebuilds and restarts. A plain `docker compose down` keeps the volume.

## Development

Use Node 26 and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile --ignore-scripts`, then `pnpm dev --host 127.0.0.1 --port 4187`. The development command reads `.env` if present.

Run `pnpm build && pnpm check && pnpm lint && pnpm format:check && pnpm test` to validate. Use `pnpm format` to apply Oxfmt, and `pnpm db:generate` to generate a migration after editing the schema.

Nitro packages TanStack Start's Vite build as a standalone Node server at `.output/server/index.mjs`. The Docker image runs that entry point to serve the frontend and the Pocket ID and practice-history API routes.

MVP scope includes one-hand scale note matching, chord voicings graded by pitch classes and bass, four rhythm patterns with a four-beat count-in, and one built-in lick. Custom exercise authoring, fingering, and staff notation are outside this first build.
