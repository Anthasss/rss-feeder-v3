import { createFileRoute } from '@tanstack/react-router'
import { handleManualSaranRequest } from '@/server/manual-saran-core'

export const Route = createFileRoute('/api/saran')({
  server: {
    handlers: {
      POST: async ({ request }) => handleManualSaranRequest(request),
      OPTIONS: async ({ request }) => handleManualSaranRequest(request),
    },
  },
})
