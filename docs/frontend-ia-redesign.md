# Riprogettazione IA frontend VECTO

## Obiettivo e principi

- Un documento ha una sola scheda anagrafica amministrativa; IVA e contabilità sono viste di lavorazione collegate allo stesso documento, non copie.
- La sequenza utente è **Documento → Revisione IVA → Registri → Liquidazione/F24 → Prima nota**. Ogni passaggio deve rimandare alla scheda documento e mostrare lo stato del passaggio precedente.
- Le simulazioni sono anteprime non vincolanti integrate nel passo Liquidazione; non costituiscono una liquidazione ufficiale.
- Registro IVA ordinario e registro del margine globale sono due viste dello stesso passo Registri, non due moduli concorrenti.
- I codici API e gli enum restano invariati. Le etichette italiane sono una presentazione, non una riscrittura dello stato persistito.
- Nessun componente frontend deve aggirare quadrature, anomalie, idoneità N5, scelta manuale non-N5 o blocchi backend.
- Nessuna schermata di anteprima deve eseguire POST/PUT o trasformarsi implicitamente in conferma.

## Mappa vecchia → nuova

| Vecchia route / sezione | Nuova collocazione canonica | Stato migrazione |
|---|---|---|
| `/admin/amministrazione` · Documenti | `/admin/amministrazione/documenti` | Alias: redirect alla lista documenti |
| Amministrazione · Anagrafiche | `/admin/amministrazione/anagrafiche` | Route dedicata, componente/API esistenti |
| Importazione permanente in Amministrazione | Azione primaria nella lista Documenti; area importazione con anteprima e coda | Preservata; riordino incrementale in PR2 |
| `/admin/iva-revisione` | `/admin/fiscale/revisione-fatture` | Alias conservato |
| IVA · Configurazione | `/admin/fiscale/impostazioni` | Route canonica, configurazione secondaria |
| Workspace IVA · Periodo | `/admin/fiscale/periodo` | Step iniziale con trimestre condiviso e persistente |
| Glossario | `/admin/glossario` | Nuova pagina di riferimento per stati, regimi e passaggi operativi |
| IVA · Veicoli | `/admin/fiscale/veicoli` | Route canonica |
| IVA · Registrazioni IVA | `/admin/fiscale/registrazioni` | Route canonica; lavorazione collegata alla revisione |
| IVA · Registro IVA | `/admin/fiscale/registri` | Route canonica |
| IVA · Registro margine | `/admin/fiscale/registro-margine` | Sottovista del passo Registri; accessibile anche tramite alias storico |
| IVA · Simulazione trimestrale / Anteprima | `/admin/fiscale/liquidazione` | Integrata nella stessa pagina della liquidazione; `/admin/fiscale/anteprima` resta alias storico |
| IVA · Liquidazione IVA | `/admin/fiscale/liquidazione` | Route canonica |
| IVA · Registro F24 | `/admin/fiscale/f24` | Route canonica |
| `/admin/iva` | `/admin/fiscale/registri` | Alias conservato |
| Contabilità · Piano dei conti | `/admin/contabilita/impostazioni` | Route canonica, configurazione secondaria |
| Contabilità · Causali | `/admin/contabilita/causali` | Route canonica, configurazione secondaria |
| Contabilità · Prima nota | `/admin/contabilita/prima-nota` | Route canonica |
| Contabilità · Partitari | `/admin/contabilita/partitari` | Route canonica |
| Contabilità · Bilancio | `/admin/contabilita/bilancio` | Route canonica |
| Contabilità · Periodi | `/admin/contabilita/periodi` | Route canonica, configurazione secondaria |
| Dashboard | `/admin/dashboard` | Aggiunto percorso operativo con CTA dirette |

Le route canoniche selezionano le sezioni tramite `route.data.sezione`. Non sono state rimosse API, azioni, enum o componenti di business. Le vecchie route `/admin/iva`, `/admin/iva-revisione`, `/admin/amministrazione` e `/admin/contabilita` restano alias/redirect verso i workspace canonici.

## Avanzamento PR6 — Responsive, accessibilità e legacy

- Tabelle rese regioni scorrevoli da tastiera, con etichetta accessibile, overflow orizzontale controllato e larghezza minima su mobile.
- Drawer documento: focus iniziale, ciclo Tab/Shift+Tab contenuto, chiusura Escape e ripristino del focus al controllo che lo ha aperto.
- Stepper e link di navigazione mantengono semantica da navigazione; stati e trattamenti fiscali sono esposti con etichette italiane nelle liste.
- Aggiunto Glossario VECTO ricercabile per Documenti, IVA/regimi, Contabilità, F24/periodi, con route e voce sidebar.
- Dashboard: alert fiscali prioritizzati per quadrature, revisione, bozze liquidazione e F24, con CTA al passaggio esatto. Le fonti sono esclusivamente GET già esistenti; in caso di errore viene mostrato retry e non uno stato vuoto rassicurante.
- `prefers-reduced-motion`, focus-visible, label e regioni tabelle uniformati.
- Le route storiche `iva`, `iva-revisione`, `fiscale/anteprima`, `fiscale/registro-margine` e le sezioni amministrative/contabili sono mantenute o reindirizzate ai workspace canonici; nessuna API è stata rimossa.

## Avanzamento PR5 — Contabilità

- Stepper principale: Prima nota → Partitari → Bilancio → Scadenze; piano dei conti, causali e periodi sono impostazioni secondarie.
- Prima nota: ricerca, stato, intervallo date, paginazione e traduzione stati/origini; i dettagli si aprono automaticamente quando si arriva da un link alla scrittura.
- Partitario: ricerca per documento/conto/descrizione e paginazione; i riferimenti documento e scrittura sono collegati alle rispettive schede.
- Link bidirezionali documento ↔ scrittura generata tramite `documentoId`, `primaNotaId` e query param, senza nuovi endpoint.
- Scadenze: route e stato di blocco esplicito, senza dati simulati. Audit backend `ContabilitaController.java` su `main`: espone `/periodi`, `/bilancio-verifica`, `/bilancio-verifica/completo`, `/mastri/{contoId}`, `/partitari/{tipo}/{anagraficaId}`, `/conti`, `/prima-nota` e azioni prima nota; non esiste `GET /scadenze`, né DTO/modello/servizio scadenziario. Per completare la funzione servono API backend per partite aperte, scadenze, residui e incassi/pagamenti. Backend non modificato.

## Avanzamento PR4 — Registri, liquidazione, F24 e configurazione

- Rimossa la barra a 8 tab che mescolava configurazione, registri, simulazione e liquidazione. Lo stepper è la navigazione principale.
- Nel passo Registri le tre viste preesistenti (registro IVA ordinario, registrazioni IVA, movimenti del margine globale) sono raccolte in una sotto-navigazione accessibile; gli endpoint restano distinti e invariati.
- Simulazione aggregata e liquidazione periodica sono ora nello stesso workspace e usano il trimestre condiviso; non esiste più un passaggio separato di anteprima. La route legacy `anteprima` atterra nello stesso workspace.
- La liquidazione mostra esplicitamente le bozze come stime non ufficiali; il saldo ufficiale e il credito riportabile sono esposti soltanto per liquidazioni confermate.
- F24: filtro per trimestre collegato / non collegati / tutti, ricerca, stato italiano e paginazione. La registrazione resta manuale e la validazione resta distinta dalla verifica bancaria.
- Configurazione e classificazione veicoli sono raggiungibili come impostazioni secondarie dal passo Periodo.

## Avanzamento PR3 — Workspace Fiscale e revisione

- Stepper condiviso: Periodo → Revisione fatture → Registri → Liquidazione → F24.
- Il trimestre selezionato è persistito in `localStorage` e riutilizzato da IVA e revisione; cambio periodo ricarica la coda revisione.
- Route iniziale `/admin/fiscale` reindirizza a `/admin/fiscale/periodo`.
- Revisione: ricerca, direzione, stato, paginazione a 10 righe, percorso N5/non-N5 e indicatore quadratura; le etichette tecniche sono tradotte in italiano.
- La conferma revisione continua a salvare lo snapshot staging esistente: non viene presentata come contabilizzazione o liquidazione ufficiale. Le API e i blocchi di idoneità massiva N5 restano invariati.

## Avanzamento PR2 — Amministrazione

Implementati nel frontend: filtri e ordinamento della lista documenti, distinzione attivi/archiviati mantenuta, paginazione, etichette utente per gli stati documento, scheletro per i contatori durante il caricamento, stati vuoti filtrati, tabs con ruoli ARIA, drawer di dettaglio con allegati e link verso revisione IVA/prima nota. I form manuali sono richiudibili. Non sono state rimosse API o azioni preesistenti. Restano da verificare in CI la compilazione Angular e il comportamento live con dati reali in sola lettura.

## Decisioni di architettura informativa

### Amministrazione
- Un'unica lista documenti e una rubrica anagrafiche distinta.
- Il documento è il record primario; revisione IVA, registrazione e scrittura contabile sono lavorazioni collegate.
- Importazione e creazione manuale non devono occupare stabilmente la pagina elenco.
- Filtri, ricerca, ordinamento e paginazione agiscono sulla lista corrente; archiviati separati dagli attivi. PR2 aggiunge filtri per tipo, direzione, mese e stato, ordinamento per data/importo e drawer di dettaglio con allegati e link al passo successivo.
- Creazione manuale documento e anagrafica sono richiudibili, così non occupano stabilmente la pagina. La scheda documento mostra stati in italiano e mantiene i codici API invariati.
- Il dettaglio documento deve raccogliere file originale, XML, riepiloghi, righe, pagamenti, audit, automazione e collegamenti contabili.

### Fiscale / IVA
- Un workspace con periodo trimestrale persistente e step: Periodo → Revisione fatture → Registri → Liquidazione → F24.
- N5 resta nel percorso margine. Ogni riga non-N5 richiede una classificazione esplicita; N1/N4 non vengono auto-riclassificate.
- La quadratura XML e i blocchi server sono sempre visibili vicino all'azione che impediscono.
- La simulazione è incorporata nell'anteprima della Liquidazione; margine e ordinario restano scenari alternativi separati.
- Saldo ufficiale distinto da stime; la UI non può rendere disponibile un saldo che il backend non dichiara valido.
- Registro ordinario e margine globale diventano viste affiancate dello stesso passo Registri.

### Contabilità
- Prima nota, Partitari, Bilancio e Scadenze sono funzioni operative.
- Piano dei conti, causali e periodi sono configurazione secondaria.
- Ogni scrittura deve mostrare il documento di origine; ogni documento deve mostrare le scritture collegate.
- I dati del quaderno gestionale interno non alimentano IVA o contabilità ufficiale.

### Dashboard
- La dashboard deve dare priorità agli alert reali: anomalie di quadratura, documenti da revisionare, liquidazioni incomplete/in scadenza, scritture non contabilizzate e configurazione mancante.
- Un contatore viene mostrato solo dopo risposta API valida. Durante il caricamento si usa skeleton; errore e lista vuota sono stati distinti.
- La PR1 aggiunge il percorso operativo con CTA dirette; i contatori fiscali dinamici richiedono un aggregato API affidabile e saranno implementati separatamente, senza inventare numeri client-side.

## Glossario utente (etichette, non enum persistiti)

| Codice / condizione tecnica | Etichetta utente |
|---|---|
| `BOZZA` | Bozza |
| Documento importato non ancora classificato | Acquisito · da revisionare |
| `DA_VERIFICARE` | Da revisionare IVA |
| `VALIDATA` / conferma IVA completata | IVA confermata |
| `REGISTRATO` | Registrato |
| `CONTABILIZZATA` | Contabilizzato |
| `ARCHIVIATO` | Archiviato |
| Quadratura XML incoerente | Anomalia di quadratura |
| Natura non-N5 senza scelta | Trattamento fiscale da scegliere |
| `N5` | Natura N5 · percorso margine |
| `N1` / `N4` non scelti | Natura da classificare |
| `STORNATA` | Stornata |
| `ANNULLATA` | Annullata |

**Precedenza visuale da applicare nel dettaglio unificato:** archiviato → anomalia bloccante → contabilizzato → IVA confermata → da revisionare IVA → acquisito/bozza. L'etichetta aggregata è calcolata dalla presenza delle lavorazioni collegate; non sostituisce né modifica gli stati originali.

## Sicurezza staging / GitHub Pages

La configurazione `environment.pages.ts` mantiene intenzionalmente `https://gestionale-auto-backend.onrender.com/api`, come richiesto per la verifica live autorizzata dello staging GitHub Pages. Il workflow `staging-pages.yml` conserva il trigger su push del branch `staging`, la build Angular, il fallback SPA e il deploy Pages. Non introdurre `STAGING_API_URL` né sostituire l'endpoint con URL fittizi: la pubblicazione Pages è parte della verifica staging autorizzata. Questa autorizzazione riguarda la pubblicazione del frontend e non autorizza conferme IVA, liquidazioni, contabilizzazioni o altre operazioni mutative sui dati reali.

## Stato consolidato — 27 dicembre 2026

Le PR frontend #53, #54, #55, #56, #57 e #58 risultano tutte merged su `staging`. Head attuale dopo PR6: `e92c978d6399f0d1fc3f55890cbe5cea13545ea7`.

| PR | Area | CI post-merge | GitHub Pages |
|---|---|---:|---:|
| #53 | Shell, navigazione, dashboard base | #156 success | #27 success |
| #54 | Amministrazione | #159 success | #28 success |
| #55 | Stepper fiscale e revisione | #163 success | #29 success |
| #56 | Registri, liquidazione e F24 | #165 success | #30 success |
| #57 | Contabilità | #168 success | #31 success |
| #58 | Responsive, accessibilità, alert e glossario | #172 success | #32 success |

URL pubblicato: https://b3no97.github.io/gestionale-auto-frontend/

La run Pages #32 ha creato il deployment per il commit `e92c978d6399f0d1fc3f55890cbe5cea13545ea7` e ha riportato `Reported success!`. La configurazione su `staging` è verificata e mantiene `https://gestionale-auto-backend.onrender.com/api`. La build e il deploy sono verificati da Actions; la lettura interattiva diretta della pagina pubblicata non è stata completata con il browser disponibile.

### Correzione incrementale successiva — drawer documento

- Corretto il link verso la revisione IVA usando Angular Router, così GitHub Pages applica il base-href del progetto e non naviga alla root del dominio.
- Il drawer carica e mostra gli eventi disponibili dall'endpoint storico della registrazione IVA (tipo, data, utente e motivo). La UI specifica che questo non è ancora l'audit completo dell'intero ciclo documento.
- Test unitario aggiunto per verificare il caricamento dello storico IVA dal drawer.

### Scadenziario documentale — fase 1

- La route Contabilità → Scadenze usa il read model `GET /api/contabilita/scadenziario-documentale`.
- Visualizza soltanto data scadenza e totale persistiti nel documento, più Dare/Avere della prima nota direttamente collegata.
- Non presenta il totale documento come residuo; residuo certo resta falso, residuo incerto esplicito, pagamenti non verificabili e possibili pagamenti fuori sistema dichiarati.
- Ricerca, paginazione, skeleton, empty state e retry API.
- La gestione delle partite aperte resta subordinata a un modello persistente e ad autorizzazione schema.

### Timeline documento aggregata — fonti disponibili

- Drawer Amministrazione aggrega timestamp creazione/ultima modifica documento, coda importazioni, allegati, eventi IVA e dettagli della prima nota collegata.
- Gli eventi sono ordinati cronologicamente e mostrano fonte e utente quando disponibili.
- L'interfaccia dichiara che non è audit completo: le fonti correnti non storicizzano tutte le transizioni documento né il dettaglio delle modifiche amministrative.

### Correzione stati di caricamento timeline

- L'empty state del drawer viene mostrato solo dopo il completamento delle fonti disponibili (allegati, eventi IVA e dettaglio prima nota).
- Un errore nel recupero dello storico IVA viene considerato fonte caricata con errore, evitando skeleton infinito e senza trasformare il risultato in un falso elenco vuoto.

### Residui e blocchi reali

1. **Scadenziario — bloccato dal backend.** Non esiste endpoint/modello/DTO per partite aperte, scadenze, residui e incassi/pagamenti. La route è presente ma mostra il blocco esplicito, senza dati simulati.
2. **Audit end-to-end documento — parziale.** Il drawer mostra allegati, stato IVA e automazione contabile, ma non aggrega ancora in una timeline completa tutti gli eventi di acquisizione, revisione, registrazione, contabilizzazione, archiviazione e anomalie.
3. **Verifica live interattiva — parziale.** Il deploy Pages è riuscito, ma non è stata eseguita una sessione browser completa con refresh/deep-link e controllo visuale di ogni workspace.
4. **Regressioni fiscali su dati reali — non eseguite.** Le PR non hanno modificato il backend o gli algoritmi fiscali e la CI copre test frontend/route; non sono state eseguite conferme, liquidazioni o contabilizzazioni reali per verificare i saldi di produzione.

### Checklist finale

- [x] PR1 shell, sidebar, dashboard base e route canoniche.
- [x] PR2 documenti/anagrafiche, filtri, ordinamento, paginazione e drawer.
- [x] PR3 periodo trimestrale persistente, stepper e coda revisione filtrabile/paginata.
- [x] PR4 viste registri unificate, anteprima e liquidazione integrate, F24 per periodo, saldo ufficiale solo confermato.
- [x] PR5 prima nota, partitari, bilancio, impostazioni separate e collegamenti documento↔scrittura.
- [ ] Scadenziario operativo: bloccato dall'assenza del contratto API backend.
- [x] PR6 tabelle responsive con scroll accessibile, focus drawer, stati italiani, dashboard alert e glossario.
- [x] CI PR e post-merge su staging per PR #53–#58.
- [x] GitHub Pages deploy #27–#32; endpoint API Render preservato.
- [ ] Audit timeline completa nel drawer.
- [ ] Verifica browser interattiva completa di tutti i deep-link/refresh.
- [ ] Regressione fiscale end-to-end su ambiente dati sintetico isolato.

**Il redesign non è dichiarato concluso:** le aree frontend disponibili sono state migrate, ma lo scadenziario resta bloccato da API mancanti e permangono i residui sopra elencati. Nessuna modifica backend, nessuna operazione fiscale reale, nessun accesso a TiDB e nessun merge frontend `main`.


## Checklist collaudo visuale GitHub Pages staging

URL base: `https://b3no97.github.io/gestionale-auto-frontend/`. Il build Pages usa il base-href del progetto e `environment.pages.ts` deve continuare a puntare a `https://gestionale-auto-backend.onrender.com/api`.

### Deep link e refresh

Eseguire da browser autenticato, aprendo direttamente ogni URL e poi aggiornando la pagina (F5):

- `/admin/dashboard`
- `/admin/amministrazione/documenti`
- `/admin/amministrazione/documenti?documentoId=<id-sintetico>`
- `/admin/amministrazione/anagrafiche`
- `/admin/fiscale/revisione-fatture`
- `/admin/fiscale/periodo`
- `/admin/fiscale/registri`
- `/admin/fiscale/registro-margine`
- `/admin/fiscale/liquidazione`
- `/admin/fiscale/f24`
- `/admin/contabilita/prima-nota`
- `/admin/contabilita/partitari`
- `/admin/contabilita/bilancio`
- `/admin/contabilita/scadenze`
- `/admin/glossario`

Atteso: nessun 404 del dominio GitHub Pages, nessuna perdita del prefisso `/gestionale-auto-frontend/`, guard autenticazione coerente e query-param documento/scrittura conservati.

### API e read model

- Verificare nel bundle Pages che la base API sia esattamente quella Render indicata sopra.
- Da sessione autenticata verificare richieste GET documenti, registrazioni IVA, eventi IVA, prima nota e `GET /api/contabilita/scadenziario-documentale`.
- Per lo scadenziario verificare che totale documento non sia etichettato residuo; residuo resti non determinabile e pagamenti non verificabili.
- Distinguere 401/403 (sessione/autorizzazione), 404 (deploy endpoint non ancora disponibile) e 5xx (backend); non sostituire i dati mancanti con zero.

### Interazione e accessibilità

- Drawer documento: apertura, focus iniziale, tab/shift-tab intrappolati, Escape, ripristino focus.
- Timeline: fonti documento, importazione persistente, allegati, eventi IVA e prima nota; verificare ordinamento e messaggio esplicito di audit parziale.
- Filtri e paginazione: ricerca, stato, archivio, periodo, cambio pagina e azzeramento filtri.
- Stati: skeleton durante caricamento, empty state dopo risposta vuota, errore con retry; nessun contatore zero prima del completamento.
- Tastiera: sidebar, tab, stepper, dialoghi, tabelle scrollabili e link di passo successivo.
- Responsive: viewport 360×800, 768×1024 e desktop 1440×900; nessuna sovrapposizione sidebar/drawer e nessun overflow orizzontale globale.
- Contrasto, label, focus visibile, nomi accessibili e annunci `aria-live`.

### Protezioni per il collaudo

Usare esclusivamente documenti sintetici o sola lettura. Non premere conferma IVA, conferma massiva, liquidazione, contabilizzazione, storno o azioni che persistono dati reali. Il collaudo visuale non autorizza migrazioni DB o accesso TiDB.

### Evidenze da registrare

Per ogni route: URL aperto, esito refresh, screenshot desktop/mobile, esito console/network, risposta API e account/fixture sintetica usata. Segnare esplicitamente le prove non eseguite; un deployment Actions verde non equivale a un collaudo visuale.


## Archiviazione logica batch e reimport controllato (PR #65)

- Amministrazione → Documenti: filtri per origine ZIP tracciata/importazione storica/manuale, stato coda, tipo/direzione, periodo documento, data acquisizione, controparte, batch ID e SHA-256.
- Selezione singola, pagina corrente e tutti i risultati filtrati; gli ID selezionati sono mostrati in preview e non vengono espansi lato server.
- Preview API con token/versione; blocchi per documenti TEST, provenienza non verificabile senza coda, snapshot IVA confermato, registrazioni IVA/margine non stornate, prima nota BOZZA/CONTABILIZZATA e automazione attiva.
- Motivo obbligatorio e conferma rafforzata batch; risultati per documento e transazioni indipendenti; retry idempotente per operazione.
- Archiviazione logica di documento e righe coda collegate; nessuna cancellazione fisica di XML/PDF/allegati/storage o scritture fiscali/contabili.
- Ripristino controllato con guard anti-duplicato SHA e audit.
- Pulizia separata di elementi coda ERRORE/IGNORATA non collegati a documenti.
- ZIP: anteprima non persistente di XML, metadati AdE ignorati, errori e hash batch prima dell'acquisizione.
- Le vecchie righe coda non hanno batch ID: sono etichettate come importazione storica non classificata. Nessuna deduzione dal nome file o dalla data.

## Periodo fiscale e freschezza snapshot

- `PeriodoFiscaleService` è la fonte unica trimestre/anno per dashboard, workspace fiscale, revisione IVA e liquidazione.
- Periodo persistito in localStorage e sincronizzato nel query param `periodo`; le date solari iniziale/finale sono calcolate in un unico punto.
- Il segnale `versioneDati` invalida i dati derivati nelle viste fiscali dopo archiviazione, ripristino, acquisizione e registrazione.
- Revisione IVA mostra versione parser, versione snapshot, stale flag, numero documenti distinti, DettaglioLinee e DatiRiepilogo.
- Rianalisi aggiorna gli snapshot esistenti senza creare nuovi documenti o righe; il messaggio usa i contatori API effettivi.

## Checklist specifica batch ZIP

- [ ] Filtrare `IMPORTAZIONE_STORICA_NON_CLASSIFICATA` per il batch storico; verificare manualmente i 50 ID e gli hash.
- [ ] Anteprima server: 50 selezionati, 50 archiviabili, 0 bloccati.
- [ ] Verificare che i 3 documenti manuali non siano selezionati e che il TEST archiviato resti fuori.
- [ ] Confermare con motivo e frase `ARCHIVIA 50 DOCUMENTI`; conservare esiti parziali.
- [ ] Verificare 50 documenti e 50 queue rows ARCHIVIATA; nessun file fisico eliminato.
- [ ] Archiviare separatamente errori coda, solo se non collegati a documenti.
- [ ] Anteprima ZIP: 50 XML, 50 metadati ignorati, 0 errori; poi acquisire.
- [ ] Verificare 50 nuovi documenti e quadratura parser aggiornata, senza duplicare documenti attivi.
- [ ] Verificare dashboard, revisione IVA, registri e scadenziario dopo invalidazione cache.


### Baseline e reimport live: conteggi da non confondere

- Snapshot operativo dichiarato: 54 documenti (53 attivi: 3 preesistenti + 50 ZIP; 1 TEST archiviato), 100 righe coda (50 registrate + 50 errori/metadati o residui).
- Le 50 vecchie righe coda collegate ai documenti vengono archiviate con i documenti; le 50 righe errore non collegate hanno una preview/archiviazione separata. Non assumere che gli errori siano metadati: leggere nomi, hash e motivi.
- La preview ZIP del pacchetto atteso mostra 50 XML, 50 metadati ignorati, 0 errori. I metadati ignorati non diventano documenti né righe coda.
- L'acquisizione ZIP crea 50 nuove righe `DA_REVISIONARE`, non 50 documenti registrati. Muse verifica gli XML e usa il normale flusso di conferma solo dopo il controllo. ChatGPT non esegue tale conferma.
- Dopo la conferma manuale attesa: 3 documenti preesistenti invariati + 50 nuovi attivi; 50 vecchi ZIP archiviati + 1 TEST archiviato. Conteggio complessivo atteso: 104 documenti, 53 attivi e 51 archiviati.


### Limite di provenienza per le 50 fatture storiche

Le righe coda precedenti al batch metadata possono avere `IMPORTAZIONE_STORICA_NON_CLASSIFICATA`, senza batch ID e senza percorso ZIP. La preview mostra hash, queue ID e avviso esplicito; quando disponibile mostra anche il percorso entry. Se il batch ID manca, la UI non certifica che i 50 selezionati appartengano al vecchio ZIP: Muse deve confrontare ogni SHA-256 e nome/percorso entry con il manifest originale e verificare che i 3 documenti preesistenti siano nell'elenco esclusi. Non usare "Seleziona tutti i filtrati" come prova di appartenenza al batch.
