import {
  calculate,
  parseCIDR,
  generateSubnets,
  calculateHostRequirement,
  generateSubnetMaskLookup,
  getClassInfo,
  getPrivateIPDescription,
  compareCIDRs,
  findSupernet,
  splitSubnet,
  calculateVLSM,
  generateCIDRShareUrl,
  prefixToMask,
} from '../lib/ipv4.js';

// Prevent tree-shaking of functions used only in event handlers
void splitSubnet;
void generateSubnets;

import {
  calculateIPv6,
} from '../lib/ipv6.js';

import { convertIPv4ToIPv6 } from '../lib/converter.js';

import {
  addToHistory,
  getHistory,
  clearHistory,
  removeHistoryEntry,
  toggleFavorite,
  getFavorites,
  getTheme,
  setTheme,
  applyTheme,
  listenSystemTheme,
} from '../lib/storage.js';

function showToast(message, duration = 2000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px) scale(0.95)';
    toast.style.transition = 'opacity 0.2s, transform 0.2s';
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

function copyToClipboard(text, label) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => showToast(`Copied ${label || ''}`)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(`Copied ${label || ''}`);
}

function formatNumber(n) {
  return n.toLocaleString();
}

let currentResult = null;
let currentInput = '';
let currentPrefix = 24;

function getCalcInputs() {
  return {
    ipInput: document.getElementById('ip-input'),
    prefixInput: document.getElementById('prefix-input'),
    validationMessages: document.getElementById('validation-messages')
  };
}

function updateCalculator(e) {
  const { ipInput, prefixInput, validationMessages } = getCalcInputs();
  if (!ipInput || !prefixInput) return;

  let prefix;
  let input = '';
  let parsed = null;
  const fromPrefix = e && e.target === prefixInput;
  if (fromPrefix) {
    prefix = parseInt(prefixInput.value, 10);
    input = ipInput.value.trim().split('/')[0];
  } else {
    input = ipInput.value.trim();
    parsed = parseCIDR(input);
    if (parsed && parsed.prefix >= 0 && parsed.prefix <= 32) {
      prefix = parsed.prefix;
      prefixInput.value = prefix;
    } else {
      prefix = parseInt(prefixInput.value, 10);
    }
  }
  if (isNaN(prefix) || prefix < 0 || prefix > 32) {
    showValidation([`Prefix /${prefix} is out of range (0-32)`], []);
    clearResults();
    return;
  }
  currentPrefix = prefix;
  currentInput = input;
  if (!parsed && input.length > 0) {
    showValidation(['Invalid format. Use CIDR notation (e.g., 192.168.1.0/24) or IP address.'], []);
    clearResults();
    return;
  }
  const result = calculate(input, prefix);
  if (!result) {
    if (input.length > 0) showValidation(['Invalid IP address or prefix combination.'], []);
    else if (validationMessages) validationMessages.innerHTML = '';
    clearResults();
    return;
  }
  currentResult = result;
  if (validationMessages) validationMessages.innerHTML = '';
  renderInputPreview(result);
  renderResults(result);
  if (input.length > 0) {
    addToHistory(input, result.cidr);
    renderHistory();
    renderFavorites();
  }
}

function showValidation(errors, warnings) {
  const validationMessages = document.getElementById('validation-messages');
  if (!validationMessages) return;
  const parts = [];
  if (errors.length) parts.push(`<div class="text-xs text-[var(--color-error)]">${errors.join('<br/>')}</div>`);
  if (warnings.length) parts.push(`<div class="text-xs text-[var(--color-warning)]">${warnings.join('<br/>')}</div>`);
  validationMessages.innerHTML = parts.join('');
}

function clearResults() {
  const bits = document.getElementById('binary-bits'); if (bits) bits.innerHTML = '';
  const cb = document.getElementById('color-bar'); if (cb) cb.innerHTML = '';
  const gr = document.getElementById('grouped-results'); if (gr) gr.innerHTML = '';
  const nv = document.getElementById('network-viz'); if (nv) nv.innerHTML = '';
  const nvl = document.getElementById('network-viz-labels'); if (nvl) nvl.innerHTML = '';
  const rsc = document.getElementById('results-summary-content'); if (rsc) rsc.innerHTML = '';
  const st = document.getElementById('subnet-tbody'); if (st) st.innerHTML = '';
  const sc = document.getElementById('subnet-count'); if (sc) sc.textContent = '0 subnets';
  const scb = document.getElementById('subnet-count-badge'); if (scb) scb.textContent = '0';
  const ns = document.getElementById('no-subnets'); if (ns) ns.classList.remove('hidden');
  const preview = document.getElementById('ip-preview'); if (preview) preview.innerHTML = '';
}

function renderInputPreview(r) {
  const container = document.getElementById('ip-preview');
  if (!container) return;
  const ip = r.ip;
  const prefix = r.prefix;
  const octets = ip.split('.');
  let html = '<div class="flex items-center justify-center gap-1 flex-wrap">';
  for (let i = 0; i < 4; i++) {
    const bitStart = i * 8;
    const bitEnd = bitStart + 8;
    const isNet = bitEnd <= prefix;
    const isHost = bitStart >= prefix;
    let cls = 'px-2.5 py-1.5 rounded-md font-mono font-semibold text-[13px] min-w-[40px] text-center transition-all duration-200';
    if (isNet) {
      cls += ' bg-[var(--color-network)]/15 dark:bg-[var(--color-network)]/25 text-[var(--color-network)] dark:text-[var(--color-network)] border border-[var(--color-network)]/30 dark:border-[var(--color-network)]/40';
    } else if (isHost) {
      cls += ' bg-[var(--color-host)]/15 dark:bg-[var(--color-host)]/25 text-[var(--color-host)] dark:text-[var(--color-host)] border border-[var(--color-host)]/30 dark:border-[var(--color-host)]/40';
    } else {
      cls += ' bg-gradient-to-r from-[var(--color-network)]/15 via-transparent to-[var(--color-host)]/15 dark:from-[var(--color-network)]/25 dark:via-transparent dark:to-[var(--color-host)]/25 text-[var(--color-ink)] dark:text-white border border-[var(--color-hairline)] dark:border-[#27272A]';
    }
    html += `<span class="${cls}">${octets[i]}</span>`;
    if (i < 3) html += `<span class="text-[var(--color-mute)] dark:text-[#71717A] font-mono text-[13px] self-center">.</span>`;
  }
  html += `<span class="ml-1.5 px-2 py-1.5 rounded-md font-mono font-semibold text-[11px] bg-[var(--color-canvas-soft-2)] dark:bg-[#27272A] border border-[var(--color-hairline)] dark:border-[#27272A] text-[var(--color-body)] dark:text-[#A1A1AA]">/${prefix}</span>`;
  html += '</div>';
  container.innerHTML = html;
}

function renderResults(r) {
  renderBinaryBits(r);
  renderColorBar(r);
  renderGroupedResults(r);
  renderNetworkViz(r);
  renderSummarySidebar(r);
  renderSubnetTable(r);
}

/* ============================================
   BINARY VISUALIZATION (HERO)
   ============================================ */
function renderBinaryBits(r) {
  const container = document.getElementById('binary-bits');
  const binary = r.binary;
  let html = '';
  let tooltip = document.getElementById('bit-floating-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.id = 'bit-floating-tooltip';
    tooltip.className = 'tooltip';
    tooltip.innerHTML = '<div id="bit-tooltip-content"></div>';
    document.body.appendChild(tooltip);
  }
  let bitIndex = 0;
  const bitValues = [128, 64, 32, 16, 8, 4, 2, 1];
  for (let o = 0; o < 4; o++) {
    if (o > 0) html += `<span class="text-[var(--color-mute)] dark:text-[#71717A] text-xs self-center px-0.5 select-none" aria-hidden="true">.</span>`;
    for (let b = 0; b < 8; b++) {
      const idx = bitIndex;
      const isNetwork = idx < r.prefix;
      const bit = binary[idx];
      const octetNum = Math.floor(idx / 8) + 1;
      const bitPos = 7 - (idx % 8);
      const decimalValue = bitValues[7 - bitPos]; // 128, 64, 32, 16, 8, 4, 2, 1

      html += `<button
        class="bit-btn w-[24px] h-[28px] sm:w-[28px] sm:h-[32px] rounded-md text-[11px] sm:text-xs font-mono font-medium cursor-default transition-all duration-150
          ${isNetwork
            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50 hover:border-blue-400 dark:hover:border-blue-600'
            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50 hover:border-emerald-400 dark:hover:border-emerald-600'
          }"
        data-octet="${octetNum}"
        data-position="${idx}"
        data-value="${decimalValue}"
        data-bit="${bit}"
        tabindex="0"
        aria-label="Bit ${idx + 1}: Octet ${octetNum}, position ${bitPos}, value ${decimalValue}, ${isNetwork ? 'network' : 'host'}"
      >${bit}</button>`;
      bitIndex++;
    }
  }
  container.innerHTML = html;

  const tooltipContent = document.getElementById('bit-tooltip-content');
  container.querySelectorAll('.bit-btn').forEach((btn) => {
    const showTooltip = (e) => {
      const octet = btn.dataset.octet;
      const pos = btn.dataset.position;
      const val = btn.dataset.value;
      const bitVal = btn.dataset.bit;
      const isNet = parseInt(pos) < r.prefix;
      tooltipContent.innerHTML = `
        <div style="margin-bottom:2px;font-weight:600;font-size:12px">${isNet ? 'Network' : 'Host'} Bit</div>
        <div>Octet ${octet} &middot; Bit ${pos}</div>
        <div>Value: ${parseInt(val).toLocaleString()} &middot; Bit: ${bitVal}</div>
      `;
      const rect = btn.getBoundingClientRect();
      tooltip.style.left = rect.left + rect.width / 2 + 'px';
      tooltip.style.top = rect.top - 6 + 'px';
      tooltip.style.transform = 'translate(-50%, -100%)';
      tooltip.classList.add('visible');
    };
    const hideTooltip = () => tooltip.classList.remove('visible');
    btn.addEventListener('mouseenter', showTooltip);
    btn.addEventListener('mouseleave', hideTooltip);
    btn.addEventListener('focus', showTooltip);
    btn.addEventListener('blur', hideTooltip);
  });

  const labels = {
    octet: document.getElementById('octet-label'),
    position: document.getElementById('position-label'),
    value: document.getElementById('value-label'),
  };
  container.querySelectorAll('.bit-btn').forEach((btn) => {
    btn.addEventListener('mouseenter', () => {
      if (labels.octet) labels.octet.textContent = `Octet: ${btn.dataset.octet}`;
      if (labels.position) labels.position.textContent = `Bit: ${btn.dataset.position}`;
      if (labels.value) labels.value.textContent = `Value: ${parseInt(btn.dataset.value).toLocaleString()}`;
    });
    btn.addEventListener('focus', () => {
      if (labels.octet) labels.octet.textContent = `Octet: ${btn.dataset.octet}`;
      if (labels.position) labels.position.textContent = `Bit: ${btn.dataset.position}`;
      if (labels.value) labels.value.textContent = `Value: ${parseInt(btn.dataset.value).toLocaleString()}`;
    });
  });
}

function renderColorBar(r) {
  const bar = document.getElementById('color-bar');
  const netPercent = (r.prefix / 32) * 100;
  const hostPercent = 100 - netPercent;
  bar.innerHTML = `
    <div style="width:${netPercent}%" class="color-bar-net" title="Network portion (${r.prefix} bits)"></div>
    <div style="width:${hostPercent}%" class="color-bar-host" title="Host portion (${32 - r.prefix} bits)"></div>
  `;
}

/* ============================================
   GROUPED RESULTS
   ============================================ */
function renderGroupedResults(r) {
  const container = document.getElementById('grouped-results');
  if (!container) return;

  const groups = [
    {
      title: 'Network Information',
      icon: '<svg class="w-4 h-4 text-[var(--color-network)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
      color: 'network',
      items: [
        { label: 'Network Address', value: r.networkAddress, desc: 'The first address in the subnet. All host bits are 0. Identifies the network itself.' },
        { label: 'Broadcast Address', value: r.broadcastAddress, desc: 'The last address in the subnet. All host bits are 1. Used to send packets to every host.' },
        { label: 'First Host', value: r.firstHost, desc: 'The first usable IP address assigned to a device on this network.' },
        { label: 'Last Host', value: r.lastHost, desc: 'The last usable IP address assigned to a device on this network.' },
        { label: 'Default Gateway', value: r.defaultGateway, desc: r.defaultGatewayDesc || 'Typically the first usable host address.' },
      ],
    },
    {
      title: 'Subnet Details',
      icon: '<svg class="w-4 h-4 text-[var(--color-mask)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>',
      color: 'mask',
      items: [
        { label: 'CIDR Prefix', value: `/${r.prefix}`, desc: 'The number of network bits. Determines the subnet size.' },
        { label: 'Subnet Mask', value: r.subnetMask, desc: 'A 32-bit number where network bits are 1 and host bits are 0.' },
        { label: 'Wildcard Mask', value: r.wildcardMask, desc: 'The inverse of the subnet mask. Used in ACLs and routing protocols.' },
        { label: 'Network Bits', value: r.networkBits, desc: 'Bits used to identify the network portion of the address.' },
        { label: 'Host Bits', value: r.hostBits, desc: 'Bits available for host addresses within this subnet.' },
      ],
    },
    {
      title: 'Host Capacity',
      icon: '<svg class="w-4 h-4 text-[var(--color-host)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>',
      color: 'hosts',
      items: [
        { label: 'Total Hosts', value: formatNumber(r.totalHosts), desc: 'The total number of IP addresses in this subnet, including reserved addresses.' },
        { label: 'Usable Hosts', value: formatNumber(r.usableHosts), desc: `${r.usableHosts === 1 ? '1 host (single host, /32)' : r.usableHosts === 2 ? '2 hosts (point-to-point, /31)' : `Addresses available for devices after reserving network and broadcast.`}` },
        { label: 'Reserved Addresses', value: r.prefix >= 31 ? 0 : 2, desc: r.prefix >= 31 ? 'No reserved addresses for /31 or /32.' : 'Network and broadcast addresses that cannot be assigned to hosts.' },
      ],
    },
    {
      title: 'Binary Information',
      icon: '<svg class="w-4 h-4 text-[var(--color-binary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"/></svg>',
      color: 'binary',
      items: [
        { label: 'Binary IP', value: r.binary.match(/.{8}/g).join(' '), desc: 'The 32-bit binary representation of the IP address.' },
        { label: 'Binary Mask', value: r.binaryMask.match(/.{8}/g).join(' '), desc: 'Binary representation where network bits = 1, host bits = 0.' },
        { label: 'Network Portion', value: r.networkPortion || '0', desc: `The first ${r.prefix} bits that identify the network (highlighted in blue above).` },
        { label: 'Host Portion', value: r.hostPortion || '0', desc: `The remaining ${32 - r.prefix} bits that identify hosts (highlighted in green above).` },
      ],
    },
  ];

  const classInfo = r.ipClass ? getClassInfo(r.ipClass) : null;
  if (classInfo) {
    const flags = [
      r.isPrivate ? 'Private' : null,
      r.isLoopback ? 'Loopback' : null,
      r.isLinkLocal ? 'Link-Local' : null,
      r.isCGNAT ? 'CGNAT' : null,
      r.isMulticast ? 'Multicast' : null,
      r.isReserved ? 'Reserved' : null,
      r.isDocumentation ? 'Documentation' : null,
    ].filter(Boolean);
    groups.splice(3, 0, {
      title: 'IP Classification',
      icon: '<svg class="w-4 h-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>',
      color: 'class',
      items: [
        { label: 'IP Class', value: `Class ${r.ipClass}`, desc: classInfo.description },
        { label: 'Class Range', value: classInfo.range, desc: 'The range of IP addresses belonging to this class.' },
        { label: 'Default Mask', value: classInfo.defaultMask, desc: 'The default subnet mask for this class.' },
        { label: 'Class Hosts', value: classInfo.hosts, desc: 'Maximum number of hosts per network in this class.' },
        { label: 'Visibility', value: r.isPrivate ? 'Private' : 'Public', desc: r.isPrivate ? 'RFC 1918 private address. Not routable on the public internet.' : 'Publicly routable IP address on the internet.' },
        ...(flags.length ? [{ label: 'Flags', value: flags.join(', '), desc: 'Special characteristics of this IP address.' }] : []),
      ],
    });
  }

  const colorMap = {
    network: { bg: 'bg-blue-50/50 dark:bg-blue-950/10', border: 'border-blue-100 dark:border-blue-900/30' },
    mask: { bg: 'bg-purple-50/50 dark:bg-purple-950/10', border: 'border-purple-100 dark:border-purple-900/30' },
    hosts: { bg: 'bg-emerald-50/50 dark:bg-emerald-950/10', border: 'border-emerald-100 dark:border-emerald-900/30' },
    binary: { bg: 'bg-zinc-50/50 dark:bg-zinc-950/10', border: 'border-zinc-200 dark:border-zinc-800/30' },
    class: { bg: 'bg-amber-50/50 dark:bg-amber-950/10', border: 'border-amber-100 dark:border-amber-900/30' },
  };

  let html = '';
  groups.forEach((group, gi) => {
    const colors = colorMap[group.color] || colorMap.binary;
    html += `<div class="result-group ${colors.bg} ${colors.border} animate-fade-in-up" style="animation-delay:${gi * 0.05}s">
      <div class="flex items-center gap-2 px-4 pt-3 pb-1">
        ${group.icon}
        <h3 class="text-xs font-semibold text-[var(--color-ink)] dark:text-white tracking-tight">${group.title}</h3>
      </div>
      <div class="px-4 pb-3">
        <div class="divide-y divide-[var(--color-hairline)]/50 dark:divide-[#27272A]/50">
          ${group.items.map((item) => `
            <div class="flex items-start justify-between py-1.5 gap-3 group/row">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="text-xs text-[var(--color-mute)] dark:text-[#71717A]">${item.label}</span>
                  <button
                    class="copy-btn inline-flex items-center justify-center w-5 h-5 rounded text-[var(--color-mute)] hover:text-[var(--color-ink)] dark:hover:text-white bg-transparent border-none cursor-pointer"
                    onclick="window.__copyWithFeedback(this, '${String(item.value).replace(/'/g, "\\'")}', '${item.label}')"
                    aria-label="Copy ${item.label}"
                    title="Copy ${item.label}"
                  >
                    <svg class="w-3 h-3 copy-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                    <svg class="w-3 h-3 check-icon hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
                  </button>
                </div>
                <p class="font-mono font-semibold text-sm text-[var(--color-ink)] dark:text-white mt-0.5">${item.value}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;
  });

  container.innerHTML = html;
}

function renderNetworkViz(r) {
  const vizContainer = document.getElementById('network-viz');
  const labelsContainer = document.getElementById('network-viz-labels');
  if (!vizContainer || !labelsContainer) return;
  const netPercent = (r.prefix / 32) * 100;
  const hostPercent = 100 - netPercent;
  vizContainer.innerHTML = `
    <div class="network-viz-segment network-viz-segment-network" style="width:${netPercent}%">Network /${r.prefix}</div>
    <div class="network-viz-segment network-viz-segment-host" style="width:${hostPercent}%">Host ${32 - r.prefix}</div>
  `;
  labelsContainer.innerHTML = `
    <span>${r.networkAddress}</span>
    <span>${r.broadcastAddress}</span>
  `;
}

/* ============================================
   SUMMARY SIDEBAR
   ============================================ */
function renderSummarySidebar(r) {
  const container = document.getElementById('results-summary-content');
  if (!container) return;
  const items = [
    { label: 'Network', value: r.networkAddress },
    { label: 'Broadcast', value: r.broadcastAddress },
    { label: 'First Host', value: r.firstHost },
    { label: 'Last Host', value: r.lastHost },
    { label: 'Usable Hosts', value: formatNumber(r.usableHosts) },
    { label: 'Subnet Mask', value: r.subnetMask },
    { label: 'Prefix', value: `/${r.prefix}` },
  ];
  container.innerHTML = items.map((item) => `
    <div class="flex items-center justify-between gap-2 py-1">
      <span class="text-[11px] text-[var(--color-mute)] dark:text-[#71717A]">${item.label}</span>
      <span class="font-mono text-xs font-semibold text-[var(--color-ink)] dark:text-white text-right">${item.value}</span>
    </div>
  `).join('');
}

/* ============================================
   SUBNET TABLE (collapsible)
   ============================================ */
let subnetPage = 0;
const SUBNETS_PER_PAGE = 50;
let allSubnets = [];

function renderSubnetTable(r) {
  if (!r || r.prefix >= 32) {
    document.getElementById('subnet-tbody').innerHTML = '';
    document.getElementById('subnet-count').textContent = '0 subnets';
    document.getElementById('subnet-count-badge').textContent = '0';
    document.getElementById('no-subnets').classList.remove('hidden');
    allSubnets = [];
    return;
  }
  const subnets = generateSubnets(r.ip, r.prefix, Math.min(r.prefix + 4, 32));
  allSubnets = subnets;
  subnetPage = 0;
  if (subnets.length === 0) {
    document.getElementById('no-subnets').classList.remove('hidden');
    document.getElementById('subnet-tbody').innerHTML = '';
    document.getElementById('subnet-count').textContent = '0 subnets';
    document.getElementById('subnet-count-badge').textContent = '0';
    return;
  }
  document.getElementById('no-subnets').classList.add('hidden');
  document.getElementById('subnet-count').textContent = `${subnets.length} subnets`;
  document.getElementById('subnet-count-badge').textContent = `${subnets.length}`;
  renderSubnetPage();
  updatePagination();
}

function renderSubnetPage() {
  const tbody = document.getElementById('subnet-tbody');
  const start = subnetPage * SUBNETS_PER_PAGE;
  const pageSubnets = allSubnets.slice(start, start + SUBNETS_PER_PAGE);
  tbody.innerHTML = pageSubnets.map((s) => `
    <tr class="border-b border-[var(--color-hairline)] dark:border-[#27272A] hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#27272A]/50 transition-colors">
      <td class="p-2 font-mono text-xs">${s.network}</td>
      <td class="p-2 font-mono text-xs hidden sm:table-cell">${s.broadcast}</td>
      <td class="p-2 font-mono text-xs">${s.firstHost}</td>
      <td class="p-2 font-mono text-xs hidden md:table-cell">${s.lastHost}</td>
      <td class="p-2 font-mono text-xs">${formatNumber(s.usableHosts)}</td>
      <td class="p-2 font-mono text-xs">/${s.cidr}</td>
    </tr>
  `).join('');
}

function updatePagination() {
  const totalPages = Math.ceil(allSubnets.length / SUBNETS_PER_PAGE);
  const prevBtn = document.getElementById('subnet-prev');
  const nextBtn = document.getElementById('subnet-next');
  if (prevBtn) prevBtn.disabled = subnetPage <= 0;
  if (nextBtn) nextBtn.disabled = subnetPage >= totalPages - 1;
}

let subnetSearchTerm = '';

function filterSubnetTable() {
  const term = subnetSearchTerm.toLowerCase();
  if (!term) { renderSubnetPage(); return; }
  const filtered = allSubnets.filter((s) =>
    s.network.includes(term) || s.broadcast.includes(term) || s.firstHost.includes(term) || s.lastHost.includes(term) || s.subnetMask.includes(term) || `/${s.cidr}`.includes(term)
  );
  const tbody = document.getElementById('subnet-tbody');
  tbody.innerHTML = filtered.slice(0, 100).map((s) => `
    <tr class="border-b border-[var(--color-hairline)] dark:border-[#27272A] hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#27272A]/50 transition-colors">
      <td class="p-2 font-mono text-xs">${s.network}</td>
      <td class="p-2 font-mono text-xs hidden sm:table-cell">${s.broadcast}</td>
      <td class="p-2 font-mono text-xs">${s.firstHost}</td>
      <td class="p-2 font-mono text-xs hidden md:table-cell">${s.lastHost}</td>
      <td class="p-2 font-mono text-xs">${formatNumber(s.usableHosts)}</td>
      <td class="p-2 font-mono text-xs">/${s.cidr}</td>
    </tr>
  `).join('');
}

/* ============================================
   MASK LOOKUP
   ============================================ */
function renderMaskLookup() {
  const tbody = document.getElementById('mask-lookup-tbody');
  if (!tbody) return;
  const entries = generateSubnetMaskLookup();
  tbody.innerHTML = entries.map((e) => `
    <tr class="border-b border-[var(--color-hairline)] dark:border-[#27272A] hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#27272A]/50 transition-colors">
      <td class="p-1.5 font-mono">/${e.cidr}</td>
      <td class="p-1.5 font-mono">${e.mask}</td>
      <td class="p-1.5 font-mono">${formatNumber(e.hosts)}</td>
      <td class="p-1.5 font-mono hidden sm:table-cell">${e.wildcard}</td>
    </tr>
  `).join('');
}

function filterMaskLookup() {
  const input = document.getElementById('mask-lookup-input');
  if (!input) return;
  const term = input.value.toLowerCase().replace(/\//g, '');
  document.querySelectorAll('#mask-lookup-tbody tr').forEach((row) => {
    row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
  });
}

/* ============================================
   HISTORY & FAVORITES
   ============================================ */
function renderHistory() {
  const list = document.getElementById('history-list');
  const empty = document.getElementById('history-empty');
  const history = getHistory();
  if (history.length === 0) {
    if (list) list.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';
  if (!list) return;
  list.innerHTML = history.map((h) => `
    <div class="flex items-center justify-between gap-2 p-1.5 rounded hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#1a1a1a] transition-colors group">
      <button class="flex-1 text-left text-xs font-mono text-[var(--color-ink)] dark:text-white truncate bg-transparent border-none cursor-pointer hover:text-[var(--color-link)]" onclick="window.__loadHistory('${h.cidr}')">
        ${h.label ? `<span class="text-[var(--color-mute)]">${h.label}</span> — ` : ''}${h.cidr}
        <span class="text-[var(--color-mute)] ml-1">${new Date(h.timestamp).toLocaleDateString()}</span>
      </button>
      <div class="flex gap-1 shrink-0">
        <button class="w-5 h-5 flex items-center justify-center rounded text-[var(--color-mute)] hover:text-[var(--color-warning)] bg-transparent border-none cursor-pointer ${h.favorite ? 'text-[var(--color-warning)]' : ''}" onclick="window.__toggleFav('${h.id}')" aria-label="${h.favorite ? 'Remove from favorites' : 'Add to favorites'}">
          <svg class="w-3 h-3" fill="${h.favorite ? 'currentColor' : 'none'}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
        </button>
        <button class="w-5 h-5 flex items-center justify-center rounded text-[var(--color-mute)] hover:text-[var(--color-error)] bg-transparent border-none cursor-pointer" onclick="window.__deleteHistory('${h.id}')" aria-label="Delete history entry">
          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

function renderFavorites() {
  const list = document.getElementById('favorites-list');
  const empty = document.getElementById('favorites-empty');
  const favs = getFavorites();
  if (favs.length === 0) {
    if (list) list.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';
  if (!list) return;
  list.innerHTML = favs.map((h) => `
    <div class="flex items-center justify-between gap-2 p-1.5 rounded hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#1a1a1a] transition-colors group">
      <button class="flex-1 text-left text-xs font-mono text-[var(--color-ink)] dark:text-white truncate bg-transparent border-none cursor-pointer hover:text-[var(--color-link)]" onclick="window.__loadHistory('${h.cidr}')">
        ${h.label ? `${h.label} — ` : ''}${h.cidr}
      </button>
      <button class="w-5 h-5 flex items-center justify-center rounded text-[var(--color-warning)] bg-transparent border-none cursor-pointer" onclick="window.__toggleFav('${h.id}')" aria-label="Remove from favorites">
        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
      </button>
    </div>
  `).join('');
}

window.__copyToClipboard = copyToClipboard;
window.__loadHistory = function(cidr) {
  const ipInput = document.getElementById('ip-input');
  if (ipInput) {
    ipInput.value = cidr;
    updateCalculator();
  }
};
window.__toggleFav = function(id) {
  toggleFavorite(id);
  renderHistory();
  renderFavorites();
};
window.__deleteHistory = function(id) {
  const entry = getHistory().find((h) => h.id === id);
  if (entry) removeHistoryEntry(id);
  renderHistory();
  renderFavorites();
};

window.__copyWithFeedback = function(btn, text, label) {
  copyToClipboard(text, label);
  const copyIcon = btn.querySelector('.copy-icon');
  const checkIcon = btn.querySelector('.check-icon');
  if (copyIcon && checkIcon) {
    copyIcon.classList.add('hidden');
    checkIcon.classList.remove('hidden');
    setTimeout(() => {
      copyIcon.classList.remove('hidden');
      checkIcon.classList.add('hidden');
    }, 1500);
  }
};

/* ============================================
   INIT
   ============================================ */
function init() {
  // Theme
  updateThemeUI();
  listenSystemTheme();

  const ipInput = document.getElementById('ip-input');
  const prefixInput = document.getElementById('prefix-input');

  // Input listeners
  if (ipInput) {
    ipInput.addEventListener('input', updateCalculator);
    ipInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { ipInput.value = ''; ipInput.focus(); updateCalculator(); }
    });
  }
  if (prefixInput) {
    prefixInput.addEventListener('input', updateCalculator);
    prefixInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') { e.preventDefault(); prefixInput.value = Math.min(32, (parseInt(prefixInput.value, 10) || 0) + 1); updateCalculator(e); }
      if (e.key === 'ArrowDown') { e.preventDefault(); prefixInput.value = Math.max(0, (parseInt(prefixInput.value, 10) || 0) - 1); updateCalculator(e); }
    });
  }

  // Quick presets
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (prefixInput) {
        prefixInput.value = btn.dataset.prefix;
        if (ipInput) {
          ipInput.value = ipInput.value.trim().split('/')[0];
        }
      }
      document.querySelectorAll('.preset-btn').forEach((b) => {
        b.className = b.className.replace(/(bg-\[var\(--color-link-bg-soft\)\]|dark:bg-\[#2563EB22\]|border-\[var\(--color-link\)\]\/30|dark:border-\[#2563EB\]\/30|text-\[var\(--color-link\)\]|dark:text-\[#60A5FA\])/g, '');
        b.classList.remove('bg-[var(--color-link-bg-soft)]', 'dark:bg-[#2563EB22]', 'border-[var(--color-link)]/30', 'dark:border-[#2563EB]/30', 'text-[var(--color-link)]', 'dark:text-[#60A5FA]');
      });
      btn.classList.add('bg-[var(--color-link-bg-soft)]', 'dark:bg-[#2563EB22]', 'border-[var(--color-link)]/30', 'dark:border-[#2563EB]/30', 'text-[var(--color-link)]', 'dark:text-[#60A5FA]');
      updateCalculator();
    });
  });

  // Subnet table
  document.getElementById('subnet-prev')?.addEventListener('click', () => {
    if (subnetPage > 0) { subnetPage--; renderSubnetPage(); updatePagination(); }
  });
  document.getElementById('subnet-next')?.addEventListener('click', () => {
    const totalPages = Math.ceil(allSubnets.length / SUBNETS_PER_PAGE);
    if (subnetPage < totalPages - 1) { subnetPage++; renderSubnetPage(); updatePagination(); }
  });
  document.getElementById('subnet-search')?.addEventListener('input', (e) => {
    subnetSearchTerm = e.target.value;
    filterSubnetTable();
  });

  // Subnet toggle
  const subnetToggle = document.getElementById('subnet-toggle');
  const subnetContent = document.getElementById('subnet-content');
  if (subnetToggle && subnetContent) {
    subnetToggle.addEventListener('click', () => {
      const expanded = subnetToggle.getAttribute('aria-expanded') === 'true';
      subnetToggle.setAttribute('aria-expanded', !expanded);
      subnetContent.classList.toggle('open');
      document.getElementById('subnet-chevron').style.transform = expanded ? '' : 'rotate(180deg)';
    });
    // Default open on desktop
    if (window.innerWidth >= 1024) {
      subnetToggle.setAttribute('aria-expanded', 'true');
      subnetContent.classList.add('open');
      document.getElementById('subnet-chevron').style.transform = 'rotate(180deg)';
    }
  }

  // Mask lookup
  renderMaskLookup();
  document.getElementById('mask-lookup-input')?.addEventListener('input', filterMaskLookup);

  // Host requirement
  document.getElementById('calc-host-btn')?.addEventListener('click', () => {
    const num = parseInt(document.getElementById('host-req-input').value, 10);
    const result = calculateHostRequirement(num);
    if (result) {
      document.getElementById('host-req-results').classList.remove('hidden');
      document.getElementById('host-req-cidr').textContent = `/${result.recommendedCIDR}`;
      document.getElementById('host-req-mask').textContent = result.subnetMask;
      document.getElementById('host-req-usable').textContent = formatNumber(result.usableHosts);
    }
  });

  // Compare CIDRs
  function updateCompare() {
    const a = document.getElementById('cidr-a')?.value.trim();
    const b = document.getElementById('cidr-b')?.value.trim();
    const resultDiv = document.getElementById('compare-results');
    if (!a || !b) { resultDiv.innerHTML = ''; return; }
    const result = compareCIDRs(a, b);
    resultDiv.innerHTML = `
      <div class="p-2 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] mt-1">
        <p class="text-xs font-mono">${result.description}</p>
      </div>
    `;
  }
  document.getElementById('cidr-a')?.addEventListener('input', updateCompare);
  document.getElementById('cidr-b')?.addEventListener('input', updateCompare);
  document.getElementById('compare-btn')?.addEventListener('click', updateCompare);

  // Supernet
  document.getElementById('calc-supernet-btn')?.addEventListener('click', () => {
    const input = document.getElementById('supernet-input');
    const cidrs = input.value.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const result = findSupernet(cidrs);
    const resultDiv = document.getElementById('supernet-results');
    if (result) {
      resultDiv.innerHTML = `<div class="p-2 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono">Summary Route: <strong class="text-[var(--color-ink)] dark:text-white">${result.supernet}/${result.prefix}</strong></div>`;
    } else {
      resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not calculate supernet.</p>';
    }
  });

  // Subnet splitter
  document.getElementById('split-btn')?.addEventListener('click', () => {
    const network = document.getElementById('split-cidr')?.value.trim();
    const count = parseInt(document.getElementById('split-count')?.value, 10);
    const resultDiv = document.getElementById('split-results');
    if (!network) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a network CIDR.</p>'; return; }
    const parsed = parseCIDR(network);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR format.</p>'; return; }
    const subnets = splitSubnet(parsed.ip, parsed.prefix, count);
    if (subnets.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not split network.</p>'; return; }
    resultDiv.innerHTML = `<div class="max-h-32 overflow-y-auto space-y-1">${subnets.slice(0, 20).map((s) => `<div class="flex justify-between p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><span>${s.network}/${s.cidr}</span><span class="text-[var(--color-mute)]">${formatNumber(s.usableHosts)} hosts</span></div>`).join('')}${subnets.length > 20 ? `<p class="text-xs text-[var(--color-mute)] text-center pt-1">... and ${subnets.length - 20} more</p>` : ''}</div>`;
  });

  // VLSM
  document.getElementById('vlsm-btn')?.addEventListener('click', () => {
    const network = document.getElementById('vlsm-network')?.value.trim();
    const hostsStr = document.getElementById('vlsm-hosts')?.value.trim();
    const resultDiv = document.getElementById('vlsm-results');
    if (!network || !hostsStr) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter both network and host requirements.</p>'; return; }
    const parsed = parseCIDR(network);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR format.</p>'; return; }
    const hosts = hostsStr.split(/[,\s]+/).map(Number).filter((n) => !isNaN(n) && n > 0);
    if (hosts.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter valid host numbers.</p>'; return; }
    const requirements = hosts.map((h, i) => ({ name: `VLAN ${i + 1}`, hosts: h }));
    const allocations = calculateVLSM(requirements, parsed.ip, parsed.prefix);
    if (allocations.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not allocate subnets.</p>'; return; }
    resultDiv.innerHTML = `<div class="max-h-32 overflow-y-auto space-y-1">${allocations.map((a) => `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><div class="flex justify-between"><span class="font-medium">${a.name}</span><span class="text-[var(--color-mute)]">/${a.cidr}</span></div><div class="flex justify-between text-[var(--color-mute)]">${a.networkAddress} - ${a.broadcastAddress}</div></div>`).join('')}</div>`;
  });

  // Copy all
  document.getElementById('copy-all-btn')?.addEventListener('click', () => {
    if (currentResult) {
      const r = currentResult;
      const text = [
        `IP Address: ${r.ip}`,
        `CIDR Notation: ${r.cidr}`,
        `Subnet Mask: ${r.subnetMask}`,
        `Wildcard Mask: ${r.wildcardMask}`,
        `Network Address: ${r.networkAddress}`,
        `Broadcast Address: ${r.broadcastAddress}`,
        `First Host: ${r.firstHost}`,
        `Last Host: ${r.lastHost}`,
        `Usable Hosts: ${formatNumber(r.usableHosts)}`,
        `Total Hosts: ${formatNumber(r.totalHosts)}`,
        `Host Bits: ${r.hostBits}`,
        `Network Bits: ${r.networkBits}`,
        `IP Class: ${r.ipClass}`,
        `Default Gateway: ${r.defaultGateway}`,
      ].join('\n');
      copyToClipboard(text, 'all results');
    } else {
      const resultContainers = document.querySelectorAll('#grouped-results, #planner-results, #acl-results, #ipv6-results, #ipv4-to-ipv6-results, #aws-results, #azure-results, #gcp-results, #supernet-results, #split-results, #vlsm-results, #compare-results, #mask-lookup-tbody, #tf-results, #bulk-results, #iq-list');
      let text = '';
      resultContainers.forEach((el) => {
        if (el.textContent.trim()) text += el.textContent.trim() + '\n';
      });
      if (text) {
        copyToClipboard(text.trim(), 'results');
      } else {
        copyToClipboard(document.title, '');
      }
    }
    const _btn = document.getElementById('copy-all-btn');
    if (_btn) { _btn.classList.add('copied-feedback'); const _orig = _btn.innerHTML; _btn.innerHTML = 'Copied!'; setTimeout(() => { _btn.innerHTML = _orig; _btn.classList.remove('copied-feedback'); }, 2000); }
  });

  // Copy all sidebar
  document.getElementById('copy-all-sidebar')?.addEventListener('click', () => {
    document.getElementById('copy-all-btn')?.click();
    const _btn = document.getElementById('copy-all-sidebar');
    if (_btn) { _btn.classList.add('copied-feedback'); const _orig = _btn.innerHTML; _btn.innerHTML = 'Copied!'; setTimeout(() => { _btn.innerHTML = _orig; _btn.classList.remove('copied-feedback'); }, 2000); }
  });

  // Export JSON
  document.getElementById('export-json-btn')?.addEventListener('click', () => {
    if (!currentResult) return;
    downloadBlob(new Blob([JSON.stringify(currentResult, null, 2)], { type: 'application/json' }), 'cidr-result.json');
    showToast('Exported JSON');
  });

  // Export CSV
  document.getElementById('export-csv-btn')?.addEventListener('click', () => {
    if (!currentResult) return;
    const r = currentResult;
    const csv = ['Field,Value', `IP Address,${r.ip}`, `CIDR,${r.cidr}`, `Subnet Mask,${r.subnetMask}`, `Network Address,${r.networkAddress}`, `Broadcast Address,${r.broadcastAddress}`, `First Host,${r.firstHost}`, `Last Host,${r.lastHost}`, `Usable Hosts,${r.usableHosts}`, `Total Hosts,${r.totalHosts}`];
    downloadBlob(new Blob([csv.join('\n')], { type: 'text/csv' }), 'cidr-result.csv');
    showToast('Exported CSV');
  });

  // Export subnet CSV
  document.getElementById('export-subnet-csv')?.addEventListener('click', () => {
    if (allSubnets.length === 0) { showToast('No subnets to export'); return; }
    const csv = ['Network,Broadcast,First Host,Last Host,Usable Hosts,CIDR', ...allSubnets.map((s) => `${s.network},${s.broadcast},${s.firstHost},${s.lastHost},${s.usableHosts},/${s.cidr}`)];
    downloadBlob(new Blob([csv.join('\n')], { type: 'text/csv' }), 'cidr-subnets.csv');
    showToast('Exported subnets CSV');
  });

  // Share
  document.getElementById('share-btn')?.addEventListener('click', () => {
    if (currentResult) {
      const url = generateCIDRShareUrl(currentResult.ip, currentResult.prefix);
      copyToClipboard(url, 'share URL');
    } else {
      copyToClipboard(window.location.href, 'page URL');
    }
    const _btn = document.getElementById('share-btn');
    if (_btn) { _btn.classList.add('copied-feedback'); const _orig = _btn.innerHTML; _btn.innerHTML = 'URL Copied!'; setTimeout(() => { _btn.innerHTML = _orig; _btn.classList.remove('copied-feedback'); }, 2000); }
  });

  // Print
  document.getElementById('print-btn')?.addEventListener('click', () => window.print());

  // History
  document.getElementById('clear-history-btn')?.addEventListener('click', () => {
    clearHistory();
    renderHistory();
    renderFavorites();
    showToast('History cleared');
  });

  // URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const urlIp = urlParams.get('ip');
  const urlPrefix = urlParams.get('prefix');
  if (urlIp && ipInput) ipInput.value = urlIp;
  if (urlPrefix && prefixInput) {
    const p = parseInt(urlPrefix, 10);
    if (!isNaN(p) && p >= 0 && p <= 32) prefixInput.value = p;
  }

  // Current year
  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Initial calc if main calculator present
  if (ipInput) {
    updateCalculator();
  }
  renderHistory();
  renderFavorites();

  // IPv6 Calculator (inline in tools)
  document.getElementById('ipv6-calc-btn')?.addEventListener('click', () => {
    const input = document.getElementById('ipv6-input')?.value.trim();
    const prefix = parseInt(document.getElementById('ipv6-prefix')?.value, 10);
    const resultDiv = document.getElementById('ipv6-results');
    if (!input) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter an IPv6 address.</p>'; return; }
    const result = calculateIPv6(input, isNaN(prefix) ? undefined : prefix);
    if (!result) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid IPv6 address.</p>'; return; }
    resultDiv.innerHTML = `<div class="space-y-1.5 text-xs font-mono">
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Compressed:</span> <strong class="text-[var(--color-ink)] dark:text-white">${result.compressed}</strong></div>
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Expanded:</span> <strong class="text-[var(--color-ink)] dark:text-white">${result.expanded}</strong></div>
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Network:</span> <strong class="text-[var(--color-ink)] dark:text-white">${result.networkAddress}/${result.prefix}</strong></div>
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Host Count:</span> <strong class="text-[var(--color-ink)] dark:text-white">${result.hostCount.toString()}</strong></div>
    </div>`;
  });

  // IPv4 to IPv6 Converter
  document.getElementById('ipv4-to-ipv6-btn')?.addEventListener('click', () => {
    const input = document.getElementById('ipv4-to-ipv6-input')?.value.trim();
    const resultDiv = document.getElementById('ipv4-to-ipv6-results');
    if (!input) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter an IPv4 address.</p>'; return; }
    const conv = convertIPv4ToIPv6(input);
    if (!conv.mapped) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid IPv4 address.</p>'; return; }
    resultDiv.innerHTML = `<div class="space-y-1.5 text-xs font-mono">
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Mapped:</span> <strong class="text-[var(--color-ink)] dark:text-white">${conv.mapped}</strong></div>
      <div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a]"><span class="text-[var(--color-mute)]">Compatible:</span> <strong class="text-[var(--color-ink)] dark:text-white">${conv.compatible}</strong></div>
    </div>`;
  });

  // AWS VPC
  document.getElementById('aws-plan-btn')?.addEventListener('click', () => {
    const vpc = document.getElementById('aws-vpc')?.value.trim();
    const azs = parseInt(document.getElementById('aws-azs')?.value, 10);
    const resultDiv = document.getElementById('aws-results');
    if (!vpc) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a VPC CIDR.</p>'; return; }
    const parsed = parseCIDR(vpc);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const subnets = splitSubnet(parsed.ip, parsed.prefix, azs * 4);
    if (subnets.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not plan VPC.</p>'; return; }
    const azNames = ['us-east-1a', 'us-east-1b', 'us-east-1c'];
    const types = ['Public', 'Private', 'Database', 'Reserved'];
    let html = '<div class="max-h-32 overflow-y-auto space-y-1">';
    let idx = 0;
    for (let az = 0; az < azs; az++) {
      for (const type of types) {
        if (idx >= subnets.length) break;
        const s = subnets[idx];
        html += `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><span class="text-[var(--color-mute)]">${azNames[az]}</span> — <strong>${type}</strong>: ${s.network}/${s.cidr}</div>`;
        idx++;
      }
    }
    html += '</div>';
    resultDiv.innerHTML = html;
  });

  // Azure VNet
  document.getElementById('azure-plan-btn')?.addEventListener('click', () => {
    const vnet = document.getElementById('azure-vnet')?.value.trim();
    const resultDiv = document.getElementById('azure-results');
    if (!vnet) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a VNet CIDR.</p>'; return; }
    const parsed = parseCIDR(vnet);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const subnets = splitSubnet(parsed.ip, parsed.prefix, 8);
    if (subnets.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not plan VNet.</p>'; return; }
    const types = ['GatewaySubnet', 'AzureFirewallSubnet', 'App', 'Data', 'Web', 'API', 'Management', 'Shared'];
    let html = '<div class="max-h-32 overflow-y-auto space-y-1">';
    subnets.slice(0, 8).forEach((s, i) => {
      html += `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><strong>${types[i] || `Subnet ${i+1}`}</strong>: ${s.network}/${s.cidr}</div>`;
    });
    html += '</div>';
    resultDiv.innerHTML = html;
  });

  // GCP VPC
  document.getElementById('gcp-plan-btn')?.addEventListener('click', () => {
    const vpc = document.getElementById('gcp-vpc')?.value.trim();
    const resultDiv = document.getElementById('gcp-results');
    if (!vpc) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a VPC CIDR.</p>'; return; }
    const parsed = parseCIDR(vpc);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const subnets = splitSubnet(parsed.ip, parsed.prefix, 6);
    if (subnets.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not plan VPC.</p>'; return; }
    const regions = ['us-central1', 'us-east1', 'europe-west1', 'asia-east1', 'us-west1', 'southamerica-east1'];
    let html = '<div class="max-h-32 overflow-y-auto space-y-1">';
    subnets.slice(0, 6).forEach((s, i) => {
      html += `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><span class="text-[var(--color-mute)]">${regions[i]}</span>: ${s.network}/${s.cidr}</div>`;
    });
    html += '</div>';
    resultDiv.innerHTML = html;
  });

  // Terraform Generator
  document.getElementById('tf-gen-btn')?.addEventListener('click', () => {
    const cidr = document.getElementById('tf-cidr')?.value.trim();
    const resultDiv = document.getElementById('tf-results');
    if (!cidr) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a CIDR.</p>'; return; }
    const parsed = parseCIDR(cidr);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const subnets = splitSubnet(parsed.ip, parsed.prefix, 4);
    if (subnets.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not generate.</p>'; return; }
    const tf = `variable "vpc_cidr" {\n  default = "${cidr}"\n}\n\nvariable "subnet_cidrs" {\n  default = [${subnets.slice(0, 4).map((s) => `\n    "${s.network}/${s.cidr}"`).join(',')}\n  ]\n}`;
    resultDiv.innerHTML = `<pre class="p-2 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono overflow-x-auto whitespace-pre-wrap">${tf}</pre>`;
  });

  // Network Planner
  let plannerSegments = [];
  document.getElementById('planner-add-btn')?.addEventListener('click', () => {
    const name = document.getElementById('planner-name')?.value.trim();
    const hosts = parseInt(document.getElementById('planner-hosts')?.value, 10);
    if (!name || isNaN(hosts) || hosts < 1) return;
    plannerSegments.push({ name, hosts });
    document.getElementById('planner-name').value = '';
    document.getElementById('planner-hosts').value = '';
    renderPlannerSegments();
  });

  function renderPlannerSegments() {
    const container = document.getElementById('planner-segments');
    container.innerHTML = plannerSegments.map((s, i) => `
      <div class="flex justify-between items-center p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono">
        <span><strong>${s.name}</strong>: ${s.hosts} hosts</span>
        <button class="text-[var(--color-error)] bg-transparent border-none cursor-pointer" onclick="window.__removePlannerSegment(${i})">x</button>
      </div>
    `).join('');
  }

  window.__removePlannerSegment = function(index) {
    plannerSegments.splice(index, 1);
    renderPlannerSegments();
  };

  document.getElementById('planner-calc-btn')?.addEventListener('click', () => {
    const base = document.getElementById('planner-base')?.value.trim();
    const resultDiv = document.getElementById('planner-results');
    if (!base || plannerSegments.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Add segments and enter a base network.</p>'; return; }
    const parsed = parseCIDR(base);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid base network.</p>'; return; }
    const allocations = calculateVLSM(plannerSegments, parsed.ip, parsed.prefix);
    if (allocations.length === 0) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Could not allocate.</p>'; return; }
    resultDiv.innerHTML = '<div class="max-h-32 overflow-y-auto space-y-1">' + allocations.map((a) => `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono"><div class="flex justify-between"><strong>${a.name}</strong> <span class="text-[var(--color-mute)]">/${a.cidr}</span></div><div class="text-[var(--color-mute)]">${a.networkAddress} - ${a.broadcastAddress}</div></div>`).join('') + '</div>';
  });

  // ACL Generator
  document.getElementById('acl-gen-btn')?.addEventListener('click', () => {
    const cidr = document.getElementById('acl-cidr')?.value.trim();
    const platform = document.getElementById('acl-platform')?.value;
    const resultDiv = document.getElementById('acl-results');
    if (!cidr) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a CIDR.</p>'; return; }
    const parsed = parseCIDR(cidr);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const r = calculate(cidr);
    if (!r) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    let acl = '';
    switch (platform) {
      case 'cisco': acl = `access-list 100 permit ip ${r.networkAddress} ${r.wildcardMask} any\naccess-list 100 deny ip any any`; break;
      case 'iptables': acl = `iptables -A INPUT -s ${r.networkAddress}/${r.prefix} -j ACCEPT\niptables -A INPUT -j DROP`; break;
      case 'aws': acl = `resource "aws_security_group_rule" "allow_cidr" {\n  type = "ingress"\n  from_port = 0\n  to_port = 0\n  protocol = "-1"\n  cidr_blocks = ["${r.networkAddress}/${r.prefix}"]\n  security_group_id = aws_security_group.main.id\n}`; break;
      case 'azure': acl = `resource "azurerm_network_security_rule" "allow_cidr" {\n  name = "AllowCIDR"\n  priority = 100\n  direction = "Inbound"\n  access = "Allow"\n  protocol = "*"\n  source_address_prefixes = ["${r.networkAddress}/${r.prefix}"]\n  destination_address_prefixes = ["*"]\n  resource_group_name = azurerm_resource_group.main.name\n  network_security_group_name = azurerm_network_security_group.main.name\n}`; break;
      case 'terraform': acl = `variable "allowed_cidr" {\n  default = "${r.networkAddress}/${r.prefix}"\n}\n\nresource "aws_security_group" "main" {\n  name = "main-sg"\n  ingress {\n    from_port = 0\n    to_port = 0\n    protocol = "-1"\n    cidr_blocks = [var.allowed_cidr]\n  }\n}`; break;
    }
    resultDiv.innerHTML = `<pre class="p-2 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono overflow-x-auto whitespace-pre-wrap">${acl}</pre>`;
  });

  // Terraform Generator
  document.getElementById('tf-gen-btn')?.addEventListener('click', () => {
    const cidr = document.getElementById('tf-cidr')?.value.trim();
    const platform = document.getElementById('tf-platform')?.value || 'all';
    const resultDiv = document.getElementById('tf-results');
    if (!cidr) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter a CIDR.</p>'; return; }
    const parsed = parseCIDR(cidr);
    if (!parsed) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const r = calculate(cidr);
    if (!r) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Invalid CIDR.</p>'; return; }
    const region = 'us-east-1';
    const zone = 'us-east-1a';
    const parts = [];
    if (platform === 'all' || platform === 'aws') {
      parts.push(`# ===================================================
# AWS Terraform Subnet
# ===================================================
variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  default     = "${r.networkAddress}/${r.prefix}"
}

resource "aws_vpc" "main" {
  cidr_block = var.vpc_cidr
  tags = {
    Name = "main-vpc"
  }
}

resource "aws_subnet" "main" {
  vpc_id     = aws_vpc.main.id
  cidr_block = var.vpc_cidr
  availability_zone = "${zone}"
  map_public_ip_on_launch = true
  tags = {
    Name = "main-subnet"
  }
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "subnet_id" {
  value = aws_subnet.main.id
}\n`);
    }
    if (platform === 'all' || platform === 'azure') {
      parts.push(`# ===================================================
# Azure Terraform Subnet
# ===================================================
variable "azure_cidr" {
  description = "CIDR block for the Azure VNet"
  default     = "${r.networkAddress}/${r.prefix}"
}

resource "azurerm_resource_group" "main" {
  name     = "main-resources"
  location = "East US"
}

resource "azurerm_virtual_network" "main" {
  name                = "main-vnet"
  address_space       = [var.azure_cidr]
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
}

resource "azurerm_subnet" "main" {
  name                 = "main-subnet"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = [var.azure_cidr]
}

output "vnet_id" {
  value = azurerm_virtual_network.main.id
}

output "subnet_id" {
  value = azurerm_subnet.main.id
}\n`);
    }
    if (platform === 'all' || platform === 'gcp') {
      parts.push(`# ===================================================
# GCP Terraform Subnet
# ===================================================
variable "gcp_cidr" {
  description = "CIDR block for the GCP subnet"
  default     = "${r.networkAddress}/${r.prefix}"
}

resource "google_compute_network" "main" {
  name                    = "main-vpc"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "main" {
  name          = "main-subnet"
  ip_cidr_range = var.gcp_cidr
  region        = "us-east1"
  network       = google_compute_network.main.id
}

output "vpc_self_link" {
  value = google_compute_network.main.self_link
}

output "subnet_self_link" {
  value = google_compute_subnetwork.main.self_link
}\n`);
    }
    const code = parts.join('\n');
    resultDiv.innerHTML = `<pre class="p-2 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono overflow-x-auto whitespace-pre-wrap">${code}</pre>`;
  });

  // Terraform Generator auto-run
  if (document.getElementById('tf-gen-btn')) {
    document.getElementById('tf-cidr')?.addEventListener('input', () => document.getElementById('tf-gen-btn').click());
    document.getElementById('tf-platform')?.addEventListener('change', () => document.getElementById('tf-gen-btn').click());
    document.getElementById('tf-gen-btn')?.click();
  }

  // Bulk Calculator
  let bulkResults = [];
  document.getElementById('bulk-calc-btn')?.addEventListener('click', () => {
    const input = document.getElementById('bulk-input')?.value.trim();
    const resultDiv = document.getElementById('bulk-results');
    const summary = document.getElementById('bulk-summary');
    if (!input) { resultDiv.innerHTML = '<p class="text-xs text-[var(--color-error)]">Enter CIDRs.</p>'; return; }
    const lines = input.split('\n').map((l) => l.trim()).filter(Boolean);
    bulkResults = [];
    let html = '<div class="space-y-0.5">';
    let valid = 0;
    for (const line of lines) {
      const r = calculate(line);
      if (r) { valid++; bulkResults.push(r); html += `<div class="p-1.5 rounded bg-[var(--color-canvas-soft-2)] dark:bg-[#1a1a1a] text-xs font-mono flex justify-between items-center"><span class="font-medium">${r.cidr}</span><span class="text-[var(--color-mute)]">${r.networkAddress} – ${r.broadcastAddress}  (${formatNumber(r.usableHosts)} hosts)</span></div>`; }
      else { html += `<div class="p-1.5 rounded bg-[var(--color-error-soft)] dark:bg-[#3a1a1a] text-xs font-mono text-[var(--color-error)]">Invalid: ${line}</div>`; }
    }
    html += '</div>';
    resultDiv.innerHTML = html;
    summary.textContent = `${valid} of ${lines.length} valid`;
  });

  document.getElementById('bulk-csv-btn')?.addEventListener('click', () => {
    if (bulkResults.length === 0) { showToast('No results to export'); return; }
    const csv = ['CIDR,Network,Broadcast,Hosts', ...bulkResults.map((r) => `${r.cidr},${r.networkAddress},${r.broadcastAddress},${r.usableHosts}`)];
    downloadBlob(new Blob([csv.join('\n')], { type: 'text/csv' }), 'bulk-cidr-results.csv');
    showToast('Downloaded CSV');
  });

  document.getElementById('bulk-json-btn')?.addEventListener('click', () => {
    if (bulkResults.length === 0) { showToast('No results to export'); return; }
    downloadBlob(new Blob([JSON.stringify(bulkResults, null, 2)], { type: 'application/json' }), 'bulk-cidr-results.json');
    showToast('Downloaded JSON');
  });

  document.getElementById('bulk-clear-btn')?.addEventListener('click', () => {
    document.getElementById('bulk-input').value = '';
    document.getElementById('bulk-results').innerHTML = '';
    document.getElementById('bulk-summary').textContent = '';
    bulkResults = [];
  });

  // Bulk auto-run
  if (document.getElementById('bulk-calc-btn')) {
    document.getElementById('bulk-input')?.addEventListener('input', () => document.getElementById('bulk-calc-btn').click());
    document.getElementById('bulk-calc-btn')?.click();
  }

  // Practice mode
  let practiceScore = 0;
  let practiceTimer = 0;
  let practiceInterval = null;
  let practiceAnswer = '';

  function generatePracticeQuestion() {
    const prefixes = [24, 25, 26, 27, 28, 29, 30];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const ip = `${10 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}.0`;
    const r = calculate(`${ip}/${prefix}`);
    if (!r) return generatePracticeQuestion();
    const types = [
      { q: `Subnet mask for ${r.cidr}?`, a: r.subnetMask },
      { q: `Network address for ${r.cidr}?`, a: r.networkAddress },
      { q: `Broadcast address for ${r.cidr}?`, a: r.broadcastAddress },
      { q: `Usable hosts in ${r.cidr}?`, a: String(r.usableHosts) },
      { q: `First host in ${r.cidr}?`, a: r.firstHost },
      { q: `Last host in ${r.cidr}?`, a: r.lastHost },
    ];
    const q = types[Math.floor(Math.random() * types.length)];
    practiceAnswer = q.a.toLowerCase();
    document.getElementById('practice-question').textContent = q.q;
    document.getElementById('practice-answer').value = '';
    document.getElementById('practice-feedback').textContent = '';
    if (practiceInterval) clearInterval(practiceInterval);
    practiceTimer = 0;
    practiceInterval = setInterval(() => { practiceTimer++; document.getElementById('practice-timer').textContent = `${practiceTimer}s`; }, 1000);
  }

  document.getElementById('practice-new-btn')?.addEventListener('click', generatePracticeQuestion);
  document.getElementById('practice-next-btn')?.addEventListener('click', generatePracticeQuestion);
  document.getElementById('practice-submit-btn')?.addEventListener('click', () => {
    const answer = document.getElementById('practice-answer')?.value.trim().toLowerCase();
    const feedback = document.getElementById('practice-feedback');
    if (!answer) { feedback.textContent = 'Enter an answer.'; return; }
    if (answer === practiceAnswer) { practiceScore++; feedback.innerHTML = '<span class="text-green-600 font-medium">Correct!</span>'; }
    else { feedback.innerHTML = `<span class="text-[var(--color-error)]">Incorrect. Answer: ${practiceAnswer}</span>`; }
    document.getElementById('practice-score').textContent = practiceScore;
    if (practiceInterval) clearInterval(practiceInterval);
  });
  document.getElementById('practice-answer')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('practice-submit-btn')?.click(); });

  // Auto-start practice question
  if (document.getElementById('practice-question')) {
    setTimeout(() => { if (!document.getElementById('practice-question').textContent) generatePracticeQuestion(); }, 200);
  }

  // Quiz
  let quizState = { questions: [], current: 0, score: 0, total: 0, active: false };
  function generateQuizQuestions(count) {
    const questions = [];
    const prefixes = [24, 25, 26, 27, 28, 29, 30];
    for (let i = 0; i < (count || 10); i++) {
      const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
      const ip = `${10 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}.0`;
      const r = calculate(`${ip}/${prefix}`);
      if (!r) { i--; continue; }
      const types = [
        { q: `Subnet mask for ${r.cidr}?`, a: r.subnetMask },
        { q: `Network address for ${r.cidr}?`, a: r.networkAddress },
        { q: `Broadcast address for ${r.cidr}?`, a: r.broadcastAddress },
        { q: `Usable hosts in ${r.cidr}?`, a: String(r.usableHosts) },
        { q: `First host in ${r.cidr}?`, a: r.firstHost },
        { q: `Last host in ${r.cidr}?`, a: r.lastHost },
      ];
      questions.push(types[Math.floor(Math.random() * types.length)]);
    }
    return questions;
  }

  function showQuizQuestion() {
    if (quizState.current >= quizState.questions.length) {
      document.getElementById('quiz-area').classList.add('hidden');
      showToast(`Quiz complete! Score: ${quizState.score}/${quizState.total}`);
      return;
    }
    const q = quizState.questions[quizState.current];
    document.getElementById('quiz-question').textContent = q.q;
    document.getElementById('quiz-answer').value = '';
    document.getElementById('quiz-feedback').textContent = '';
    document.getElementById('quiz-progress').textContent = `Question ${quizState.current + 1} of ${quizState.questions.length}`;
  }

  document.getElementById('quiz-start-btn')?.addEventListener('click', () => {
    const length = parseInt(document.getElementById('quiz-length')?.value, 10);
    quizState.questions = generateQuizQuestions(length || 20);
    quizState.current = 0;
    quizState.score = 0;
    quizState.total = 0;
    quizState.active = true;
    document.getElementById('quiz-area').classList.remove('hidden');
    showQuizQuestion();
  });

  document.getElementById('quiz-submit-btn')?.addEventListener('click', () => {
    if (!quizState.active) return;
    const answer = document.getElementById('quiz-answer')?.value.trim().toLowerCase();
    const feedback = document.getElementById('quiz-feedback');
    const q = quizState.questions[quizState.current];
    if (!answer) { feedback.textContent = 'Enter an answer.'; return; }
    quizState.total++;
    if (answer === q.a.toLowerCase()) { quizState.score++; feedback.innerHTML = '<span class="text-green-600 font-medium">Correct!</span>'; }
    else { feedback.innerHTML = `<span class="text-[var(--color-error)]">Incorrect. Answer: ${q.a}</span>`; }
    quizState.current++;
    setTimeout(showQuizQuestion, 1500);
  });

  document.getElementById('quiz-skip-btn')?.addEventListener('click', () => {
    if (!quizState.active) return;
    quizState.current++;
    showQuizQuestion();
  });
  document.getElementById('quiz-answer')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('quiz-submit-btn')?.click(); });

  // Interview Questions
  const interviewQuestions = [
    { q: 'What is CIDR?', a: 'Classless Inter-Domain Routing - a method for allocating IP addresses and routing that replaces classful addressing.' },
    { q: 'What is a subnet mask?', a: 'A 32-bit number that divides an IP address into network and host portions.' },
    { q: 'What is VLSM?', a: 'Variable Length Subnet Masking - using different subnet masks within the same network to optimize address usage.' },
    { q: 'What is a broadcast address?', a: 'The last address in a subnet where all host bits are 1, used to send packets to all devices on the network.' },
    { q: 'What is a network address?', a: 'The first address in a subnet where all host bits are 0, used to identify the network itself.' },
    { q: 'What is a default gateway?', a: 'The router IP that devices use to reach networks outside their local subnet.' },
    { q: 'What are private IP ranges?', a: '10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 - RFC 1918 addresses not routable on the internet.' },
    { q: 'What is NAT?', a: 'Network Address Translation - maps private IPs to public IPs for internet access.' },
    { q: 'What is the difference between IPv4 and IPv6?', a: 'IPv4 has 32-bit addresses (4.3B), IPv6 has 128-bit addresses (340 undecillion).' },
    { q: 'What is a /64 subnet in IPv6?', a: 'The standard subnet size in IPv6, containing 2^64 addresses.' },
  ];

  function renderInterviewQuestions(filter) {
    const container = document.getElementById('iq-list');
    if (!container) return;
    const term = (filter || '').toLowerCase();
    const filtered = interviewQuestions.filter((iq) => iq.q.toLowerCase().includes(term) || iq.a.toLowerCase().includes(term));
    container.innerHTML = filtered.map((iq) => `
      <details class="group">
        <summary class="flex items-center justify-between cursor-pointer text-xs font-medium text-[var(--color-ink)] dark:text-white py-1.5 px-1.5 rounded hover:bg-[var(--color-canvas-soft-2)] dark:hover:bg-[#1a1a1a] list-none transition-colors">
          <span>${iq.q}</span>
          <svg class="w-3 h-3 text-[var(--color-body)] transition-transform group-open:rotate-180 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
        </summary>
        <div class="px-1.5 pb-1.5 text-xs text-[var(--color-body)] dark:text-[#A1A1AA] leading-relaxed">${iq.a}</div>
      </details>
    `).join('');
  }

  document.getElementById('iq-search')?.addEventListener('input', (e) => renderInterviewQuestions(e.target.value));
  renderInterviewQuestions();
}

function updateThemeUI() {
  const theme = getTheme();
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.setAttribute('aria-label', `Current theme: ${theme}. Click to change.`);
  applyTheme(theme);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
