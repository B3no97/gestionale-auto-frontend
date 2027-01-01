export interface VectoRuntimeConfig {
  apiUrl?: string;
}

const PRODUCTION_API_HOSTS = new Set([
  'gestionale-auto-backend.onrender.com'
]);

export function resolveStagingApiUrl(config?: VectoRuntimeConfig): string {
  const value = config?.apiUrl?.trim() ?? '';
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (PRODUCTION_API_HOSTS.has(url.hostname.toLowerCase())) return '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return '';
  }
}
