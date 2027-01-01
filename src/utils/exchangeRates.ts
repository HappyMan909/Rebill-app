import { CURRENCIES } from '../data/currencies';

export interface LiveRatesResult {
  ok: boolean;
  rates?: Record<string, number>;
  updatedAt?: string;
  error?: 'offline' | 'invalid';
}

const SUPPORTED_CODES = new Set(CURRENCIES.map((c) => c.code));

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function extractValidRates(rawMap: Record<string, unknown>): Record<string, number> | null {
  const cleaned: Record<string, number> = {};
  let matched = 0;

  for (const [rawCode, rawVal] of Object.entries(rawMap)) {
    const code = rawCode.toUpperCase();
    if (code === 'USD' || !SUPPORTED_CODES.has(code)) continue;
    const num = typeof rawVal === 'number' ? rawVal : Number(rawVal);
    if (Number.isFinite(num) && num > 0) {
      cleaned[code] = Number(num.toFixed(6));
      matched += 1;
    }
  }

  return matched >= 10 ? cleaned : null;
}

/**
 * Fetches latest USD-based exchange rates from reliable, zero-API-key public endpoints.
 * Falls back gracefully when offline without throwing or overwriting bundled rates.
 */
export async function fetchLiveExchangeRates(): Promise<LiveRatesResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'offline' };
  }

  // Primary: Open ExchangeRate-API (no key required, generous caching, CORS-enabled)
  try {
    const data = (await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD')) as {
      result?: string;
      rates?: Record<string, unknown>;
    };
    if (data?.rates && typeof data.rates === 'object') {
      const parsed = extractValidRates(data.rates);
      if (parsed) {
        return {
          ok: true,
          rates: parsed,
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall through to secondary mirror
  }

  // Secondary mirror: jsDelivr daily ECB/currency feed
  try {
    const data = (await fetchJsonWithTimeout(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
    )) as {
      usd?: Record<string, unknown>;
    };
    if (data?.usd && typeof data.usd === 'object') {
      const parsed = extractValidRates(data.usd);
      if (parsed) {
        return {
          ok: true,
          rates: parsed,
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Both endpoints unreachable (offline or blocked)
  }

  return { ok: false, error: 'offline' };
}
