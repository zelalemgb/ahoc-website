/** Hostname boundary shared by middleware, server routes, and the public reader.
 * Trust the actual Host header, not forwarded-host headers or substrings.
 * The edge service must only route the enumerated TLS hostnames to this app.
 */
export type SiteKind = 'staff' | 'public' | 'unknown' | 'legacy';

function parseHosts(input: string | undefined): string[] | null {
  if (!input) return [];
  const list = input.split(',').map(value => value.trim().toLowerCase());
  // Exact DNS names (optional port for local testing); no wildcard, credentials,
  // path, whitespace, forwarded-header list, trailing dot or suffix matching.
  if (list.some(value => !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?::[1-9][0-9]{0,4})?$/.test(value))) return null;
  return [...new Set(list)];
}

export function siteHosts() {
  const staff = parseHosts(process.env.AHOC_STAFF_HOSTS);
  const publicHosts = parseHosts(process.env.AHOC_PUBLIC_HOSTS);
  const configured = Boolean(process.env.AHOC_STAFF_HOSTS || process.env.AHOC_PUBLIC_HOSTS);
  const valid = !!staff && !!publicHosts && (!configured || staff.length > 0) && !staff.some(value => publicHosts.includes(value));
  return {staff:staff??[],publicHosts:publicHosts??[],configured,valid};
}

export function siteKind(host: string | null | undefined): SiteKind {
  const {staff,publicHosts,configured,valid} = siteHosts();
  const lock = process.env.AHOC_STAFF_STAGE_LOCK === 'true';
  if (!valid || (configured && !lock)) return 'unknown';
  // Keep the old isolated preview usable until operator sets explicit lists.
  // There is no public host in this mode; the entire site is authenticated.
  if (!configured) return lock ? 'staff' : 'legacy';
  const value = host?.toLowerCase() ?? '';
  if (staff.includes(value)) return 'staff';
  if (publicHosts.includes(value)) return 'public';
  return 'unknown';
}
