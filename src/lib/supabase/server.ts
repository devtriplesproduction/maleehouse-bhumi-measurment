import { cookies } from 'next/headers'
import { cache } from 'react'
import { createLocalSupabaseClient } from '@/lib/local-db/query-builder'

/**
 * Local desktop server client (SQLite + local folder storage + signed session cookie).
 */
export const createClient = cache(async (): Promise<any> => {
  const cookieStore = await cookies()

  return createLocalSupabaseClient({
    get(name: string) {
      return cookieStore.get(name)?.value
    },
    set(name: string, value: string, options: any) {
      try {
        cookieStore.set({ name, value, ...options })
      } catch {
        // Ignored when called from a Server Component
      }
    },
  })
})

export const getCachedAuthUser = cache(async () => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) return null
  return data.user
})
