export interface IPv4Result {
  ip: string;
  cidr: string;
  prefix: number;
  subnetMask: string;
  wildcardMask: string;
  binaryMask: string;
  networkAddress: string;
  broadcastAddress: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number;
  totalHosts: number;
  hostBits: number;
  networkBits: number;
  ipClass: NetworkClass;
  isPrivate: boolean;
  isLoopback: boolean;
  isLinkLocal: boolean;
  isCGNAT: boolean;
  isMulticast: boolean;
  isReserved: boolean;
  isDocumentation: boolean;
  isBenchmark: boolean;
  isExperimental: boolean;
  isAPIPA: boolean;
  defaultGateway: string;
  defaultGatewayDesc: string;
  networkId: string;
  hostId: string;
  hexadecimal: string;
  decimal: number;
  binary: string;
  binaryOctets: string[];
  binaryNetwork: string;
  binaryHost: string;
  networkPortion: string;
  hostPortion: string;
}

export type NetworkClass = 'A' | 'B' | 'C' | 'D' | 'E' | 'Unknown';

export interface SubnetInfo {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number;
  cidr: number;
  subnetMask: string;
}

export interface HostRequirementResult {
  recommendedCIDR: number;
  subnetMask: string;
  usableHosts: number;
  unusedHosts: number;
  networkBits: number;
  hostBits: number;
}

export interface SubnetMaskEntry {
  cidr: number;
  mask: string;
  hosts: number;
  wildcard: string;
  binary: string;
}

export interface VLSMAllocation {
  name: string;
  requiredHosts: number;
  cidr: number;
  subnetMask: string;
  networkAddress: string;
  broadcastAddress: string;
  usableHosts: number;
  waste: number;
}

export interface HistoryEntry {
  id: string;
  input: string;
  cidr: string;
  timestamp: number;
  label?: string;
  favorite?: boolean;
}

export interface CalculationInput {
  ip?: string;
  prefix?: number;
  mask?: string;
}
