/** Only paths on this site. Stops a link to our sign-in page from sending people somewhere else. */
export function safeNext(next: unknown, fallback = '/account'): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  const url = URL.parse(next, 'https://site.invalid');
  return url?.origin === 'https://site.invalid' ? url.pathname + url.search : fallback;
}
