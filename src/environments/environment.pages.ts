import { API_CONTRACT_VERSION } from './api-contract-version';

declare global {
  interface Window { __VECTO_RUNTIME_CONFIG__?: { apiUrl?: string }; }
}

export const environment = {
  production: false,
  deploymentEnvironment: 'STAGING',
  apiContractVersion: API_CONTRACT_VERSION,
  apiUrl: (typeof window !== 'undefined' ? window.__VECTO_RUNTIME_CONFIG__?.apiUrl : '') || ''
};
