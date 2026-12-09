/**
 * Local desktop environment validation.
 * No external Supabase keys required in offline Windows mode.
 */
export type EnvStatus = {
  ok: boolean
  missing: string[]
  warnings: string[]
  isProduction: boolean
}

export function getEnvStatus(): EnvStatus {
  const isProduction = process.env.NODE_ENV === 'production'
  return { ok: true, missing: [], warnings: [], isProduction }
}

export function assertProductionEnv(): void {
  // Local mode requires no external cloud secrets.
}
