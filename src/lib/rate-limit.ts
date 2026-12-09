/**
 * In-memory rate limiting for local desktop mode (server actions and middleware).
 */

const memoryMap = new Map<string, { count: number; resetTime: number }>()

function checkMemory(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const record = memoryMap.get(key)

  if (!record || now > record.resetTime) {
    memoryMap.set(key, { count: 1, resetTime: now + windowMs })
    return true
  }

  if (record.count >= limit) return false
  record.count++
  memoryMap.set(key, record)
  return true
}

export async function checkActionRateLimit(
  userId: string,
  actionName: string,
  limit: number,
  windowMs: number
): Promise<boolean> {
  return checkMemory(`action:${userId}:${actionName}`, limit, windowMs)
}

export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number
): Promise<boolean> {
  return checkMemory(key, limit, windowMs)
}
