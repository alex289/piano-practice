# Reporting a vulnerability

Use [GitHub private vulnerability reporting](https://github.com/alex289/piano-practice/security/advisories/new) for security issues. Include the affected commit or version, the relevant configuration, and enough detail to reproduce the issue. Redact credentials, session cookies, and identity-provider tokens.

## Deployment notes

- Serve the app over HTTPS behind a reverse proxy and keep the container bound to loopback, as in `compose.yaml`. See [Self-hosting](docs/setup.md#self-hosting).
- Keep `BETTER_AUTH_SECRET` stable and private. It signs sessions and encrypts stored OAuth tokens.
- Database backups contain email addresses, session tokens, and encrypted OAuth tokens. Store them as carefully as the live volume.
- Write requests to `/api/practice` must come from the `APP_URL` origin. API responses are marked `private, no-store`.
