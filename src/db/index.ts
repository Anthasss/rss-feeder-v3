import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

export function createDb(databaseUrl: string) {
  const sql = neon(databaseUrl)
  return drizzle(sql, { schema })
}

let cachedDb: ReturnType<typeof createDb> | undefined

export function getDb() {
  if (!cachedDb) {
    const databaseUrl = process.env.DATABASE_URL
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is not set')
    }
    cachedDb = createDb(databaseUrl)
  }
  return cachedDb
}

export * from './schema'
