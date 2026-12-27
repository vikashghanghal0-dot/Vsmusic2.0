export const APP_VERSION = '2.5.0';
export const APP_BUILD_NUMBER = 250;

export const DEFAULT_APK_URL =
  'https://github.com/vikashghanghal0-dot/Vsmusic2.0/actions';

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
