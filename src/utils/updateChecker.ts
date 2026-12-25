import {
  APP_VERSION,
  GITHUB_RELEASES_API_URL,
  GITHUB_RELEASES_PAGE_URL,
  isGitHubRepoConfigured,
} from '../config/release';

const DISMISSED_VERSION_KEY = 'rema_dismissed_update_version';
const REQUEST_TIMEOUT_MS = 6000;

interface GitHubAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubAsset[];
}

export type UpdateStatus =
  | 'update-available'
  | 'up-to-date'
  | 'unconfigured'
  | 'offline';

export interface UpdateCheckResult {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  releaseNotes?: string;
  downloadUrl?: string;
  releasePageUrl?: string;
}

/**
 * Strips leading `v`/`V` and pre-release/build metadata, returning numeric parts.
 */
function parseSemver(raw: string): number[] {
  const cleaned = raw.trim().replace(/^[vV]/, '').split(/[-+]/)[0];
  if (!cleaned) return [0, 0, 0];
  return cleaned.split('.').map((part) => {
    const n = parseInt(part, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
}

/**
 * Returns 1 if `a > b`, -1 if `a < b`, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  const maxLen = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < maxLen; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^[vV]/, '');
}

export function getDismissedUpdateVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function dismissUpdateVersion(version: string): void {
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, normalizeVersionTag(version));
  } catch {
    // Ignore storage errors
  }
}

function summarizeReleaseNotes(body?: string): string {
  if (!body) return '';
  const cleaned = body
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
  if (cleaned.length <= 420) return cleaned;
  return `${cleaned.slice(0, 417).trimEnd()}...`;
}

/**
 * Checks GitHub Releases for a newer version.
 * Never throws; returns `'unconfigured'` if placeholders are still unset
 * and `'offline'` on timeout, network, or API errors.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  if (!isGitHubRepoConfigured()) {
    return {
      status: 'unconfigured',
      currentVersion: APP_VERSION,
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(GITHUB_RELEASES_API_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: 'offline',
        currentVersion: APP_VERSION,
      };
    }

    const data = (await response.json()) as GitHubReleaseResponse;
    if (!data?.tag_name || data.draft) {
      return {
        status: 'up-to-date',
        currentVersion: APP_VERSION,
      };
    }

    const latestVersion = normalizeVersionTag(data.tag_name);
    if (compareVersions(latestVersion, APP_VERSION) > 0) {
      const apkAsset = Array.isArray(data.assets)
        ? data.assets.find(
            (asset) =>
              typeof asset?.name === 'string' &&
              asset.name.toLowerCase().endsWith('.apk') &&
              typeof asset.browser_download_url === 'string' &&
              asset.browser_download_url.length > 0
          )
        : undefined;

      const releasePageUrl = data.html_url || GITHUB_RELEASES_PAGE_URL;
      const downloadUrl = apkAsset?.browser_download_url || releasePageUrl;

      return {
        status: 'update-available',
        currentVersion: APP_VERSION,
        latestVersion,
        releaseNotes: summarizeReleaseNotes(data.body),
        downloadUrl,
        releasePageUrl,
      };
    }

    return {
      status: 'up-to-date',
      currentVersion: APP_VERSION,
      latestVersion,
    };
  } catch {
    return {
      status: 'offline',
      currentVersion: APP_VERSION,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Opens an external download/release URL in the system browser
 * so Android can download and install the APK directly over the existing app.
 */
export function openUpdateDownloadUrl(url: string): void {
  const safeUrl = url.trim();
  if (!safeUrl || (!safeUrl.startsWith('https://') && !safeUrl.startsWith('http://'))) {
    return;
  }
  const win = window.open(safeUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = safeUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
