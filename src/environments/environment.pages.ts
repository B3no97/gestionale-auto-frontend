import { API_CONTRACT_VERSION } from './api-contract-version';

export const environment = {
  production: false,
  apiContractVersion: API_CONTRACT_VERSION,
  // Frontend staging collegato all'API di produzione.
  apiUrl: 'https://gestionale-auto-backend.onrender.com/api'
};
