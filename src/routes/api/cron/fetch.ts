import { createFileRoute } from '@tanstack/react-router'
import { handleCronFetchRequest } from '@/server/cron-core'

export const Route = createFileRoute('/api/cron/fetch')({
  server: {
    handlers: {
      GET: async ({ request }) => handleCronFetchRequest(request),
    },
  },
})
