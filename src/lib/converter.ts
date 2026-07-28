import { getIPv4MappedIPv6, getIPv4CompatibleIPv6, compressIPv6, extractIPv4FromMapped } from './ipv6';

export interface AddressConversion {
  decimal: string;
  binary: string;
  hex: string;
  octal: string;
  ipClass: string;
  isValid: boolean;
}

export function decimalToBinary(decimal: number): string {
  return (decimal >>> 0).toString(2).padStart(32, '0');
}

export function decimalToHex(decimal: number): string {
  return (decimal >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function decimalToOctal(decimal: number): string {
  return (decimal >>> 0).toString(8).padStart(12, '0');
}

export function binaryToDecimal(binary: string): number {
  return parseInt(binary.replace(/\s/g, ''), 2);
}

export function hexToDecimal(hex: string): number {
  return parseInt(hex.replace(/\s/g, ''), 16);
}

export function octalToDecimal(octal: string): number {
  return parseInt(octal.replace(/\s/g, ''), 8);
}

export function convertAddress(input: string, format: 'decimal' | 'binary' | 'hex' | 'octal'): AddressConversion {
  let decimal: number;

  switch (format) {
    case 'decimal':
      decimal = parseInt(input, 10);
      break;
    case 'binary':
      decimal = parseInt(input.replace(/\s/g, ''), 2);
      break;
    case 'hex':
      decimal = parseInt(input.replace(/\s/g, ''), 16);
      break;
    case 'octal':
      decimal = parseInt(input.replace(/\s/g, ''), 8);
      break;
    default:
      return { decimal: '0', binary: '0', hex: '0', octal: '0', ipClass: 'Unknown', isValid: false };
  }

  if (isNaN(decimal) || decimal < 0 || decimal > 4294967295) {
    return { decimal: '0', binary: '0', hex: '0', octal: '0', ipClass: 'Unknown', isValid: false };
  }

  const binary = decimal.toString(2).padStart(32, '0');
  const hex = decimal.toString(16).toUpperCase().padStart(8, '0');
  const octal = decimal.toString(8).padStart(12, '0');

  const firstOctet = (decimal >>> 24) & 0xff;
  let ipClass = 'Unknown';
  if (firstOctet >= 1 && firstOctet <= 126) ipClass = 'A';
  else if (firstOctet >= 128 && firstOctet <= 191) ipClass = 'B';
  else if (firstOctet >= 192 && firstOctet <= 223) ipClass = 'C';
  else if (firstOctet >= 224 && firstOctet <= 239) ipClass = 'D';
  else if (firstOctet >= 240 && firstOctet <= 255) ipClass = 'E';

  return {
    decimal: decimal.toString(),
    binary: binary.match(/.{1,8}/g)?.join(' ') || binary,
    hex,
    octal,
    ipClass,
    isValid: true,
  };
}

export function convertIPv4ToIPv6(ipv4: string): { mapped: string; compatible: string } {
  const mapped = getIPv4MappedIPv6(ipv4);
  const compatible = getIPv4CompatibleIPv6(ipv4);
  return {
    mapped: mapped ? compressIPv6(mapped) : '',
    compatible: compatible ? compressIPv6(compatible) : '',
  };
}

export function convertIPv6ToIPv4(ipv6: string): string {
  return extractIPv4FromMapped(ipv6);
}
