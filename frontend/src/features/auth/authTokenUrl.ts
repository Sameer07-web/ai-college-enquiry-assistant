export function extractAuthTokenFromFragment(hash: string): string {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return (params.get('token') ?? '').trim();
}

export function cleanAuthTokenUrl(pathname: string, search: string, hash: string): string | null {
  const queryParams = new URLSearchParams(search);
  const fragmentParams = new URLSearchParams(hash.replace(/^#/, ''));
  const hasQueryToken = queryParams.has('token');
  const hasFragmentToken = fragmentParams.has('token');

  if (!hasQueryToken && !hasFragmentToken) {
    return null;
  }

  queryParams.delete('token');
  const cleanSearch = queryParams.toString();
  const cleanHash = hasFragmentToken ? '' : hash;
  return `${pathname}${cleanSearch ? `?${cleanSearch}` : ''}${cleanHash}`;
}
