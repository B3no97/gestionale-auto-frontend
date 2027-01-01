import { resolveStagingApiUrl } from './staging-runtime-config';

describe('resolveStagingApiUrl', () => {
  it('accepts a dedicated HTTPS staging API URL', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://staging-api.mc-auto.it/api/' }))
      .toBe('https://staging-api.mc-auto.it/api');
  });

  it('rejects empty, malformed and non-HTTPS URLs', () => {
    expect(resolveStagingApiUrl()).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'not a URL' })).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'http://staging-api.mc-auto.it/api' })).toBe('');
  });

  it('rejects URLs containing credentials', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://user:pass@staging-api.mc-auto.it/api' })).toBe('');
  });

  it('rejects the production API host even if configured by mistake', () => {
    expect(resolveStagingApiUrl({
      apiUrl: 'https://gestionale-auto-backend.onrender.com/api'
    })).toBe('');
  });
});
