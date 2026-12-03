# <div align="center"><img src="public/logo.png" width="100" alt=""><br>Piano Practice</div>

<div align="center">
Self-hosted piano practice with USB MIDI and instant feedback.<br><br>

<a href="https://github.com/alex289/piano-practice/actions/workflows/ci.yml"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/alex289/piano-practice/ci.svg?logo=github&mode=dark&size=sm&variant=outline"><img alt="CI status" src="https://shieldcn.dev/github/alex289/piano-practice/ci.svg?logo=github&logoColor=%23181717&mode=light&size=sm&variant=outline"></picture></a>
<a href="https://github.com/alex289/piano-practice/issues"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/alex289/piano-practice/issues.svg?logo=github&mode=dark&size=sm&variant=outline"><img alt="Open issues" src="https://shieldcn.dev/github/alex289/piano-practice/issues.svg?logo=github&logoColor=%23181717&mode=light&size=sm&variant=outline"></picture></a>
<a href="https://github.com/alex289/piano-practice/blob/main/LICENSE"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/alex289/piano-practice/license.svg?logo=opensourceinitiative&logoColor=%233da639&mode=dark&size=sm&variant=outline"><img alt="MIT License" src="https://shieldcn.dev/github/alex289/piano-practice/license.svg?logo=opensourceinitiative&logoColor=%233da639&mode=light&size=sm&variant=outline"></picture></a>

<img src=".github/demo.png" width="820" alt="C major scale practice in a 12-key queue, with G3 highlighted on the piano keyboard">
</div>

Preview scales, practice chord inversions and ii–V–I progressions, and learn transposable jazz and blues licks by ear. Play scales and licks in time against a count-in to see whether you rush or drag, queue an exercise in all 12 keys, and track your best accuracy and tempo in each key. Use a USB MIDI piano, the on-screen keys, or your computer keyboard, with a metronome and optional bass and chord backing.

## Quick start

With Docker and the Compose plugin installed:

```sh
git clone https://github.com/alex289/piano-practice.git
cd piano-practice
docker compose up -d --build
```

Open [localhost:4187](http://localhost:4187) in desktop Chrome or Edge. Plug the piano into that computer, click **Connect piano**, then choose an exercise and press **Start**.

Guest practice works out of the box, and guest history is kept in the browser. To keep history in an account across devices, configure an [OIDC provider](docs/setup.md#optional-oidc-single-sign-on). If you host remotely, use HTTPS and set `APP_URL` to the browser-facing origin. See the [setup guide](docs/setup.md) for deployment, backups, and local development.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)
