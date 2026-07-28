export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateIP(ip: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parts = ip.split('.');
  if (parts.length !== 4) {
    errors.push('IP address must have exactly 4 octets.');
    return { valid: false, errors, warnings };
  }

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];

    if (!/^\d+$/.test(part)) {
      errors.push(`Octet ${i + 1} contains non-numeric characters.`);
      continue;
    }

    if (part.length > 1 && part[0] === '0') {
      warnings.push(`Octet ${i + 1} has leading zeros (${part}).`);
    }

    const num = parseInt(part, 10);
    if (num < 0 || num > 255) {
      errors.push(`Octet ${i + 1} (${num}) is out of range (0-255).`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validatePrefix(prefix: number): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (isNaN(prefix) || !Number.isInteger(prefix)) {
    errors.push('Prefix must be an integer.');
    return { valid: false, errors, warnings };
  }

  if (prefix < 0 || prefix > 32) {
    errors.push(`Prefix /${prefix} is out of range (0-32).`);
  }

  if (prefix === 0) {
    warnings.push('Prefix /0 matches all IP addresses.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validateCIDR(input: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const cidrMatch = input.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\/(\d{1,2})$/);
  const ipOnlyMatch = input.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);

  if (!cidrMatch && !ipOnlyMatch) {
    errors.push('Invalid format. Use CIDR notation (e.g., 192.168.1.0/24) or just an IP address.');
    return { valid: false, errors, warnings };
  }

  let ip: string;
  let prefix: string | undefined;

  if (cidrMatch) {
    ip = cidrMatch[1];
    prefix = cidrMatch[2];

    const prefixResult = validatePrefix(parseInt(prefix, 10));
    errors.push(...prefixResult.errors);
    warnings.push(...prefixResult.warnings);
  } else {
    ip = ipOnlyMatch![1];
    warnings.push('No prefix specified. Defaulting to /24.');
  }

  const ipResult = validateIP(ip);
  errors.push(...ipResult.errors);
  warnings.push(...ipResult.warnings);

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  };
}
