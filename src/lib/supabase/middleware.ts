import { NextResponse, type NextRequest } from 'next/server'
import { ROLE_REDIRECTS, PATH_PERMISSIONS, Role } from '../permissions/roles'
import { LOCAL_SESSION_COOKIE, verifySessionToken } from '@/lib/local-db/session'

const SORTED_PATH_PERMISSIONS = Object.entries(PATH_PERMISSIONS).sort(
  (a, b) => b[0].length - a[0].length
)

function isPublicPath(path: string, isAuthPage: boolean): boolean {
  return (
    isAuthPage ||
    path === '/' ||
    path.startsWith('/client-portal') ||
    path.startsWith('/api/cron') ||
    path.startsWith('/invoices/') ||
    path.startsWith('/receipts/') ||
    path.startsWith('/hire/') ||
    path.startsWith('/unauthorized') ||
    path.startsWith('/api/')
  )
}

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname
  const isAuthPage = path.startsWith('/login')
  const publicRoute = isPublicPath(path, isAuthPage)

  const token = request.cookies.get(LOCAL_SESSION_COOKIE)?.value
  const user = await verifySessionToken(token)

  if (!user && !publicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (!user) {
    return NextResponse.next({ request })
  }

  if (user.is_active === false) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('error', 'Account Suspended')
    const response = NextResponse.redirect(url)
    response.cookies.set(LOCAL_SESSION_COOKIE, '', { path: '/', maxAge: 0 })
    return response
  }

  const role = user.role as Role | undefined
  const defaultRedirect = role && ROLE_REDIRECTS[role] ? ROLE_REDIRECTS[role] : '/projects'

  const skipRoleRedirect =
    path.startsWith('/api/') ||
    path.startsWith('/invoices/') ||
    path.startsWith('/receipts/') ||
    path.startsWith('/hire/')

  if (!skipRoleRedirect && (isAuthPage || path === '/')) {
    const url = request.nextUrl.clone()
    url.pathname = defaultRedirect
    return NextResponse.redirect(url)
  }

  let isAllowed = true
  for (const [prefix, allowedRoles] of SORTED_PATH_PERMISSIONS) {
    if (path.startsWith(prefix)) {
      if (!allowedRoles.includes(role as Role)) isAllowed = false
      break
    }
  }

  if (!isAllowed) {
    const url = request.nextUrl.clone()
    url.pathname = '/unauthorized'
    return NextResponse.redirect(url)
  }

  return NextResponse.next({ request })
}
