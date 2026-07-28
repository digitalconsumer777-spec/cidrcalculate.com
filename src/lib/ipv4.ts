import type {
  IPv4Result,
  SubnetInfo,
  HostRequirementResult,
  SubnetMaskEntry,
  NetworkClass,
  VLSMAllocation,
} from './types';

export function parseCIDR(input: string): { ip: string; prefix: number } | null {
  input = input.trim();

  const cidrMatch = input.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (cidrMatch) {
    const octets = [cidrMatch[1], cidrMatch[2], cidrMatch[3], cidrMatch[4]].map(Number);
    const prefix = parseInt(cidrMatch[5], 10);
    if (validateOctets(octets) && prefix >= 0 && prefix <= 32) {
      return { ip: octets.join('.'), prefix };
    }
    return null;
  }

  const ipMatch = input.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipMatch) {
    const octets = [ipMatch[1], ipMatch[2], ipMatch[3], ipMatch[4]].map(Number);
    if (validateOctets(octets)) {
      return { ip: octets.join('.'), prefix: -1 };
    }
    return null;
  }

  const maskMatch = input.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (maskMatch) {
    const octets = [maskMatch[1], maskMatch[2], maskMatch[3], maskMatch[4]].map(Number);
    if (validateOctets(octets)) {
      const prefix = maskToPrefix(octets.join('.'));
      if (prefix !== -1) {
        return { ip: '0.0.0.0', prefix };
      }
    }
    return null;
  }

  return null;
}

export function validateOctets(octets: number[]): boolean {
  if (octets.length !== 4) return false;
  return octets.every((o) => o >= 0 && o <= 255);
}

export function ipToBinary(ip: string): string {
  return ip
    .split('.')
    .map((o) => parseInt(o, 10).toString(2).padStart(8, '0'))
    .join('');
}

export function ipToBinaryOctets(ip: string): string[] {
  return ip.split('.').map((o) => parseInt(o, 10).toString(2).padStart(8, '0'));
}

export function binaryToIp(binary: string): string {
  const octets = [];
  for (let i = 0; i < 32; i += 8) {
    octets.push(parseInt(binary.slice(i, i + 8), 2));
  }
  return octets.join('.');
}

export function prefixToMask(prefix: number): string {
  if (prefix < 0 || prefix > 32) return '0.0.0.0';
  const binary = '1'.repeat(prefix) + '0'.repeat(32 - prefix);
  return binaryToIp(binary);
}

export function maskToPrefix(mask: string): number {
  const binary = ipToBinary(mask);
  const firstZero = binary.indexOf('0');
  if (firstZero === -1) return 32;
  if (binary.slice(firstZero).includes('1')) return -1;
  return firstZero;
}

export function getNetworkAddress(ipBinary: string, prefix: number): string {
  const networkBinary = ipBinary.slice(0, prefix).padEnd(32, '0');
  return binaryToIp(networkBinary);
}

export function getBroadcastAddress(ipBinary: string, prefix: number): string {
  const broadcastBinary = ipBinary.slice(0, prefix).padEnd(32, '1');
  return binaryToIp(broadcastBinary);
}

export function getFirstHost(network: string, prefix: number): string {
  if (prefix >= 31) return network;
  const octets = network.split('.').map(Number);
  octets[3] += 1;
  return octets.join('.');
}

export function getLastHost(broadcast: string, prefix: number): string {
  if (prefix >= 31) return broadcast;
  const octets = broadcast.split('.').map(Number);
  octets[3] -= 1;
  return octets.join('.');
}

export function getTotalHosts(prefix: number): number {
  return Math.pow(2, 32 - prefix);
}

export function getUsableHosts(prefix: number): number {
  if (prefix === 31) return 2;
  if (prefix === 32) return 1;
  return Math.pow(2, 32 - prefix) - 2;
}

export function getNetworkClass(ip: string): NetworkClass {
  const firstOctet = parseInt(ip.split('.')[0], 10);
  if (firstOctet >= 1 && firstOctet <= 126) return 'A';
  if (firstOctet >= 128 && firstOctet <= 191) return 'B';
  if (firstOctet >= 192 && firstOctet <= 223) return 'C';
  if (firstOctet >= 224 && firstOctet <= 239) return 'D';
  if (firstOctet >= 240 && firstOctet <= 255) return 'E';
  return 'Unknown';
}

export function isPrivateIP(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  if (octets[0] === 10) return true;
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true;
  if (octets[0] === 192 && octets[1] === 168) return true;
  return false;
}

export function isLoopback(ip: string): boolean {
  return ip.startsWith('127.');
}

export function isLinkLocal(ip: string): boolean {
  return ip.startsWith('169.254.');
}

export function isCGNAT(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  return octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127;
}

export function isMulticast(ip: string): boolean {
  const first = parseInt(ip.split('.')[0], 10);
  return first >= 224 && first <= 239;
}

export function isReserved(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  if (octets[0] === 0) return true;
  if (octets[0] === 127) return true;
  if (octets[0] >= 240 && octets[0] <= 255) return true;
  return false;
}

export function isDocumentation(ip: string): boolean {
  return ip.startsWith('192.0.2.') || ip.startsWith('198.51.100.') || ip.startsWith('203.0.113.');
}

export function isBenchmark(ip: string): boolean {
  return ip.startsWith('198.18.') || ip.startsWith('198.19.');
}

export function isExperimental(ip: string): boolean {
  const first = parseInt(ip.split('.')[0], 10);
  return first >= 240 && first <= 255;
}

export function isAPIPA(ip: string): boolean {
  return ip.startsWith('169.254.');
}

export function getDefaultGateway(network: string, broadcast: string, prefix: number): { gateway: string; desc: string } {
  if (prefix === 32) return { gateway: 'N/A', desc: 'Single host - no gateway' };
  if (prefix === 31) {
    return { gateway: network, desc: 'Point-to-point link' };
  }

  const netOctets = network.split('.').map(Number);
  const bcastOctets = broadcast.split('.').map(Number);

  const firstUsable = [...netOctets];
  firstUsable[3] += 1;

  const lastUsable = [...bcastOctets];
  lastUsable[3] -= 1;

  return {
    gateway: firstUsable.join('.'),
    desc: 'First usable host address (recommended)',
  };
}

export function getNetworkId(ip: string, prefix: number): string {
  const binary = ipToBinary(ip);
  return binary.slice(0, prefix);
}

export function getHostId(ip: string, prefix: number): string {
  const binary = ipToBinary(ip);
  return binary.slice(prefix) || '0';
}

export function ipToDecimal(ip: string): number {
  return ip
    .split('.')
    .reduce((acc, octet) => acc * 256 + parseInt(octet, 10), 0);
}

export function ipToHex(ip: string): string {
  return ip
    .split('.')
    .map((o) => parseInt(o, 10).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function getWildcardMask(prefix: number): string {
  return prefixToMask(32 - prefix);
}

export function getBinaryMask(prefix: number): string {
  return '1'.repeat(prefix) + '0'.repeat(32 - prefix);
}

export function wildcardToBinary(wildcard: string): string {
  return ipToBinary(wildcard);
}

export function calculate(input: string, prefixOverride?: number): IPv4Result | null {
  const parsed = parseCIDR(input);
  if (!parsed) return null;

  const prefix = prefixOverride !== undefined && prefixOverride >= 0 && prefixOverride <= 32
    ? prefixOverride
    : parsed.prefix;

  if (prefix < 0 || prefix > 32) return null;

  const ip = parsed.ip;
  const ipBin = ipToBinary(ip);
  const networkAddr = getNetworkAddress(ipBin, prefix);
  const broadcastAddr = getBroadcastAddress(ipBin, prefix);
  const firstHost = getFirstHost(networkAddr, prefix);
  const lastHost = getLastHost(broadcastAddr, prefix);
  const totalHosts = getTotalHosts(prefix);
  const usableHosts = getUsableHosts(prefix);
  const subnetMask = prefixToMask(prefix);
  const wildcardMask = getWildcardMask(prefix);
  const binaryMask = getBinaryMask(prefix);
  const decimal = ipToDecimal(ip);
  const ipClass = getNetworkClass(ip);
  const { gateway, desc } = getDefaultGateway(networkAddr, broadcastAddr, prefix);
  const binaryOctets = ipToBinaryOctets(ip);
  const networkBits = prefix;
  const hostBits = 32 - prefix;
  const networkPortion = ipBin.slice(0, prefix);
  const hostPortion = ipBin.slice(prefix) || '0';

  return {
    ip,
    cidr: `${ip}/${prefix}`,
    prefix,
    subnetMask,
    wildcardMask,
    binaryMask,
    networkAddress: networkAddr,
    broadcastAddress: broadcastAddr,
    firstHost,
    lastHost,
    usableHosts,
    totalHosts,
    hostBits,
    networkBits,
    ipClass,
    isPrivate: isPrivateIP(ip),
    isLoopback: isLoopback(ip),
    isLinkLocal: isLinkLocal(ip),
    isCGNAT: isCGNAT(ip),
    isMulticast: isMulticast(ip),
    isReserved: isReserved(ip),
    isDocumentation: isDocumentation(ip),
    isBenchmark: isBenchmark(ip),
    isExperimental: isExperimental(ip),
    isAPIPA: isAPIPA(ip),
    defaultGateway: gateway,
    defaultGatewayDesc: desc,
    networkId: networkPortion,
    hostId: hostPortion,
    hexadecimal: ipToHex(ip),
    decimal,
    binary: ipBin,
    binaryOctets,
    binaryNetwork: ipBin.slice(0, prefix),
    binaryHost: ipBin.slice(prefix) || '0',
    networkPortion,
    hostPortion,
  };
}

export function generateSubnets(ip: string, prefix: number, targetPrefix?: number): SubnetInfo[] {
  const result = calculate(`${ip}/${prefix}`);
  if (!result) return [];

  const subPrefix = targetPrefix && targetPrefix > prefix ? targetPrefix : prefix + 1;
  if (subPrefix > 32 || subPrefix <= prefix) return [];

  const numSubnets = Math.pow(2, subPrefix - prefix);
  const subnets: SubnetInfo[] = [];

  const baseBinary = ipToBinary(result.networkAddress).slice(0, prefix);

  for (let i = 0; i < numSubnets && i < 256; i++) {
    const subnetSuffix = i.toString(2).padStart(subPrefix - prefix, '0');
    const subnetBinary = baseBinary + subnetSuffix + '0'.repeat(32 - subPrefix);
    const networkAddr = binaryToIp(subnetBinary);
    const broadcastBinary = subnetBinary.slice(0, subPrefix).padEnd(32, '1');
    const broadcastAddr = binaryToIp(broadcastBinary);

    subnets.push({
      network: networkAddr,
      broadcast: broadcastAddr,
      firstHost: getFirstHost(networkAddr, subPrefix),
      lastHost: getLastHost(broadcastAddr, subPrefix),
      usableHosts: getUsableHosts(subPrefix),
      cidr: subPrefix,
      subnetMask: prefixToMask(subPrefix),
    });
  }

  return subnets;
}

export function generateAllSubnets(ip: string, prefix: number): SubnetInfo[] {
  const result = calculate(`${ip}/${prefix}`);
  if (!result) return [];

  const subnets: SubnetInfo[] = [];
  const baseBinary = ipToBinary(result.networkAddress).slice(0, prefix);

  for (let i = 0; i < Math.pow(2, 32 - prefix) && i < 4096; i+= Math.pow(2, 32 - prefix)) {
    const suffixBits = 32 - prefix;
    const subnetSuffix = i.toString(2).padStart(suffixBits, '0');
    const subnetBinary = baseBinary + subnetSuffix;
    const networkAddr = binaryToIp(subnetBinary);
    const broadcastBinary = subnetBinary.slice(0, prefix).padEnd(32, '1');
    const broadcastAddr = binaryToIp(broadcastBinary);

    subnets.push({
      network: networkAddr,
      broadcast: broadcastAddr,
      firstHost: getFirstHost(networkAddr, prefix),
      lastHost: getLastHost(broadcastAddr, prefix),
      usableHosts: getUsableHosts(prefix),
      cidr: prefix,
      subnetMask: prefixToMask(prefix),
    });
  }

  return subnets;
}

export function calculateHostRequirement(numHosts: number): HostRequirementResult | null {
  if (numHosts < 1) return null;

  let hostBits = Math.ceil(Math.log2(numHosts + 2));
  if (hostBits < 1) hostBits = 1;
  if (hostBits > 30) hostBits = 30;

  const networkBits = 32 - hostBits;
  const cidr = networkBits;
  const usableHosts = Math.pow(2, hostBits) - 2;
  const unusedHosts = usableHosts - numHosts;

  return {
    recommendedCIDR: cidr,
    subnetMask: prefixToMask(cidr),
    usableHosts,
    unusedHosts: Math.max(0, unusedHosts),
    networkBits,
    hostBits,
  };
}

export function generateSubnetMaskLookup(): SubnetMaskEntry[] {
  const entries: SubnetMaskEntry[] = [];
  for (let i = 1; i <= 32; i++) {
    entries.push({
      cidr: i,
      mask: prefixToMask(i),
      hosts: getTotalHosts(i),
      wildcard: getWildcardMask(i),
      binary: getBinaryMask(i),
    });
  }
  return entries;
}

export function getClassInfo(className: NetworkClass): {
  range: string;
  defaultMask: string;
  hosts: string;
  description: string;
} {
  const info: Record<NetworkClass, { range: string; defaultMask: string; hosts: string; description: string }> = {
    A: {
      range: '1.0.0.0 - 126.255.255.255',
      defaultMask: '255.0.0.0 (/8)',
      hosts: '16,777,214',
      description: 'Large networks (ISPs, large organizations). First octet identifies the network, last three identify hosts.',
    },
    B: {
      range: '128.0.0.0 - 191.255.255.255',
      defaultMask: '255.255.0.0 (/16)',
      hosts: '65,534',
      description: 'Medium-sized networks (universities, large companies). First two octets identify the network, last two identify hosts.',
    },
    C: {
      range: '192.0.0.0 - 223.255.255.255',
      defaultMask: '255.255.255.0 (/24)',
      hosts: '254',
      description: 'Small networks (small businesses, home networks). First three octets identify the network, last octet identifies hosts.',
    },
    D: {
      range: '224.0.0.0 - 239.255.255.255',
      defaultMask: 'N/A',
      hosts: 'N/A',
      description: 'Reserved for multicast groups. Not used for standard unicast addressing.',
    },
    E: {
      range: '240.0.0.0 - 255.255.255.255',
      defaultMask: 'N/A',
      hosts: 'N/A',
      description: 'Reserved for experimental purposes. Not used for public or private addressing.',
    },
    Unknown: {
      range: 'N/A',
      defaultMask: 'N/A',
      hosts: 'N/A',
      description: 'Unable to determine network class.',
    },
  };
  return info[className];
}

export function getPrivateIPDescription(ip: string): string {
  const octets = ip.split('.').map(Number);

  if (isLoopback(ip)) return 'Loopback (127.0.0.0/8) - Used for localhost communication within a device. Not routable on the internet.';
  if (isAPIPA(ip)) return 'Link-Local / APIPA (169.254.0.0/16) - Automatically assigned when DHCP fails. Used for local link-only communication.';
  if (isCGNAT(ip)) return 'CGNAT (100.64.0.0/10) - Carrier-Grade NAT. Used by ISPs for shared address space.';
  if (isDocumentation(ip)) return 'Documentation (TEST-NET) - Reserved for documentation and examples. Not for production use.';
  if (isBenchmark(ip)) return 'Benchmark (198.18.0.0/15) - Reserved for network benchmarking.';
  if (isExperimental(ip)) return 'Experimental / Reserved (240.0.0.0/4) - Reserved for future use.';
  if (isMulticast(ip)) return 'Multicast (224.0.0.0/4) - Reserved for multicast groups.';

  if (octets[0] === 10) return 'RFC 1918 Private (10.0.0.0/8) - Large private networks. Used by enterprises and cloud providers.';
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return 'RFC 1918 Private (172.16.0.0/12) - Medium private networks. Common in AWS VPCs.';
  if (octets[0] === 192 && octets[1] === 168) return 'RFC 1918 Private (192.168.0.0/16) - Small private networks. Common in home and small office networks.';

  return 'This is a public (globally routable) IP address.';
}

export function calculateVLSM(requirements: { name: string; hosts: number }[], baseNetwork: string, basePrefix: number): VLSMAllocation[] {
  const sorted = [...requirements].sort((a, b) => b.hosts - a.hosts);
  const allocations: VLSMAllocation[] = [];

  let currentBinary = ipToBinary(calculate(baseNetwork)?.networkAddress || baseNetwork);
  let currentPrefix = basePrefix;

  let index = 0;
  for (const req of sorted) {
    let hostBits = Math.ceil(Math.log2(req.hosts + 2));
    if (hostBits < 1) hostBits = 1;
    if (hostBits > 30) hostBits = 30;
    const neededPrefix = 32 - hostBits;

    if (neededPrefix < currentPrefix) continue;

    const actualPrefix = Math.max(neededPrefix, currentPrefix);
    const networkAddr = binaryToIp(currentBinary.slice(0, actualPrefix).padEnd(32, '0'));
    const broadcastBinary = currentBinary.slice(0, actualPrefix).padEnd(32, '1');
    const broadcastAddr = binaryToIp(broadcastBinary);
    const usable = Math.pow(2, 32 - actualPrefix) - 2;

    allocations.push({
      name: req.name || `Subnet ${index + 1}`,
      requiredHosts: req.hosts,
      cidr: actualPrefix,
      subnetMask: prefixToMask(actualPrefix),
      networkAddress: networkAddr,
      broadcastAddress: broadcastAddr,
      usableHosts: Math.max(0, usable),
      waste: Math.max(0, usable - req.hosts),
    });

    const nextStart = ipToBinary(broadcastAddr);
    const nextDecimal = parseInt(nextStart, 2) + 1;
    currentBinary = nextDecimal.toString(2).padStart(32, '0');
    index++;
  }

  return allocations;
}

export function splitSubnet(network: string, prefix: number, numSubnets: number): SubnetInfo[] {
  const bitsNeeded = Math.ceil(Math.log2(numSubnets));
  const newPrefix = prefix + bitsNeeded;
  if (newPrefix > 32) return [];
  return generateSubnets(network, prefix, newPrefix);
}

export function findSupernet(cidrs: string[]): { supernet: string; prefix: number } | null {
  if (cidrs.length === 0) return null;

  const networks = cidrs.map((c) => calculate(c)).filter(Boolean) as IPv4Result[];
  if (networks.length === 0) return null;

  const binaries = networks.map((n) => ipToBinary(n.networkAddress));
  let commonBits = 0;

  for (let i = 0; i < 32; i++) {
    const bit = binaries[0][i];
    if (binaries.every((b) => b[i] === bit)) {
      commonBits++;
    } else {
      break;
    }
  }

  const minPrefix = Math.min(...networks.map((n) => n.prefix));
  const superPrefix = Math.min(commonBits, minPrefix);

  if (superPrefix < 0) return null;

  const superBinary = binaries[0].slice(0, superPrefix).padEnd(32, '0');
  return {
    supernet: binaryToIp(superBinary),
    prefix: superPrefix,
  };
}

export function compareCIDRs(cidrA: string, cidrB: string): {
  overlap: boolean;
  aContainsB: boolean;
  bContainsA: boolean;
  sameSubnet: boolean;
  differentSubnet: boolean;
  description: string;
} {
  const resultA = calculate(cidrA);
  const resultB = calculate(cidrB);

  if (!resultA || !resultB) {
    return {
      overlap: false,
      aContainsB: false,
      bContainsA: false,
      sameSubnet: false,
      differentSubnet: false,
      description: 'Invalid input',
    };
  }

  const aStart = ipToDecimal(resultA.networkAddress);
  const aEnd = ipToDecimal(resultA.broadcastAddress);
  const bStart = ipToDecimal(resultB.networkAddress);
  const bEnd = ipToDecimal(resultB.broadcastAddress);

  const overlap = aStart <= bEnd && bStart <= aEnd;
  const aContainsB = aStart <= bStart && aEnd >= bEnd;
  const bContainsA = bStart <= aStart && bEnd >= aEnd;
  const sameSubnet = resultA.networkAddress === resultB.networkAddress && resultA.prefix === resultB.prefix;
  const differentSubnet = !overlap;

  let description: string;
  if (sameSubnet) {
    description = 'Both inputs refer to the same subnet.';
  } else if (aContainsB) {
    description = `${cidrA} contains ${cidrB}`;
  } else if (bContainsA) {
    description = `${cidrB} contains ${cidrA}`;
  } else if (overlap) {
    description = `The subnets overlap.`;
  } else {
    description = `The subnets are different and do not overlap.`;
  }

  return { overlap, aContainsB, bContainsA, sameSubnet, differentSubnet, description };
}

export function generateCIDRShareUrl(ip: string, prefix: number): string {
  const params = new URLSearchParams({ ip, prefix: prefix.toString() });
  return `${window.location.origin}/?${params.toString()}`;
}
