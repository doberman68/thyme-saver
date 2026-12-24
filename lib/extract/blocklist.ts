/**
 * Domains that asked not to be extracted. Matching is by registrable suffix,
 * so "example.com" also blocks "www.example.com".
 */
export const BLOCKLIST: readonly string[] = [];

export function isBlocklisted(hostname: string, list: readonly string[] = BLOCKLIST): boolean {
  const h = hostname.toLowerCase();
  return list.some((d) => h === d || h.endsWith(`.${d}`));
}
