import { createFileRoute } from '@tanstack/react-router'
import { getAuth } from '../../../server/auth'

function handler({ request }: { request: Request }) {
  return (
    getAuth()?.handler(request) ??
    Response.json({ error: 'Pocket ID is not configured' }, { status: 404 })
  )
}

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: handler, POST: handler } },
})
