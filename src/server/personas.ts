import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  createDrizzlePersonaRepository,
  listPersonas,
} from './personas-core'

export const listPersonasFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listPersonas({ repo: createDrizzlePersonaRepository() })
  })
