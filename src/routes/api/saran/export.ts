import { createFileRoute } from '@tanstack/react-router'
import { handleSaranExportRequest } from '@/server/saran-export-core'

export const Route = createFileRoute('/api/saran/export')({
  server: {
    handlers: {
      GET: async ({ request }) => handleSaranExportRequest(request),
    },
  },
})
