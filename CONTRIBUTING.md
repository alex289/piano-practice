# Contributing

Open an issue for bugs or larger feature ideas. For a bug, include the browser and OS, MIDI device if relevant, and the steps that reproduce the problem. A pull request should describe the behavior it changes and how it was tested.

Follow the README to start the development server. The on-screen keys and computer keyboard let you exercise the grading flow without a MIDI device. If you change MIDI handling, include the device and browser you tested.

Before opening a pull request, run:

```sh
pnpm lint
pnpm format:check
pnpm check
pnpm test
pnpm build
```

Use `pnpm format` to apply Oxfmt. If you edit the SQLite schema, run `pnpm db:generate` and include the generated migration.
