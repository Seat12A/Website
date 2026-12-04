/* "Safari on macOS" from a user agent: enough to recognise one's own devices, nothing more. */
export interface Device { browser: string | null; os: string | null; mobile: boolean }

export function parseUserAgent(ua: string | null | undefined): Device {
  if (!ua) return { browser: null, os: null, mobile: false };
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS'
    : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : null;
  return { browser, os, mobile: os === 'iOS' || os === 'Android' };
}
