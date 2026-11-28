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

## Releasing

Run `pnpm changeset` for a user-facing change and commit the generated file with the change. Choose the version bump and write a short note for users.

The Release workflow publishes `ghcr.io/alex289/piano-practice:main` for Linux amd64 and arm64. Changesets opens or updates a version PR with GitHub links and contributor credits in the changelog. Merging that PR creates the Git tag and GitHub release, then publishes the matching Docker tags, such as `0.1.0`, `0.1`, and `latest`, with a build attestation. Stable releases at version 1.0.0 and above also get a major-version tag. If image publication fails after tagging, rerun the failed jobs from that release run.

The repository must allow GitHub Actions to create pull requests under **Settings → Actions → General → Workflow permissions**. GHCR defaults the first package to private. After the first release, make the package public in its package settings to allow anonymous pulls.
