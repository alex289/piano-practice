# Setup and configuration

## Playing an exercise

On a Yamaha P-115, connect the **USB TO HOST** port to the computer running Chrome or Edge. Once the browser has allowed MIDI, the app connects on load and remembers the input you picked. The MIDI button in the header shows the connection, the last note received, and the range played. You can also play with the on-screen keys or the computer keyboard (**A**–**K**, **Z**/**X** to shift the octave). Hover over a control to see its shortcut, or press **?** for the full list.

- **Scales** — Major, the modes, harmonic and melodic minor, the blues, pentatonic, whole-tone, and altered scales, over one to four octaves from the start note you choose. Notes are spelled for the key, so F♯ major shows E♯ rather than F. Use **Preview** to see the whole scale on the keyboard before you start, and turn on fingering in Preferences to see standard major-scale fingers for either hand.
- **Chords** — **Across keyboard** moves through the selected inversions in every register that fits your keyboard. **Chromatic** plays them in all 12 roots. Both check the octave of the bass note. **One register** accepts the right inversion in any octave. **Arpeggio** asks for the chord tones one at a time. **ii–V–I** and **Minor ii–V–i** practice the progression with smooth voice leading. Play each chord together, or select the notes on-screen and click **Check chord**.
- **Licks** — Choose a phrase, change its root to transpose it, and use **Listen** to hear its phrasing at the current tempo, with an optional count-in, backing, and loop. Practice the whole lick or one bar at a time.
- **In time** — Scales and licks normally wait for each note. Turn on **In time** to play against a one-bar count-in at the current tempo instead. Each note is graded against its beat, and the results show whether you tended to rush or drag. With a swing feel, which licks and the blues scale use by default, offbeat eighths are expected late in the beat, the way the backing plays them.
- **Backing** — Pick a bass groove or bass and chords, a straight or swing feel, and the volume. It plays while you practice at the displayed BPM. The metronome can be switched on independently.
- **Queue** — Use **Add to queue** in Exercise setup, or **Add in all 12 keys** to queue the exercise in every key, in the key order set in Preferences. Then open history and choose **Start queue**. Advance from the results with **Next exercise**, skip ahead during an exercise, or turn on auto-advance, optionally only after 90% accuracy. The queue stays in this browser.
- **History** — Signed-in attempts are saved to your account. Without sign-in, attempts are kept in this browser unless you turn that off in Preferences, and can be added to your account after you sign in. The history panel shows your best accuracy and tempo in each key for the current exercise. You can export it as JSON or CSV and delete single attempts or everything.

### Preferences

Open **Preferences** from the menu or with **,**. Settings are saved in this browser. They include your keyboard size (88, 76, 61, or 49 keys), playing a note to start, sounding a silent MIDI controller through the app, the key order for **Next key**, repeating automatically after results, a tempo ladder that raises the BPM after a timed run at 90% or better, keeping the screen awake, sound levels, and turning off single-key shortcuts or the computer-key piano.

### Install as an app (PWA)

When served over HTTPS (or `localhost`), Piano Practice can be installed on your phone or desktop as a standalone web app:

- **Android and desktop Chromium**: choose **Install app** from the settings menu (or the browser's install prompt).
- **iPhone and iPad**: open **Share → Add to Home Screen** (also listed under **Install app** in the settings menu).

The app shell and assets are cached by a service worker so you can open the installed app and practice offline. Signed-in attempts completed offline stay queued in the browser and sync when the connection returns.

### How playing is graded

- Each note counts as correct or as a mistake. Accuracy is correct notes divided by everything you played.
- In a chord, the notes you play within the chord roll tolerance (120 ms by default) count as one chord. It is graded as soon as you hold the right notes. Letting go of a note before playing the rest is reported as an arpeggio.
- In time, a note counts when it lands within a seventh of a beat of its target, up to 160 ms.
- If on-time playing reads as late, open Preferences and choose **Calibrate**: play along to eight clicks at 80 BPM, and your typical offset becomes the timing adjustment. Bluetooth audio and some audio interfaces add delay that this corrects.

## Self-hosting

The container binds to loopback by default. Put an HTTPS reverse proxy in front of port `4187` and set `APP_URL` to the origin users will open. Web MIDI works only in a [secure context](#midi-troubleshooting), so a remote host needs HTTPS. The browser reads and grades MIDI locally.

For private testing from another computer, forward the loopback port over SSH and open the same localhost URL in Chrome:

```sh
ssh -N -L 4187:127.0.0.1:4187 user@your-server
```

`GET /api/health` returns `{"ok":true}` when the app can reach SQLite. It returns HTTP 503 with an `error` message, which is also written to the container log, when the database is unavailable or the OIDC settings are incomplete. The Compose health check uses it, so `docker compose ps` shows the result.

### Reverse proxy

Both examples terminate HTTPS and forward to the loopback port. Set `APP_URL=https://piano.example.com` to match, then run `docker compose up -d`.

[Caddy](https://caddyserver.com/) obtains certificates automatically and forwards the client headers by default:

```caddy
piano.example.com {
	reverse_proxy 127.0.0.1:4187
}
```

Nginx, with certificates from Certbot or another ACME client:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name piano.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name piano.example.com;

    ssl_certificate     /etc/letsencrypt/live/piano.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/piano.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:4187;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
    }
}
```

Saving an attempt checks that the request's `Origin` header matches `APP_URL`, so a mismatched scheme, host, or port shows up as failed saves.

### Stored data

Guests' history, practice queue, and preferences stay in the browser's local storage. The server stores data only for signed-in users, in the SQLite database on the `practice-data` volume:

- **Accounts**: the name, email address, and avatar URL from the OIDC provider, and the provider's subject ID. OAuth tokens are encrypted with `BETTER_AUTH_SECRET`.
- **Sessions**: a session token, its expiry, and the IP address and user agent of the sign-in. Better Auth extends active sessions and expired ones stop working.
- **Attempt summaries**: the exercise settings, correct notes, mistakes, elapsed time, and completion time of each finished exercise. Individual notes and audio are not stored.

Everything is kept until it is deleted. Users can export their history as JSON or CSV and delete single attempts or all of it from the app. To delete an account and all of its data, which cascades to its sessions and attempts, run:

```sh
docker compose exec app node -e "
const Database = require('/app/.output/server/node_modules/better-sqlite3');
const db = new Database('/app/data/practice.sqlite', { fileMustExist: true });
db.pragma('foreign_keys = ON');
console.log(db.prepare('delete from user where email = ?').run(process.argv[1]).changes, 'account(s) deleted');
db.close();
" someone@example.com
```

Remove the user from the OIDC provider as well, or the next sign-in creates the account again.

### Back up and restore

The database runs in WAL mode, so copying `practice.sqlite` from a running container can miss recent writes. Use SQLite's online backup API, which takes a consistent snapshot while the app keeps running, then copy the snapshot out of the volume:

```sh
docker compose exec app node -e "
const Database = require('/app/.output/server/node_modules/better-sqlite3');
const db = new Database('/app/data/practice.sqlite', { readonly: true, fileMustExist: true });
db.backup('/app/data/backup.sqlite').then(() => db.close(), (error) => { console.error(error); process.exitCode = 1; });
"
docker compose cp app:/app/data/backup.sqlite "./practice-$(date +%F).sqlite"
docker compose exec app rm /app/data/backup.sqlite
```

The snapshot is written to the data volume because `docker compose cp` can't read the container's `/tmp`. Run the commands from the directory with `compose.yaml`, or pass `-f` and `-p` to match your deployment. Keep backups somewhere other than the Docker host.

To restore, stop the app and replace the database. Remove any leftover `-wal` and `-shm` files with it, because SQLite would otherwise apply them to the restored file:

```sh
docker compose stop app
docker compose run --rm --no-deps -T --entrypoint sh app -c \
  'cat > /app/data/restore.sqlite && rm -f /app/data/practice.sqlite-wal /app/data/practice.sqlite-shm && mv /app/data/restore.sqlite /app/data/practice.sqlite' \
  < practice-2026-01-31.sqlite
docker compose start app
```

The restore runs as the image's `node` user so the app can still write the file. When the app stops cleanly, it checkpoints the WAL into `practice.sqlite`, so a stopped volume holds one self-contained file.

### Use a published image

To use a published [GitHub release](https://github.com/alex289/piano-practice/releases) instead of building locally, set `PIANO_IMAGE` in `.env`, then run:

```sh
docker compose up -d --pull always --no-build
```

Pin a release number without the `v`, such as `PIANO_IMAGE=ghcr.io/alex289/piano-practice:0.1.0`, so upgrades happen only when you change it. `latest` follows the newest release, `main` follows the main branch, and `0.1` follows patch releases. Updating the image reuses the existing `practice-data` volume.

### Upgrade and roll back

Migrations run automatically when the app opens the database, and they only move forward. An older release may not work with a database that a newer release has migrated.

1. Read the [changelog](../CHANGELOG.md) for the versions you are skipping.
2. [Back up](#back-up-and-restore) the database.
3. Set the new tag, such as `PIANO_IMAGE=ghcr.io/alex289/piano-practice:0.2.0`, in `.env`.
4. Run `docker compose up -d --pull always --no-build`, then check `docker compose ps` until the app is healthy.

To roll back, stop the app, [restore](#back-up-and-restore) the backup from step 2, set `PIANO_IMAGE` back to the previous tag, and run the same `up` command. Attempts saved after the upgrade are lost with the restore, so export them first if you need them.

When you build from source, check out a release tag, such as `git checkout v0.2.0`, and run `docker compose up -d --build` instead.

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

Leave the discovery URL and client credentials blank for guest-only mode. If some settings are filled in but the configuration is incomplete, the health check reports which settings to fix and sign-in stays unavailable.

## MIDI troubleshooting

- **Browser**: Web MIDI works in desktop Chrome and Edge. Firefox and Safari don't support it, and mobile browsers aren't supported. The on-screen keys and computer keyboard work everywhere.
- **Secure context**: The page must be served from `localhost` or over HTTPS. A plain-HTTP LAN address, such as `http://192.168.1.20:4187`, can't access MIDI. Use a [reverse proxy](#reverse-proxy) or an SSH tunnel.
- **Permission**: Chrome asks for MIDI access when you click **Connect piano**. If you blocked it, click the site controls icon left of the address bar, open **Site settings**, set **MIDI device control & reprogram** to **Allow**, and reload the page. Reset the permission there if the prompt never appears.
- **Device in use**: On Windows, a MIDI port can be used by only one app at a time. Close DAWs, piano learning apps, and manufacturer utilities, then reconnect the piano and reload the page. macOS and Linux allow sharing.
- **Linux**: Chrome uses ALSA. Check that the piano is listed by `aconnect -l` or `amidi -l`. With PipeWire, the device appears once the ALSA sequencer bridge is running, which is the default in most desktop distributions. Snap and Flatpak builds of Chrome may need permission to access MIDI devices. Reconnecting the cable after Chrome starts can help.
- **Dual or Layer mode**: Digital pianos that layer two voices can send every note on two MIDI channels. The app merges each pair into one note. Turn layering off if notes still register twice.
- **Which port**: Connect the piano's **USB TO HOST** port, a USB type B socket, directly to the computer. A **MIDI OUT** DIN socket needs a USB MIDI interface. **USB TO DEVICE** sockets are for flash drives and don't carry MIDI to a computer. Avoid unpowered USB hubs if the connection drops.
- **No notes arrive**: Try another USB cable, since some only carry power. Turn the piano on before connecting, then reload the page and click **Connect piano** again.

## Development

Use Node.js 26 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev --host 127.0.0.1 --port 4187
```

The development command reads `.env` if present. The app uses TanStack Start, React, Tailwind CSS, Base UI, Better Auth, and SQLite through Drizzle. Nitro packages the production build as a standalone Node server that runs in Docker.

See [Contributing](../CONTRIBUTING.md) for checks and testing, and [Security](../SECURITY.md) for private vulnerability reports.
