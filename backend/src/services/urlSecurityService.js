import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  '0.0.0.0',
  '::1',
  '[::1]',
  'metadata.google.internal',
]);

// Check whether an IPv4 address belongs to loopback, private, link-local, or reserved ranges
const isPrivateIPv4 = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8 (Current network)
  if (a === 10) return true; // 10.0.0.0/8 (Private network)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (Carrier-grade NAT)
  if (a === 127) return true; // 127.0.0.0/8 (Loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (Link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (Private network)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (Private network)
  if (a >= 224) return true; // Multicast & reserved ranges

  return false;
};

// Check whether an IPv6 address belongs to loopback, link-local, or unique local ranges
const isPrivateIPv6 = (ip) => {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, '');

  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fe80:')) return true; // Link-local
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local

  // Handle IPv4-mapped IPv6 addresses such as ::ffff:127.0.0.1
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) {
      return isPrivateIPv4(mappedV4);
    }
  }

  return false;
};

export const isPrivateOrReservedIP = (ip) => {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return true;
};

/**
 * Validates URL syntax, enforces HTTP/HTTPS, blocks local/private hostnames,
 * and resolves DNS to ensure every target IP is publicly routable.
 */
export const validateSafeUrl = async (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('Website URL is required.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid URL starting with http:// or https://');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are allowed.');
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsedUrl.hostname.toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames cannot be monitored.');
  }

  // If the hostname is already an IP literal, validate it directly
  const bareHost = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(bareHost)) {
    if (isPrivateOrReservedIP(bareHost)) {
      throw new Error('Private, loopback, or reserved IP addresses cannot be monitored.');
    }
    return parsedUrl.toString();
  }

  // Resolve DNS records and verify every returned IP address is public
  let records;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Could not resolve domain name (${hostname}). Check the URL spelling.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`No DNS records found for ${hostname}.`);
  }

  for (const record of records) {
    if (isPrivateOrReservedIP(record.address)) {
      throw new Error('Target domain resolves to a restricted private or local IP address.');
    }
  }

  return parsedUrl.toString();
};