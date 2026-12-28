export interface VectoRuntimeConfig { apiUrl?: string; }

export function resolveStagingApiUrl(config?: VectoRuntimeConfig): string {
  const value = config?.apiUrl?.trim() ?? '';
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return '';
  }
}

export function isStagingEnvironment(name: string): boolean {
  return name === 'STAGING';
}
