# VECTO frontend staging

The `staging` branch is rebuilt directly on the current production `main` product tree. Its only source overlays are the Pages API runtime configuration, a staging-only environment descriptor, and the visible environment banner.

- Public URL: https://b3no97.github.io/gestionale-auto-frontend/
- API base URL: https://staging-api.mc-auto.it/api
- The public runtime file contains an API URL only. Never place tokens, credentials, database URLs, or private keys in it.
- The runtime resolver rejects HTTP URLs, embedded credentials, malformed URLs, and the known production Render API host.
- The banner is present only in this staging branch's `src/index.html`; production `main` remains unchanged.
- The Pages build uses the `pages` Angular configuration from `angular.json` on main, including the repository base href and runtime environment replacement.
- GitHub Actions runs the complete Angular test suite and a Pages build on every staging push; the separate Pages workflow publishes the artifact.
- The product routes, screens, Panoramica, fiscal/document flows, and application logic are inherited unchanged from main.
