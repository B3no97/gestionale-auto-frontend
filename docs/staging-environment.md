# VECTO frontend staging

The Pages build is intentionally configured with no API target until Muse creates the separate Render staging service. Set the public, non-secret API base URL in `public/vecto-runtime-config.js`:

```js
window.__VECTO_RUNTIME_CONFIG__ = { apiUrl: 'https://<new-render-staging-service>.onrender.com/api' };
```

Do not put credentials, JWT keys, database URLs, storage keys, or other secrets in this file. The file is public. The Pages origin for backend CORS is exactly `https://b3no97.github.io`.

The application banner shows STAGING, frontend contract version, backend version, and lightweight API health. With an empty URL it reports API NON CONFIGURATA and makes no request. Production builds continue to use `environment.prod.ts` and do not display the staging banner.

CI verification: the active frontend suite covers the staging banner environment gate and public API URL validation.

The staging banner also displays the backend environment returned by `/api/auth/version`.
