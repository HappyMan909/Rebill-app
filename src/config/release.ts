/**
 * Single source of truth for app version and GitHub Releases update checking.
 *
 * IMPORTANT:
 * - Always keep `APP_VERSION` in sync with `versionName` in `android/app/build.gradle`.
 * - Update `GITHUB_OWNER` and `GITHUB_REPO` to your real public GitHub repository
 *   before publishing so the in-app update checker points to your releases.
 */
export const APP_VERSION = '1.0.0';
export const GITHUB_OWNER = 'HappyMan909';
export const GITHUB_REPO = 'Rebill-app';

export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

export function isGitHubRepoConfigured(): boolean {
  const owner = GITHUB_OWNER.trim();
  const repo = GITHUB_REPO.trim();
  return (
    Boolean(owner) &&
    Boolean(repo) &&
    owner !== 'YOUR_GITHUB_USERNAME' &&
    repo !== 'YOUR_REPO_NAME'
  );
}
