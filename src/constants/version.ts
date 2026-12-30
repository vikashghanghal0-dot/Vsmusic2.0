export const APP_VERSION = '2.5.0';
export const APP_BUILD_NUMBER = 250;

export const GITHUB_REPO = 'vikashghanghal0-dot/Vsmusic2.0';
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const DEFAULT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/Vs-Music.apk`;
export const LIVE_WEB_APP_URL = 'https://ais-pre-mugxednh3caq3zw3vtxcxf-67200991224.asia-southeast1.run.app';

export interface AppReleaseDoc {
  version: string;
  buildNumber: number;
  title: string;
  notes: string[];
  apkUrl?: string;
  webReload?: boolean;
  forceUpdate?: boolean;
  publishedBy?: string;
}
