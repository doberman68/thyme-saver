import ipaddr from "ipaddr.js";
import { ExtractFailure } from "./types";

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|_ga|ref|ref_src|yclid|twclid|epik)$/i;

/** Validate and canonicalize a user-supplied URL. Throws INVALID_URL / BLOCKED_HOST. */
export function normalizeUrl(input: string): URL {
  const trimmed = (input ?? "").trim();
  if (!trimmed || trimmed.length > 2048) throw new ExtractFailure("INVALID_URL", "That doesn't look like a web address.");
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new ExtractFailure("INVALID_URL", "That doesn't look like a web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ExtractFailure("INVALID_URL", "Only http and https links are supported.");
  }
  if (url.username || url.password) throw new ExtractFailure("INVALID_URL", "Links with credentials are not supported.");
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new ExtractFailure("BLOCKED_HOST", "Links to non-standard ports are not allowed.");
  }
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/.test(host)) {
    throw new ExtractFailure("BLOCKED_HOST", "Private and local addresses are not allowed.");
  }
  if (!host.includes(".") && !ipaddr.isValid(host)) throw new ExtractFailure("INVALID_URL", "That doesn't look like a public website.");
  if (ipaddr.isValid(host)) assertPublicIp(host);

  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url;
}

/** Throws BLOCKED_HOST unless the address is ordinary public unicast. */
export function assertPublicIp(address: string): void {
  let addr: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    addr = ipaddr.parse(address);
  } catch {
    throw new ExtractFailure("BLOCKED_HOST", "That address can't be checked.");
  }
  if (addr.kind() === "ipv6" && (addr as ipaddr.IPv6).isIPv4MappedAddress()) {
    addr = (addr as ipaddr.IPv6).toIPv4Address();
  }
  if (addr.range() !== "unicast") {
    throw new ExtractFailure("BLOCKED_HOST", "Private and local addresses are not allowed.");
  }
}
