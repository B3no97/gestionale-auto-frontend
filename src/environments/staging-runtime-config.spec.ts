import { resolveStagingApiUrl } from './staging-runtime-config';

describe('resolveStagingApiUrl', () => {
  it('accepts a configured HTTPS staging API base', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://vecto-stage.onrender.com/api/' }))
      .toBe('https://vecto-stage.onrender.com/api');
  });
  it('fails closed when the runtime URL is absent or invalid', () => {
    expect(resolveStagingApiUrl()).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'http://localhost:8080/api' })).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'not-a-url' })).toBe('');
  });
  it('rejects URLs embedding credentials', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://user:pass@stage.example/api' })).toBe('');
  });
});
