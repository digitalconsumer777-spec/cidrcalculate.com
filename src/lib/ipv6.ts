export interface IPv6Result {
  compressed: string;
  expanded: string;
  binary: string;
  networkAddress: string;
  prefix: number;
  hostCount: bigint;
  subnetCount: bigint;
  isPrivate: boolean;
  isLinkLocal: boolean;
  isMulticast: boolean;
  isLoopback: boolean;
  isDocumentation: boolean;
  isUniqueLocal: boolean;
  isGlobalUnicast: boolean;
  isMappedIPv4: string;
  isCompatibleIPv4: string;
  reverseDNS: string;
}

export function expandIPv6(ip: string): string {
  let expanded = ip.trim().toLowerCase();

  if (expanded === '::') return '0000:0000:0000:0000:0000:0000:0000:0000';
  if (expanded.startsWith('::')) expanded = '0' + expanded;
  if (expanded.endsWith('::')) expanded = expanded + '0';

  const parts = expanded.split('::');
  if (parts.length === 2) {
    const left = parts[0] ? parts[0].split(':') : [];
    const right = parts[1] ? parts[1].split(':') : [];
    const missing = 8 - left.length - right.length;
    const middle = Array(missing).fill('0');
    const all = [...left, ...middle, ...right];
    return all.map((h) => h.padStart(4, '0')).join(':');
  }

  return expanded.split(':').map((h) => h.padStart(4, '0')).join(':');
}

export function compressIPv6(ip: string): string {
  const expanded = expandIPv6(ip);
  const hextets = expanded.split(':');

  let longestStart = -1;
  let longestLen = 0;
  let currentStart = -1;
  let currentLen = 0;

  for (let i = 0; i < hextets.length; i++) {
    if (hextets[i] === '0000') {
      if (currentStart === -1) currentStart = i;
      currentLen++;
      if (currentLen > longestLen) {
        longestLen = currentLen;
        longestStart = currentStart;
      }
    } else {
      currentStart = -1;
      currentLen = 0;
    }
  }

  const parts = hextets.map((h) => h.replace(/^0+/, '') || '0');
  if (longestLen >= 2) {
    const before = parts.slice(0, longestStart).join(':');
    const after = parts.slice(longestStart + longestLen).join(':');
    return `${before}::${after}`;
  }

  return parts.join(':');
}

export function ipv6ToBinary(ip: string): string {
  return expandIPv6(ip)
    .split(':')
    .map((h) => parseInt(h, 16).toString(2).padStart(16, '0'))
    .join('');
}

export function binaryToIPv6(binary: string): string {
  const hextets: string[] = [];
  for (let i = 0; i < 128; i += 16) {
    hextets.push(parseInt(binary.slice(i, i + 16), 2).toString(16).padStart(4, '0'));
  }
  return hextets.join(':');
}

export function getIPv6NetworkAddress(binary: string, prefix: number): string {
  const netBinary = binary.slice(0, prefix).padEnd(128, '0');
  return binaryToIPv6(netBinary);
}

export function getIPv6HostCount(prefix: number): bigint {
  return BigInt(1) << BigInt(128 - prefix);
}

export function getIPv6SubnetCount(prefix: number): bigint {
  if (prefix <= 64) return BigInt(1) << BigInt(64 - prefix);
  return BigInt(1);
}

export function isIPv6Private(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded.startsWith('fd') || expanded.startsWith('fc');
}

export function isIPv6LinkLocal(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded.startsWith('fe80');
}

export function isIPv6Multicast(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded.startsWith('ff');
}

export function isIPv6Loopback(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded === '0000:0000:0000:0000:0000:0000:0000:0001';
}

export function isIPv6Documentation(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded.startsWith('2001:0db8');
}

export function isIPv6UniqueLocal(ip: string): boolean {
  const expanded = expandIPv6(ip);
  return expanded.startsWith('fd') || expanded.startsWith('fc');
}

export function isIPv6GlobalUnicast(ip: string): boolean {
  const expanded = expandIPv6(ip);
  const first = parseInt(expanded.slice(0, 4), 16);
  return first >= 0x2000 && first <= 0x3fff;
}

export function getIPv4MappedIPv6(ipv4: string): string {
  const octets = ipv4.split('.').map(Number);
  if (octets.length !== 4 || octets.some((o) => o < 0 || o > 255)) return '';
  const hex = octets.map((o) => o.toString(16).padStart(2, '0')).join('');
  return `::ffff:${hex.slice(0, 4)}:${hex.slice(4)}`;
}

export function getIPv4CompatibleIPv6(ipv4: string): string {
  const octets = ipv4.split('.').map(Number);
  if (octets.length !== 4 || octets.some((o) => o < 0 || o > 255)) return '';
  const hex = octets.map((o) => o.toString(16).padStart(2, '0')).join('');
  return `::${hex.slice(0, 4)}:${hex.slice(4)}`;
}

export function extractIPv4FromMapped(ipv6: string): string {
  const expanded = expandIPv6(ipv6);
  const match = expanded.match(/^0000:0000:0000:0000:0000:ffff:([a-f0-9]{4}):([a-f0-9]{4})$/i);
  if (!match) return '';
  const octets = [
    parseInt(match[1].slice(0, 2), 16),
    parseInt(match[1].slice(2), 16),
    parseInt(match[2].slice(0, 2), 16),
    parseInt(match[2].slice(2), 16),
  ];
  return octets.join('.');
}

export function getIPv6ReverseDNS(ip: string): string {
  const expanded = expandIPv6(ip).replace(/:/g, '');
  const nibbles = expanded.split('').reverse().join('.');
  return `${nibbles}.ip6.arpa`;
}

export function calculateIPv6(input: string, prefixOverride?: number): IPv6Result | null {
  const match = input.match(/^([a-fA-F0-9:]+)(?:\/(\d+))?$/);
  if (!match) return null;

  const ip = match[1];
  const prefix = prefixOverride ?? (match[2] ? parseInt(match[2], 10) : 64);

  if (prefix < 0 || prefix > 128) return null;

  const expanded = expandIPv6(ip);
  const compressed = compressIPv6(ip);
  const binary = ipv6ToBinary(ip);
  const networkAddress = getIPv6NetworkAddress(binary, prefix);
  const hostCount = getIPv6HostCount(prefix);
  const subnetCount = getIPv6SubnetCount(prefix);

  return {
    compressed,
    expanded,
    binary,
    networkAddress,
    prefix,
    hostCount,
    subnetCount,
    isPrivate: isIPv6Private(ip),
    isLinkLocal: isIPv6LinkLocal(ip),
    isMulticast: isIPv6Multicast(ip),
    isLoopback: isIPv6Loopback(ip),
    isDocumentation: isIPv6Documentation(ip),
    isUniqueLocal: isIPv6UniqueLocal(ip),
    isGlobalUnicast: isIPv6GlobalUnicast(ip),
    isMappedIPv4: '',
    isCompatibleIPv4: '',
    reverseDNS: getIPv6ReverseDNS(ip),
  };
}
