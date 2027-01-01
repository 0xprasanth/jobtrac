export function isWorkspacePage(path: string | undefined) {
  return path === '/applications' || path === '/analytics'
}

export function workspaceLink({ pathname, search, hash }: Location) {
  if (isWorkspacePage(pathname)) return pathname + search
  if (pathname === '/' && hash === '#analytics') return '/analytics' + search
  const next = new URLSearchParams(search).get('next')
  return next && isWorkspacePage(next.split('?')[0]) ? next : '/applications'
}

export function authLink(path: '/sign-in' | '/sign-up', next: string, checkEmail = false) {
  const params = new URLSearchParams()
  if (next !== '/applications') params.set('next', next)
  if (checkEmail) params.set('check-email', '1')
  return path + (params.size ? '?' + params : '')
}
