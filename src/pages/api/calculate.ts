import type { APIRoute } from 'astro';
import { calculate } from '../../lib/ipv4';
import { calculateIPv6 } from '../../lib/ipv6';

export const GET: APIRoute = ({ url }) => {
  const cidr = url.searchParams.get('cidr');
  const prefix = url.searchParams.get('prefix');
  const version = url.searchParams.get('version') || 'ipv4';

  if (!cidr) {
    // If no cidr provided, perform calculation for default 192.168.1.0/24 with API instructions
    const defaultRes = calculate('192.168.1.0/24');
    return new Response(JSON.stringify({
      message: 'CIDR Calculator API endpoint',
      usage: 'GET /api/calculate?cidr=10.0.0.0/16 or GET /api/calculate?cidr=2001:db8::/32&version=ipv6',
      sampleResult: defaultRes
    }, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const prefixOverride = prefix ? parseInt(prefix, 10) : undefined;

  if (version === 'ipv6') {
    const result = calculateIPv6(cidr, prefixOverride);
    if (!result) {
      return new Response(JSON.stringify({ error: 'Invalid IPv6 address or prefix' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ version: 'ipv6', result }, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = calculate(cidr, prefixOverride);

  if (!result) {
    return new Response(JSON.stringify({ error: 'Invalid CIDR notation or IP address' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ version: 'ipv4', result }, null, 2), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}