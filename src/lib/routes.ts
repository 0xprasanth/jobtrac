export function isWorkspacePage(path: string | undefined) {
  return path === '/applications' || path === '/analytics'
}

export function workspaceLink({ pathname, search, hash }: Location) {
  if (isWorkspacePage(pathname)) return pathname + search
  if (pathname === '/' && hash === '#analytics') return '/analytics' + search
  const next = new URLSearchParams(search).get('next')
  return next && isWorkspacePage(next.split('?')[0]) ? next : '/applications'
}
