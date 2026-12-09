import { createLocalSupabaseClient } from '@/lib/local-db/query-builder'

/**
 * Local desktop admin client (direct SQLite + local folder access).
 */
export function createAdminClient(): any {
  return createLocalSupabaseClient()
}
