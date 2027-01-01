import { API_CONTRACT_VERSION } from './api-contract-version';
import { resolveStagingApiUrl } from './staging-runtime-config';

declare global {
  interface Window {
    __VECTO_RUNTIME_CONFIG__?: { apiUrl?: string };
  }
}

export const environment = {
  production: false,
  deploymentEnvironment: 'STAGING',
  apiContractVersion: API_CONTRACT_VERSION,
  apiUrl: resolveStagingApiUrl(
    typeof window !== 'undefined' ? window.__VECTO_RUNTIME_CONFIG__ : undefined
  ) || 'https://staging-api.mc-auto.it/api'
};
