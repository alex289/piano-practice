import { createFileRoute } from '@tanstack/react-router'
import { database } from '../../server/db'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: () => {
        database().sqlite.prepare('select 1').get()
        return Response.json({ ok: true })
      },
    },
  },
})
