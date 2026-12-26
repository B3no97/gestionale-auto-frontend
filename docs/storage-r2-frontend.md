# Storage immagini nel gestionale

Il gestionale non carica immagini direttamente su Supabase o R2 dal browser. Il flusso effettivo è:

1. Angular comprime l'immagine.
2. Angular invia il file all'endpoint autenticato del backend POST /api/vetrina/{autoId}/upload.
3. Il backend valida il file, genera la object key e restituisce l'URL pubblico da salvare nella galleria.
4. Le cancellazioni passano dal backend DELETE /api/vetrina/{autoId}/upload.

Le credenziali S3/R2 devono rimanere esclusivamente nel runtime backend. Il vecchio CloudflareService era scollegato dal flusso applicativo e puntava a endpoint /api/r2 non implementati; è stato rimosso per evitare una seconda implementazione non usata e configurazioni segnaposto nel frontend.
