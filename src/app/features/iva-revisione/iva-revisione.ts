import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { IvaAvanzataService } from '../iva/iva-avanzata.service';
import { FiscaleWorkspaceNavComponent } from '../fiscale/fiscale-workspace-nav';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';
import { DecisioneIvaCondivisaComponent, validaDecisioneIvaCondivisa } from '../../shared/decisione-iva-condivisa/decisione-iva-condivisa';
import { DecisioneIvaBozzaService } from '../../shared/decisione-iva-condivisa/decisione-iva-bozza.service';

export type Treatment = 'DA_VERIFICARE' | 'ORDINARIO' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO' | 'REGIME_MARGINE' | 'REVERSE_CHARGE' | 'ALTRO';

export function periodoTrimestraleCompleto(dal: string, al: string): boolean {
  if (!dal || !al) return false;
  const start = new Date(dal + 'T12:00:00');
  const end = new Date(al + 'T12:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
  const quarterMonth = Math.floor(start.getMonth() / 3) * 3;
  const expectedStart = new Date(start.getFullYear(), quarterMonth, 1, 12);
  const expectedEnd = new Date(start.getFullYear(), quarterMonth + 3, 0, 12);
  return start.getTime() === expectedStart.getTime() && end.getTime() === expectedEnd.getTime();
}

export function periodoAnnualeCompleto(dal: string, al: string): boolean {
  if (!dal || !al) return false;
  const start = new Date(dal + 'T12:00:00');
  const end = new Date(al + 'T12:00:00');
  return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) &&
    start.getMonth() === 0 && start.getDate() === 1 && end.getFullYear() === start.getFullYear() &&
    end.getMonth() === 11 && end.getDate() === 31;
}

export function trattamentoDaNaturaXml(natura: string | null): Treatment {
  return (natura || '').trim().toUpperCase() === 'N5' ? 'REGIME_MARGINE' : 'DA_VERIFICARE';
}
export interface ReviewRow {
  numeroRiga: number;
  aliquotaIvaXml: number | null;
  naturaXml: string | null;
  esigibilitaIvaXml: string | null;
  imponibileXml: number | null;
  impostaXml: number | null;
  impostaAttesa: number | null;
  differenzaImposta: number | null;
  speseAccessorieXml: number | null;
  arrotondamentoXml: number | null;
  riferimentoNormativo: string | null;
  classificazioneSuggerita: string;
  calcoloCoerente: boolean;
  trattamentoConfermato?: Treatment | null;
  classificazioneConfermata?: string | null;
  percentualeDetraibilitaConfermata?: number | null;
  imponibileConfermato?: number | null;
  impostaConfermata?: number | null;
  categoriaEconomicaSuggerita?: string;
  certezzaCategoriaEconomica?: string;
  tipologiaSpecialeDocumento?: string;
  ammessaAlMargine?: boolean;
  apprendimento?: any;
}
export interface ReviewDocument {
  documentoId: number;
  tipo: string;
  tipoDocumentoXml?: string | null;
  numeroDocumento: string | null;
  controparte?: string | null;
  dataDocumento: string;
  direzioneSuggerita: string | null;
  statoRevisione: string;
  ammessaAlMargineDocumentata: boolean;
  veicoloMarginePrevalidatoId?: string | null;
  aliquotaMarginePrevalidata?: number | null;
  motivoPrevalidazioneMargine?: string | null;
  totaleDocumento: number | null;
  totaleImpostaXml: number;
  totaleImpostaAttesa: number;
  righe: ReviewRow[];
  audit?: any[];
  versioneParserSnapshot?: number;
  versioneParserCorrente?: number;
  versioneRianalisiSnapshot?: number;
  snapshotStale?: boolean;
  statoQuadratura?: 'COERENTE' | 'NON_COHERENTE' | 'STALE' | 'NON_RIANALIZZABILE';
  differenzaConteggioDettaglioRiepilogo?: number;
  differenzeAnalitiche?: any[];
  differenzaTotale?: any;
  totaleCalcolato?: any;
  totaleDichiarato?: any;
  tolleranzaQuadratura?: string;
  anomalieQuadratura?: string[];
  rianalizzatoIl?: string | null;
  conteggioRigheDettaglio?: number;
  conteggioRiepiloghiIva?: number;
  eleggibileMassiva?: boolean;
  statoEleggibilita?: string;
  eccezioniEleggibilita?: string[];
  proposteClassificazione?: { numeroRiga: number; trattamentoProposto: string; certezza: string; motivazione: string; eccezioni: string[] }[];
  propostaVeicoloN5?: { stato: string; veicoloId?: number; targa?: string; numeroTelaio?: string; marca?: string; modello?: string; motivo: string; candidati?: number };
}
interface EditableRow extends ReviewRow {
  trattamento: Treatment;
  classificazione: string;
  imponibileConfermato: number | null;
  impostaConfermata: number | null;
  percentualeDetraibilita: number | null;
  aliquotaConfermata: number | null;
  ammessaAlMargine: boolean;
  tipoSpesa: string;
  veicoloId: string;
  aliquotaMargine: number | null;
  documentoOrigineId: string;
}
export function valutaCompatibilitaAudit(payload: any): {
  completato: boolean;
  compatibilita: string;
  versione: string;
  anomalie: any[];
  conteggi: any;
  build: any;
} {
  const compatibile = Array.isArray(payload?.anomalie)
    && payload?.conteggi !== null && typeof payload?.conteggi === 'object';
  const statoCompatibile = payload?.statoAudit == null || payload.statoAudit === 'COMPLETATO';
  const versione = payload?.versioneEndpoint || 'non esposta (backend legacy)';
  return {
    completato: compatibile && statoCompatibile,
    compatibilita: !compatibile || !statoCompatibile ? 'PAYLOAD_NON_COMPATIBILE'
      : !payload?.versioneEndpoint ? 'PAYLOAD_LEGACY_COMPATIBILE'
      : payload.versioneEndpoint === environment.apiContractVersion ? 'VERSIONE_ATTESA'
      : 'VERSIONE_NON_ALLINEATA',
    versione,
    anomalie: compatibile ? payload.anomalie : [],
    conteggi: compatibile ? payload.conteggi : null,
    build: payload?.build || {
      commit: payload?.backendCommit || 'non esposto',
      versione: payload?.backendBuildVersion || 'non esposta',
      fonteCommit: 'CONTRATTO_LEGACY'
    }
  };
}


const CODICI_FUORI_AMBITO_IVA = new Set([
  'DOCUMENTI_SENZA_PRIMA_NOTA',
  'DOCUMENTI_SENZA_PARTITARIO_CONTROPARTE',
  'CONTABILITA_SENZA_SCRITTURE_CONTABILIZZATE'
]);

export interface GruppoAnteprimaEconomica {
  chiave: string;
  categoria: string;
  tipologiaSpeciale: string;
  trattamento: string;
  detraibilita: string;
  documenti: number;
  righe: number;
  righeConfermate: number;
  imponibileXml: number;
  imponibileConfermato: number | null;
  impostaXml: number;
  impostaConfermata: number | null;
  impostaDetraibileConfermata: number | null;
  righeDetraibilitaDaDecidere: number;
  decisioniSimone: number;
  incertezze: number;
  effettoLiquidazione: string;
  direzioni: string[];
}

export function raggruppaAnteprimaEconomica(documenti: ReviewDocument[]): GruppoAnteprimaEconomica[] {
  const groups = new Map<string, any>();
  for (const doc of documenti || []) {
    const sign = doc.tipo === 'NOTA_CREDITO' || doc.tipoDocumentoXml === 'TD04' ? -1 : 1;
    for (const row of doc.righe || []) {
      const categoria = row.categoriaEconomicaSuggerita
        || (row.naturaXml?.toUpperCase() === 'N5' ? 'VEICOLO_N5' : 'SERVIZI_GENERALI_DA_VERIFICARE');
      const proposta = (doc.proposteClassificazione || []).find(item => item.numeroRiga === row.numeroRiga);
      const confermata = ['CONFERMATA', 'CONFERMATA_STAGING'].includes(doc.statoRevisione)
        && !!row.trattamentoConfermato && row.trattamentoConfermato !== 'DA_VERIFICARE';
      const trattamento = confermata ? row.trattamentoConfermato! : proposta?.trattamentoProposto || 'DA_VERIFICARE';
      const pct = confermata && typeof row.percentualeDetraibilitaConfermata === 'number'
        ? row.percentualeDetraibilitaConfermata : null;
      const detraibilita = pct === null ? 'DA_DECIDERE' : String(pct) + '%';
      const speciale = row.tipologiaSpecialeDocumento || 'ORDINARIO_O_DA_VERIFICARE';
      const direzione = doc.direzioneSuggerita || 'DA_VERIFICARE';
      const chiave = [categoria, speciale, trattamento, detraibilita, direzione].join('|');
      if (!groups.has(chiave)) groups.set(chiave, {
        chiave, categoria, tipologiaSpeciale: speciale, trattamento, detraibilita,
        documentiIds: new Set<number>(), direzioni: new Set<string>(), righe: 0, righeConfermate: 0,
        imponibileXml: 0, impostaXml: 0, imponibileConfermato: 0, impostaConfermata: 0, imponibileConfermatoConosciuto: false,
        detraibile: 0, confermati: 0, detraibileConosciuta: false, impostaConfermataConosciuta: false,
        righeDetraibilitaDaDecidere: 0, decisioniSimone: 0, incertezze: 0
      });
      const group = groups.get(chiave);
      group.documentiIds.add(doc.documentoId);
      group.direzioni.add(direzione);
      group.righe++;
      group.imponibileXml += Number(row.imponibileXml ?? 0) * sign;
      group.impostaXml += Number(row.impostaXml ?? 0) * sign;
      if (confermata) {
        group.righeConfermate++;
        if (typeof row.imponibileConfermato === 'number') { group.imponibileConfermatoConosciuto = true; group.imponibileConfermato += row.imponibileConfermato * sign; }
        if (typeof row.impostaConfermata === 'number') {
          group.impostaConfermataConosciuta = true;
          group.impostaConfermata += row.impostaConfermata * sign;
        }
      }
      const isPurchase = direzione === 'ACQUISTO';
      if (isPurchase && ['ORDINARIO', 'REVERSE_CHARGE'].includes(trattamento)) {
        if (pct === null) group.righeDetraibilitaDaDecidere++;
        else if (typeof row.impostaConfermata === 'number') {
          group.detraibileConosciuta = true;
          group.detraibile += row.impostaConfermata * pct / 100 * sign;
        }
      }
      if (!confermata) group.decisioniSimone++;
      if (isPurchase && ['ORDINARIO', 'REVERSE_CHARGE'].includes(trattamento) && pct === null) group.decisioniSimone++;
      if (['BASSA', 'PROPOSTA_N5_DA_PROVARE'].includes(row.certezzaCategoriaEconomica || '')) group.incertezze++;
      if (['MISTO_DA_VERIFICARE', 'SERVIZI_GENERALI_DA_VERIFICARE'].includes(categoria)) group.incertezze++;
    }
  }
  return [...groups.values()].map(group => {
    const directions = [...group.direzioni];
    let effettoLiquidazione = 'Solo proposta: non alimenta la liquidazione';
    if (group.righeConfermate > 0 && group.trattamento === 'REGIME_MARGINE')
      effettoLiquidazione = 'Trattamento confermato: concorre al prospetto del margine, non equivale a liquidazione';
    else if (group.righeConfermate > 0 && group.trattamento === 'ORDINARIO' && directions.includes('VENDITA'))
      effettoLiquidazione = 'Base confermata: IVA a debito ordinaria in anteprima';
    else if (group.righeConfermate > 0 && group.trattamento === 'ORDINARIO' && directions.includes('ACQUISTO'))
      effettoLiquidazione = group.detraibilita === 'DA_DECIDERE'
        ? 'Credito sospeso: detraibilità non confermata'
        : 'Credito limitato alla percentuale esplicitamente confermata';
    else if (group.righeConfermate > 0 && group.trattamento === 'REVERSE_CHARGE')
      effettoLiquidazione = 'Reverse charge: richiede aliquota e detrazione verificate separatamente';
    return {
      chiave: group.chiave, categoria: group.categoria, tipologiaSpeciale: group.tipologiaSpeciale,
      trattamento: group.trattamento, detraibilita: group.detraibilita,
      documenti: group.documentiIds.size, righe: group.righe, righeConfermate: group.righeConfermate,
      imponibileXml: Number(group.imponibileXml.toFixed(2)),
      imponibileConfermato: group.imponibileConfermatoConosciuto ? Number(group.imponibileConfermato.toFixed(2)) : null,
      impostaXml: Number(group.impostaXml.toFixed(2)),
      impostaConfermata: group.impostaConfermataConosciuta ? Number(group.impostaConfermata.toFixed(2)) : null,
      impostaDetraibileConfermata: group.detraibileConosciuta ? Number(group.detraibile.toFixed(2)) : null,
      righeDetraibilitaDaDecidere: group.righeDetraibilitaDaDecidere,
      decisioniSimone: group.decisioniSimone, incertezze: group.incertezze, effettoLiquidazione, direzioni: directions
    } as GruppoAnteprimaEconomica;
  }).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.tipologiaSpeciale.localeCompare(b.tipologiaSpeciale));
}

export function diagnosiErroreHttp(error: any): string {
  if (error?.name === 'TimeoutError') return 'Timeout GET dopo 70 secondi senza risposta: possibile cold start lento o endpoint/query pesante. Non dimostra un OOM; verificare Render Logs/Metrics.';
  const backendDetail = [
    error?.error?.message, error?.error?.detail, error?.error?.title,
    error?.error?.reason, error?.error?.error
  ].find(value => typeof value === 'string' && value.trim().length > 0);
  if (backendDetail) return String(backendDetail).trim();
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  if (status === 0) return 'HTTP 0: il browser non ha ricevuto una risposta HTTP. Possibili cause: CORS/preflight, timeout o rete, richiesta interrotta dal browser, cold start o riavvio Render. HTTP 0 da solo non identifica la causa.';
  if ([502, 503, 504].includes(status)) return 'Gateway/servizio temporaneamente indisponibile (HTTP ' + status + '): verificare cold start, deploy/riavvio, saturazione o OOM nei log Render.';
  if (status === 401) return 'Sessione non autenticata o token scaduto (HTTP 401).';
  if (status === 403) return 'Richiesta raggiunta ma non autorizzata (HTTP 403).';
  if (status >= 500) return 'Errore applicativo/backend HTTP ' + status + ': verificare log e durata della richiesta.';
  return status ? 'Richiesta non completata: HTTP ' + status + '.' : 'Richiesta non completata: errore non classificato.';
}

export function anomaliePercorsoIva(anomalie: any[] = []): any[] {
  return anomalie.filter(item => item?.ambito !== 'CONTABILITA'
    && !CODICI_FUORI_AMBITO_IVA.has(String(item?.codice || '').toUpperCase()));
}

@Component({
  selector: 'app-iva-revisione',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, FiscaleWorkspaceNavComponent, DecisioneIvaCondivisaComponent],
  templateUrl: './iva-revisione.html',
  styleUrl: './iva-revisione.scss'
})
export class IvaRevisioneComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly ivaAvanzata = inject(IvaAvanzataService);
  private readonly decisioneIvaBozza = inject(DecisioneIvaBozzaService);
  private readonly apiUrl = environment.apiUrl;
  readonly periodoFiscale = inject(PeriodoFiscaleService);
  private inizializzato = false;
  private richiestaCaricamento = 0;
  statoCaricamento: 'IN_CARICAMENTO' | 'COMPLETATA' | 'COMPLETATA_CON_ANOMALIE' | 'ERRORE' = 'IN_CARICAMENTO';
  avvisiCaricamento: string[] = [];
  auditAnomalie: any[] = [];
  auditConteggi: any = null;
  auditCompletato = false;
  auditVersioneEndpoint: string | null = null;
  auditHttpStatus: number | null = null;
  auditCompatibilita = 'NON_VERIFICATO';
  auditBuildInfo: any = null;
  backendHealthInfo: any = null;
  backendVersionInfo: any = null;
  backendProbeDiagnostic = 'NON_VERIFICATO';
  frontendBuildInfo: any = { commit: 'non esposto', runNumber: 'non disponibile', builtAt: 'non disponibile' };
  cacheDiagnostics: any = {
    serviceWorkerRegistrations: null, cacheStorageEntries: null,
    assetHashing: 'outputHashing=all', htmlShell: 'meta no-cache'
  };
  previewRianalisi: any = null;
  previewRianalisiErrore: string | null = null;
  anteprimaDelegata: any = null;
  apprendimentoMetriche: any = null;
  candidatiApprendimento: any[] = [];
  candidatoDaPromuovere: any = null;
  confermaPromozione = '';
  bozzaCandidata: any = null;
  conteggiRevisione: any = null;
  dal = '';
  al = '';
  ricerca = '';
  filtroDirezione: 'TUTTE' | 'ACQUISTO' | 'VENDITA' = 'TUTTE';
  filtroStato: 'TUTTI' | 'DA_CONFERMARE' | 'CONFERMATA' | 'STORNATA' = 'TUTTI';
  filtroEccezione = 'TUTTE';
  pagina = 0;
  readonly dimensionePagina = 10;

  constructor() {
    effect(() => {
      const intervallo = this.periodoFiscale.intervallo();
      this.periodoFiscale.versioneDati();
      this.dal = intervallo.dal;
      this.al = intervallo.al;
      if (this.inizializzato) {
        this.pagina = 0;
        void this.carica();
      }
    });
  }
  documenti: ReviewDocument[] = [];
  regoleIva: any[] = [];
  regolaDraft: any = { nome: '', pivaFornitore: '', direzione: '', tipoDocumento: '', natura: '', aliquota: null,
    descrizioneContiene: '', veicoloId: null, trattamento: 'ORDINARIO', classificazione: 'SPESA_DETRAIBILE',
    percentualeDetraibilita: null, priorita: 100, validaDal: this.dal, validaAl: this.al };
  regolaImpatto: any = null;
  approvazioneRegola = '';
  modificaRegolaId: number | null = null;
  veicoli: any[] = [];
  veicoloIdN5 = '';
  aliquotaMargineN5: number | null = 22;
  motivoN5 = '';
  tipologiaCedenteN5 = 'PRIVATO';
  provenienzaVerificataN5 = false;
  mancataDetrazioneDocumentataN5 = false;
  riferimentoProvaN5 = '';
  selezionati = new Set<number>();
  attivo: ReviewDocument | null = null;
  righe: EditableRow[] = [];
  direzione = 'ACQUISTO';
  motivo = '';
  dataRicezione = '';
  dataCompetenzaDetrazione = '';
  aggregata: any = null;
  riportoNegativoIniziale: number | null = null;
  creditoIvaPrecedente: number | null = null;
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';
  progresso = '';
  modaleAperta = false;
  correggiImporti = false;
  mostraSoloDocumento = false;
  azioneDoc: ReviewDocument | null = null;
  azioneTipo: 'RIAPRI' | 'STORNA' | null = null;
  motivoAzione = '';

  get anteprimaEconomicaAbilitata(): boolean {
    return environment.apiContractVersion === environment.apiContractVersion
      && this.backendVersionInfo?.apiVersion === environment.apiContractVersion
      && this.anteprimaDelegata?.versioneContratto === environment.apiContractVersion
      && this.anteprimaDelegata?.versioneMotore === 'Q3-DELEGATO-8'
      && this.anteprimaDelegata?.soloAnteprima === true
      && this.anteprimaDelegata?.applicato === false;
  }

  get anteprimaGruppiEconomici(): GruppoAnteprimaEconomica[] {
    return raggruppaAnteprimaEconomica(this.documenti);
  }
  get anteprimaEconomicaTotali(): any {
    const groups = this.anteprimaGruppiEconomici;
    const sum = (field: 'imponibileXml' | 'impostaXml' | 'imponibileConfermato' | 'impostaConfermata') =>
      Number(groups.reduce((total, group) => total + (group[field] ?? 0), 0).toFixed(2));
    return {
      documenti: new Set(this.documenti.map(doc => doc.documentoId)).size,
      righe: groups.reduce((total, group) => total + group.righe, 0),
      imponibileXml: sum('imponibileXml'),
      impostaXml: sum('impostaXml'),
      imponibileConfermato: groups.some(group => group.imponibileConfermato !== null) ? sum('imponibileConfermato') : null,
      impostaConfermata: groups.some(group => group.impostaConfermata !== null) ? sum('impostaConfermata') : null,
      decisioni: groups.reduce((total, group) => total + group.decisioniSimone, 0),
      incertezze: groups.reduce((total, group) => total + group.incertezze, 0)
    };
  }

  get anteprimaScenarioEffetti(): any {
    const groups = this.anteprimaGruppiEconomici;
    const venditeOrdinarie = groups.filter(group => group.trattamento === 'ORDINARIO'
      && group.direzioni.includes('VENDITA') && group.righeConfermate > 0);
    const creditoKnown = groups.some(group => group.impostaDetraibileConfermata !== null);
    return {
      documentiMargineCandidati: groups.filter(group => group.trattamento === 'REGIME_MARGINE')
        .reduce((total, group) => total + group.documenti, 0),
      documentiMargineConfermati: groups.filter(group => group.trattamento === 'REGIME_MARGINE' && group.righeConfermate > 0)
        .reduce((total, group) => total + group.documenti, 0),
      imponibileVenditeOrdinarieConfermato: Number(venditeOrdinarie.reduce((total, group) => total + (group.imponibileConfermato ?? 0), 0).toFixed(2)),
      ivaDebitoOrdinariaConfermata: Number(venditeOrdinarie.reduce((total, group) => total + (group.impostaConfermata ?? 0), 0).toFixed(2)),
      creditoDetraibileConfermato: creditoKnown
        ? Number(groups.reduce((total, group) => total + (group.impostaDetraibileConfermata ?? 0), 0).toFixed(2)) : null,
      reverseChargeDocumenti: groups.filter(group => group.trattamento === 'REVERSE_CHARGE')
        .reduce((total, group) => total + group.documenti, 0),
      noteEAcconti: groups.filter(group => ['NOTE_CREDITO_DEBITO', 'ACCONTI'].includes(group.tipologiaSpeciale))
        .reduce((total, group) => total + group.documenti, 0),
      decisioni: groups.reduce((total, group) => total + group.decisioniSimone, 0)
    };
  }

  get documentiFiltrati(): ReviewDocument[] {
    const query = this.ricerca.trim().toLocaleLowerCase('it-IT');
    return this.documenti.filter(d =>
      (!query || [d.tipo, d.numeroDocumento || '', d.dataDocumento, String(d.documentoId)].some(v => v.toLocaleLowerCase('it-IT').includes(query))) &&
      (this.filtroDirezione === 'TUTTE' || d.direzioneSuggerita === this.filtroDirezione) &&
      (this.filtroStato === 'TUTTI' ||
        (this.filtroStato === 'CONFERMATA' && ['CONFERMATA', 'CONFERMATA_STAGING'].includes(d.statoRevisione)) ||
        (this.filtroStato === 'STORNATA' && ['STORNATA', 'STORNATA_STAGING'].includes(d.statoRevisione)) ||
        (this.filtroStato === 'DA_CONFERMARE' && d.statoRevisione === 'DA_CONFERMARE')) &&
      (this.filtroEccezione === 'TUTTE' || (d.eccezioniEleggibilita || []).includes(this.filtroEccezione))
    ).sort((a, b) => b.dataDocumento.localeCompare(a.dataDocumento));
  }
  get documentiPaginati(): ReviewDocument[] {
    const inizio = this.pagina * this.dimensionePagina;
    return this.documentiFiltrati.slice(inizio, inizio + this.dimensionePagina);
  }
  get numeroPagine(): number { return Math.max(1, Math.ceil(this.documentiFiltrati.length / this.dimensionePagina)); }
  get confermate(): number { return this.documenti.filter(d => ['CONFERMATA', 'CONFERMATA_STAGING'].includes(d.statoRevisione)).length; }
  get documentiConEccezioni(): number { return this.documenti.filter(d => (d.eccezioniEleggibilita || []).length > 0).length; }
  get quadratureCoerenti(): number { return this.documenti.filter(d => d.statoQuadratura === 'COERENTE').length; }
  get quadratureNonCoerenti(): number { return this.documenti.filter(d => d.statoQuadratura === 'NON_COHERENTE').length; }
  get quadratureStale(): number { return this.documenti.filter(d => d.statoQuadratura === 'STALE' || d.snapshotStale).length; }
  get quadratureNonRianalizzabili(): number { return this.documenti.filter(d => d.statoQuadratura === 'NON_RIANALIZZABILE').length; }
  get documentiConDifferenzeQuadratura(): number {
    return this.documenti.filter(d => d.statoQuadratura === 'NON_COHERENTE').length;
  }
  get documentiConAvvisiAnalitici(): number {
    return this.documenti.filter(d => (d.anomalieQuadratura || []).length > 0).length;
  }
  get documentiDaRianalizzare(): number {
    return this.documenti.filter(d => d.statoQuadratura === "STALE" || d.snapshotStale === true || d.statoQuadratura === "NON_RIANALIZZABILE").length;
  }
  get haBozzeRegole(): boolean { return this.regoleIva.some(r => r.stato === 'BOZZA'); }
  get regoleAttiveCount(): number { return this.regoleIva.filter(r => r.stato === 'ATTIVA').length; }
  get prossimaAzione(): string {
    if (this.caricamento || this.salvataggio) return 'Elaborazione in corso';
    if (this.documentiSnapshotObsoleti > 0) return 'Rianalizzare gli snapshot e verificare la quadratura';
    if (this.documentiConEccezioni > 0) return 'Aprire le eccezioni e risolvere i blocchi documentali';
    if (this.daConfermare > 0) return 'Completare la revisione manuale e le decisioni fiscali';
    return 'Revisione completata: passare ai registri con controlli separati';
  }
  get documentiSnapshotObsoleti(): number { return this.documenti.filter(d => d.snapshotStale === true).length; }
  get totaleRiepiloghiIva(): number { return this.documenti.reduce((n, d) => n + (d.conteggioRiepiloghiIva ?? d.righe.length), 0); }
  get totaleRigheDettaglio(): number { return this.documenti.reduce((n, d) => n + (d.conteggioRigheDettaglio ?? 0), 0); }
  get daConfermare(): number { return this.documenti.length - this.confermate; }
  get annualeInformativa(): boolean { return periodoAnnualeCompleto(this.dal, this.al); }
  get trimestreCompleto(): boolean { return periodoTrimestraleCompleto(this.dal, this.al); }
  campioneT3Documenti: any[] = [];
  campioneT3Selezionati = new Set<number>();
  campioneT3Ricerca = '';
  campioneT3SoloRappresentativi = false;
  campioneT3DocumentoIdManuale: number | null = null;
  campioneT3Dettaglio: any = null;
  campioneT3Anteprima: any = null;
  campioneT3Errore = '';
  campioneT3Caricamento = false;
  campioneT3VeicoloId: number | null = null;
  campioneT3ConfermaVeicoloManuale = false;
  campioneT3Ruolo = 'ACQUISTO';
  campioneT3Provenienza = false;
  campioneT3NonDetrazione = false;
  campioneT3Classificazione = 'CAMPIONE_T3_DA_VALUTARE';
  campioneT3Trattamento = 'NON_APPLICATO';
  campioneT3Motivazione = '';
  campioneT3Aggregata: any = null;
  campioneT3Conferma: any = null;
  /** Nessuna scrittura di esempi da documenti live finché non autorizzata esplicitamente. */
  readonly campioneT3ConfermaAbilitata = false;

  get campioneT3SelezioneValida(): boolean {
    const ids=Array.from(this.campioneT3Selezionati);
    const candidati=new Set((this.campioneT3Documenti||[]).map(doc=>Number(doc.documentoId)));
    return ids.length===8 && new Set(ids).size===8 && ids.every(id=>Number.isInteger(id)&&candidati.has(id));
  }

  get campioneT3DocumentiFiltrati(): any[] {
    const query=this.campioneT3Ricerca.trim().toLocaleLowerCase('it-IT');
    return this.campioneT3Documenti.filter(doc=>{
      if(this.campioneT3SoloRappresentativi&&!doc.rappresentativo)return false;
      if(!query)return true;
      const text=[doc.documentoId,doc.numeroDocumento,doc.descrizione,doc.tipo,
        ...(doc.motiviRappresentativita||[])].join(' ').toLocaleLowerCase('it-IT');
      return text.includes(query);
    });
  }

  async caricaCampioneT3(): Promise<void> {
    this.campioneT3Caricamento = true; this.campioneT3Errore = '';
    try {
      const intervallo = this.periodoFiscale.intervallo();
      this.dal = intervallo.dal; this.al = intervallo.al;
      const contratto = await firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/campione-t3/contratto'));
      if (contratto?.versioneEndpoint !== environment.apiContractVersion
          || contratto?.versioneContratto !== environment.apiContractVersion
          || contratto?.versioneGate !== environment.apiContractVersion
          || contratto?.solaLettura !== true) {
        this.campioneT3Documenti = [];
        this.campioneT3Selezionati.clear();
        this.campioneT3Errore = 'Contratto Campione T3 non compatibile: richiesta API .28. Ricaricare dopo il deploy backend .28.';
        return;
      }
      const result = await firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/campione-t3/documenti', {
        params: { dal: intervallo.dal, al: intervallo.al }
      }));
      if (result?.versioneEndpoint !== environment.apiContractVersion
          || result?.versioneContratto !== environment.apiContractVersion
          || result?.versioneGate !== environment.apiContractVersion
          || result?.dal !== intervallo.dal || result?.al !== intervallo.al) {
        this.campioneT3Documenti = [];
        this.campioneT3Selezionati.clear();
        this.campioneT3Errore = 'Route candidati Campione T3 non compatibile: attesa API .28 sul periodo condiviso.';
        return;
      }
      this.campioneT3Documenti = result.documenti || [];
      this.campioneT3Selezionati.clear(); this.campioneT3Dettaglio = null; this.campioneT3Anteprima = null;
    } catch (error: any) { this.campioneT3Errore = diagnosiErroreHttp(error); }
    finally { this.campioneT3Caricamento = false; }
  }
  async dettaglioCampioneT3(id: number): Promise<void> {
    this.campioneT3Errore = ''; this.campioneT3Anteprima = null;
    try {
      this.campioneT3Dettaglio = await firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/campione-t3/documenti/' + id));
      const candidati=this.campioneT3Dettaglio?.suggerimentoVeicolo?.candidati || [];
      // Una proposta univoca precompila solo il contesto dell'anteprima; non collega
      // il veicolo né conferma il campione. Con più candidati la scelta resta manuale.
      this.campioneT3VeicoloId=candidati.length===1?Number(candidati[0].id):null;
      this.campioneT3ConfermaVeicoloManuale=false;
    }
    catch (error: any) { this.campioneT3Errore = diagnosiErroreHttp(error); }
  }
  async anteprimaCampioneT3(): Promise<void> {
    if (!this.campioneT3Dettaglio?.documentoId) return;
    this.campioneT3Errore = '';
    try {
      const params: Record<string,string> = { ruoloPratica: this.campioneT3Ruolo };
      if(this.campioneT3VeicoloId!=null) params['veicoloId']=String(this.campioneT3VeicoloId);
      this.campioneT3Anteprima = await firstValueFrom(this.http.get<any>(
        this.apiUrl + '/iva/campione-t3/documenti/' + this.campioneT3Dettaglio.documentoId + '/anteprima',
        { params }));
    } catch (error: any) { this.campioneT3Errore = diagnosiErroreHttp(error); }
  }

  async anteprimaAggregataCampioneT3(): Promise<void> {
    this.campioneT3Errore = '';
    try {
      if (!this.campioneT3SelezioneValida) {
        this.campioneT3Aggregata = null;
        this.campioneT3Errore = 'Selezionare esattamente 8 documenti candidati distinti.';
        return;
      }
      const intervallo = this.periodoFiscale.intervallo();
      this.dal = intervallo.dal; this.al = intervallo.al;
      const risultato = await firstValueFrom(this.http.post<any>(
        this.apiUrl + '/iva/campione-t3/anteprima-aggregata',
        { dal: intervallo.dal, al: intervallo.al, documentoIds: Array.from(this.campioneT3Selezionati) }));
      if (risultato?.versioneEndpoint !== environment.apiContractVersion
          || risultato?.versioneContratto !== environment.apiContractVersion
          || risultato?.versioneGate !== environment.apiContractVersion
          || risultato?.conteggiDettaglioCoerenti !== true
          || risultato?.classificazioneDisgiunta !== true
          || risultato?.statoStima !== 'STIMA_PROPOSTA_NON_CONFERMATA'
          || risultato?.dal !== intervallo.dal || risultato?.al !== intervallo.al) {
        this.campioneT3Aggregata = null;
        this.campioneT3Errore = 'Contratto Campione T3 non compatibile o periodo non atomico: attesa API .28 e intervallo condiviso. Anteprima non mostrata.';
        return;
      }
      this.campioneT3Aggregata = risultato;
    } catch (error: any) { this.campioneT3Errore = diagnosiErroreHttp(error); }
  }
  async confermaCampioneT3(): Promise<void> {
    if (!this.campioneT3ConfermaAbilitata) {
      this.campioneT3Errore = 'Conferma campione disabilitata: .28 è solo anteprima read-only finché Muse/Simone non autorizzano separatamente la scrittura di esempi.';
      return;
    }
    if (!this.campioneT3Dettaglio?.documentoId) return;
    this.campioneT3Errore = '';
    try {
      this.campioneT3Conferma = await firstValueFrom(this.http.post<any>(
        this.apiUrl + '/iva/campione-t3/documenti/' + this.campioneT3Dettaglio.documentoId + '/conferma-campione', {
          veicoloId: this.campioneT3VeicoloId, confermaVeicoloManuale: this.campioneT3ConfermaVeicoloManuale, ruoloPratica: this.campioneT3Ruolo,
          provenienzaVerificata: this.campioneT3Provenienza, mancataDetrazioneDocumentata: this.campioneT3NonDetrazione,
          classificazione: this.campioneT3Classificazione, trattamento: this.campioneT3Trattamento,
          motivazione: this.campioneT3Motivazione
        }));
    } catch (error: any) { this.campioneT3Errore = diagnosiErroreHttp(error); }
  }
  toggleCampioneT3(id: number, checked: boolean): void {
    if (checked && !this.campioneT3Selezionati.has(id) && this.campioneT3Selezionati.size>=8) {
      this.campioneT3Errore='Il campione è limitato a 8 documenti: rimuoverne uno prima di aggiungerne un altro.';
      return;
    }
    if (checked) this.campioneT3Selezionati.add(id); else this.campioneT3Selezionati.delete(id);
    this.campioneT3Aggregata=null;
    this.campioneT3Errore='';
  }

  aggiungiDocumentoCampioneT3(): void {
    const id=this.campioneT3DocumentoIdManuale;
    if(id==null||!this.campioneT3Documenti.some(doc=>Number(doc.documentoId)===Number(id))) {
      this.campioneT3Errore='Selezionare un ID presente nell’elenco del periodo caricato.';
      return;
    }
    if(!this.campioneT3Selezionati.has(Number(id))&&this.campioneT3Selezionati.size>=8) {
      this.campioneT3Errore='Il campione è limitato a 8 documenti.';
      return;
    }
    this.campioneT3Selezionati.add(Number(id));
    this.campioneT3Aggregata=null;
    this.campioneT3Errore='';
  }

  ngOnInit(): void {
    void this.caricaBuildInfo();
    void this.caricaCacheDiagnostics();
    const intervallo = this.periodoFiscale.intervallo();
    this.dal = intervallo.dal;
    this.al = intervallo.al;
    const statoQuery = this.route?.snapshot.queryParamMap.get('stato');
    if (statoQuery && ['DA_CONFERMARE', 'CONFERMATA', 'STORNATA'].includes(statoQuery)) {
      this.filtroStato = statoQuery as typeof this.filtroStato;
    }
    this.inizializzato = true;
    void this.carica();
  }

  cambiaFiltri(): void {
    this.pagina = 0;
    this.selezionati.clear();
  }

  azzeraFiltri(): void {
    this.ricerca = '';
    this.filtroDirezione = 'TUTTE';
    this.filtroStato = 'TUTTI';
    this.filtroEccezione = 'TUTTE';
    this.pagina = 0;
  }
  paginaPrecedente(): void { this.pagina = Math.max(0, this.pagina - 1); }
  paginaSuccessiva(): void { this.pagina = Math.min(this.numeroPagine - 1, this.pagina + 1); }

  percorsoDocumento(doc: ReviewDocument): string {
    return doc.righe.length > 0 && doc.righe.every(r => r.naturaXml?.toUpperCase() === 'N5')
      ? 'N5 · Percorso margine'
      : 'Classificazione manuale richiesta';
  }

  quadraturaDocumento(doc: ReviewDocument): string {
    if (doc.statoQuadratura === 'STALE' || doc.snapshotStale) return 'Snapshot parser obsoleto';
    if (doc.statoQuadratura === 'NON_RIANALIZZABILE') return 'Non rianalizzabile';
    if (doc.statoQuadratura === 'NON_COHERENTE') return 'Quadratura non coerente';
    if (doc.righe.some(r => r.calcoloCoerente === false)) return 'Quadratura da verificare';
    if (doc.righe.length > 0 && doc.righe.every(r => r.calcoloCoerente === true)) return 'Quadratura coerente';
    return 'Quadratura non disponibile';
  }

  etichettaStato(doc: ReviewDocument): string {
    if (doc.statoRevisione === 'DA_CONFERMARE') return 'Da controllare';
    if (['CONFERMATA', 'CONFERMATA_STAGING'].includes(doc.statoRevisione)) return 'Confermata';
    if (['STORNATA', 'STORNATA_STAGING'].includes(doc.statoRevisione)) return 'Stornata';
    if (['ANNULLATA', 'ANNULLATA_STAGING'].includes(doc.statoRevisione)) return 'Annullata';
    return 'Problema';
  }

  async carica(): Promise<void> {
    const richiesta = ++this.richiestaCaricamento;
    const periodoRichiesto = { dal: this.dal, al: this.al };
    this.caricamento = true; this.statoCaricamento = 'IN_CARICAMENTO';
    this.errore = ''; this.avvisiCaricamento = []; this.aggregata = null;
    try {
      const [documentiResult, veicoliResult, regoleResult, auditResult, previewResult, healthResult, versionResult, learningMetricsResult, learningCandidatesResult] = await Promise.allSettled([
        firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/revisione/documenti', {
          params: periodoRichiesto
        })),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/auto')),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/iva/regole-classificazione')),
        firstValueFrom(this.http.get<any>(this.apiUrl + '/audit/anomalie', { params: periodoRichiesto })),
        firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/revisione/rianalizza-snapshot/anteprima', {
          params: periodoRichiesto
        })),
        firstValueFrom(this.http.get<any>(this.apiUrl + '/auth/health')),
        firstValueFrom(this.http.get<any>(this.apiUrl + '/auth/version')),
        firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/apprendimento/metriche')),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/iva/apprendimento/candidati'))
      ]);
      if (richiesta !== this.richiestaCaricamento) return;
      if (documentiResult.status === 'rejected') throw documentiResult.reason;
      const result = documentiResult.value;
      if (!result || !Array.isArray(result.documenti)) {
        throw new Error('Risposta revisione IVA incompleta: il backend non ha restituito l’elenco documenti.');
      }
      this.documenti = result.documenti;
      this.anteprimaDelegata = result.anteprimaEconomicaDelegata || null;
      this.conteggiRevisione = {
        elaborati: result.documentiElaborati ?? result.documentiAnalizzati ?? result.documenti?.length ?? 0,
        coerenti: result.documentiCoerenti ?? null,
        anomalie: result.documentiConAnomalie ?? null,
        quadraturaConteggiCoerenti: result.conteggiQuadraturaCoerenti ?? null
      };
      if (!this.anteprimaDelegata) this.avvisiCaricamento.push('Il backend non ha esposto il motore economico delegato: nessuna classificazione fiscale viene simulata dal frontend legacy.');
      this.statoCaricamento = result.erroreTecnico === true ? 'ERRORE'
        : (result.statoElaborazione === 'INCOMPLETA' || result.conteggiQuadraturaCoerenti === false || (result.documentiConAnomalie ?? 0) > 0
          ? 'COMPLETATA_CON_ANOMALIE' : 'COMPLETATA');
      if (this.statoCaricamento === 'COMPLETATA_CON_ANOMALIE')
        this.errore = 'Caricamento completato, ma i conteggi di quadratura richiedono verifica: il completamento tecnico non equivale a validazione fiscale.';
      if (veicoliResult.status === 'fulfilled') this.veicoli = veicoliResult.value || [];
      else this.avvisiCaricamento.push('Elenco veicoli non disponibile: la revisione documentale è stata caricata, ma le proposte N5 non sono aggiornate.');
      if (regoleResult.status === 'fulfilled') this.regoleIva = regoleResult.value || [];
      else this.avvisiCaricamento.push('Regole IVA non disponibili: le classificazioni automatiche non sono aggiornate.');
      this.backendHealthInfo = healthResult.status === 'fulfilled' ? healthResult.value : null;
      this.backendVersionInfo = versionResult.status === 'fulfilled' ? versionResult.value : null;
      this.apprendimentoMetriche = learningMetricsResult.status === 'fulfilled' ? learningMetricsResult.value : null;
      this.candidatiApprendimento = learningCandidatesResult.status === 'fulfilled' ? learningCandidatesResult.value || [] : [];
      if (learningMetricsResult.status === 'rejected' || learningCandidatesResult.status === 'rejected')
        this.avvisiCaricamento.push('Apprendimento supervisionato non disponibile sul backend raggiunto: nessuna proposta viene considerata confermata.');
      this.backendProbeDiagnostic = healthResult.status === 'fulfilled'
        ? 'HEALTH_OK' : diagnosiErroreHttp(healthResult.reason);
      if (healthResult.status === 'rejected') this.avvisiCaricamento.push('Health probe: ' + this.backendProbeDiagnostic);
      if (versionResult.status === 'rejected') this.avvisiCaricamento.push('Version probe: ' + diagnosiErroreHttp(versionResult.reason));
      if (auditResult.status === 'fulfilled') {
        const audit = valutaCompatibilitaAudit(auditResult.value || {});
        this.auditAnomalie = anomaliePercorsoIva(audit.anomalie);
        this.auditConteggi = audit.conteggi;
        this.auditCompletato = audit.completato;
        this.auditVersioneEndpoint = audit.versione;
        this.auditBuildInfo = this.backendVersionInfo ? {
          commit: this.backendVersionInfo.commit || audit.build?.commit || 'unknown',
          versione: this.backendVersionInfo.apiVersion || audit.build?.versione || 'unknown',
          serviceId: this.backendVersionInfo.serviceId || 'unknown',
          deployId: this.backendVersionInfo.deployId || 'unknown'
        } : audit.build;
        this.auditHttpStatus = 200;
        this.auditCompatibilita = audit.compatibilita;
        if (this.backendVersionInfo?.apiVersion && this.backendVersionInfo.apiVersion !== audit.versione) {
          this.auditCompatibilita = 'VERSIONE_RUNTIME_DISALLINEATA';
          this.avvisiCaricamento.push('Versione endpoint audit e versione runtime non coincidono: non usare l’audit come prova della build corrente.');
        }
        if (!audit.completato) {
          this.avvisiCaricamento.push('Audit HTTP 200 ma payload non compatibile: anomalie e conteggi non vengono considerati verificati.');
        } else if (this.auditCompatibilita !== 'VERSIONE_ATTESA') {
          this.avvisiCaricamento.push('Audit HTTP 200 con contratto compatibile, ma versione/build backend non pienamente verificata: ' + this.auditCompatibilita + '.');
        }
      } else {
        this.auditCompletato = false;
        this.auditVersioneEndpoint = null;
        this.auditBuildInfo = null;
        this.auditHttpStatus = auditResult.reason?.status ?? null;
        this.auditCompatibilita = 'NON_DISPONIBILE';
        const dettaglioHttp = diagnosiErroreHttp(auditResult.reason);
        this.avvisiCaricamento.push('Audit anomalie non disponibile: ' + dettaglioHttp + ' La revisione IVA è caricata, ma i raccordi tra moduli non sono stati verificati.');
      }
      if (previewResult.status === 'fulfilled') {
        this.previewRianalisi = this.normalizzaPreviewRianalisi(previewResult.value || {});
        this.previewRianalisiErrore = null;
      } else {
        this.previewRianalisi = this.previewRianalisiFallback('Endpoint preview non disponibile' +
          (previewResult.reason?.status ? ' · HTTP ' + previewResult.reason.status : ' · rete/CORS o endpoint non esposto'));
        this.previewRianalisiErrore = this.previewRianalisi.motivoFallback;
      }
      this.selezionati.clear();
    } catch (e: any) {
      if (richiesta !== this.richiestaCaricamento) return;
      this.statoCaricamento = 'ERRORE';
      this.errore = e?.error?.message || e?.message || 'Impossibile caricare la revisione IVA del periodo.';
    } finally {
      if (richiesta === this.richiestaCaricamento) this.caricamento = false;
    }
  }

  private async caricaBuildInfo(): Promise<void> {
    try {
      const url = new URL('build-info.json', document.baseURI);
      url.searchParams.set('_', String(Date.now()));
      this.frontendBuildInfo = await firstValueFrom(this.http.get<any>(url.toString()));
    } catch {
      this.frontendBuildInfo = {
        commit: 'non esposto nell’artefatto',
        runNumber: 'non disponibile',
        builtAt: 'non disponibile'
      };
    }
  }

  private async caricaCacheDiagnostics(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        this.cacheDiagnostics.serviceWorkerRegistrations = registrations.length;
      } else {
        this.cacheDiagnostics.serviceWorkerRegistrations = 0;
      }
    } catch {
      this.cacheDiagnostics.serviceWorkerRegistrations = 'non leggibile';
    }
    try {
      if (typeof globalThis.caches !== 'undefined') {
        const entries = await globalThis.caches.keys();
        this.cacheDiagnostics.cacheStorageEntries = entries.length;
      } else {
        this.cacheDiagnostics.cacheStorageEntries = 0;
      }
    } catch {
      this.cacheDiagnostics.cacheStorageEntries = 'non leggibile';
    }
  }

  async aggiornaPreviewRianalisi(): Promise<void> {
    try {
      const payload = await firstValueFrom(this.http.get<any>(
        this.apiUrl + '/iva/revisione/rianalizza-snapshot/anteprima',
        { params: { dal: this.dal, al: this.al } }
      ));
      this.previewRianalisi = this.normalizzaPreviewRianalisi(payload || {});
      this.previewRianalisiErrore = null;
    } catch (e: any) {
      this.previewRianalisi = this.previewRianalisiFallback(
        'Endpoint preview non disponibile' + (e?.status ? ' · HTTP ' + e.status : ' · rete/CORS o endpoint non esposto')
      );
      this.previewRianalisiErrore = this.previewRianalisi.motivoFallback;
    }
  }

  private normalizzaPreviewRianalisi(payload: any): any {
    const numero = (value: any): number | null =>
      typeof value === 'number' && Number.isFinite(value) ? value : null;
    const campi = {
      analizzati: numero(payload.analizzati),
      differenzeReali: numero(payload.differenzeReali),
      rumoreTecnico: numero(payload.rumoreTecnico ?? payload.rumoreTecnicoOrdinamentoFormatoDefault),
      snapshotParserObsoleti: numero(payload.snapshotParserObsoleti),
      snapshotRianalisiObsoleti: numero(payload.snapshotRianalisiObsoleti ?? payload.versioneRianalisiSnapshotObsoleta),
      snapshotObsoleti: numero(payload.snapshotObsoleti),
      hashMancantiODiversi: numero(payload.hashMancantiODiversi),
      documentiDaAggiornare: numero(payload.snapshotDaAggiornare ?? payload.documentiDaAggiornare),
      aggiornamentiTecnici: numero(payload.aggiornamentiTecnici),
      quadratureCoerenti: numero(payload.quadratureCoerenti),
      quadratureNonCoerenti: numero(payload.quadratureNonCoerenti),
      staleLegacy: numero(payload.stale)
    };
    const campiRichiesti = ['differenzeReali', 'rumoreTecnico', 'snapshotParserObsoleti',
      'snapshotRianalisiObsoleti', 'snapshotObsoleti', 'hashMancantiODiversi', 'aggiornamentiTecnici'];
    const nonEsposti = campiRichiesti.filter(key => (campi as any)[key] === null);
    return {
      ...campi,
      codiciAnomaliaAggregati: payload.codiciAnomaliaAggregati || null,
      componentiNonCoerentiAggregati: payload.componentiNonCoerentiAggregati || null,
      gruppiIvaNonCoerentiAggregati: payload.gruppiIvaNonCoerentiAggregati || null,
      compatibilita: nonEsposti.length ? 'CONTRATTO_PARZIALE' : 'CONTRATTO_COMPLETO',
      campiNonEsposti: nonEsposti,
      motivoFallback: nonEsposti.length
        ? 'Backend precedente: campi non esposti (' + nonEsposti.join(', ') + '). I valori non vengono trasformati in zero.'
        : null
    };
  }

  private previewRianalisiFallback(motivo: string): any {
    return {
      analizzati: null, differenzeReali: null, rumoreTecnico: null,
      snapshotParserObsoleti: null, snapshotRianalisiObsoleti: null, snapshotObsoleti: null,
      hashMancantiODiversi: null, documentiDaAggiornare: null, aggiornamentiTecnici: null,
      quadratureCoerenti: null, quadratureNonCoerenti: null, staleLegacy: null,
      codiciAnomaliaAggregati: null, componentiNonCoerentiAggregati: null,
      gruppiIvaNonCoerentiAggregati: null, compatibilita: 'ENDPOINT_NON_DISPONIBILE',
      campiNonEsposti: ['differenzeReali', 'rumoreTecnico', 'snapshotParserObsoleti',
        'snapshotRianalisiObsoleti', 'snapshotObsoleti', 'hashMancantiODiversi', 'aggiornamentiTecnici'],
      motivoFallback: motivo
    };
  }

  valorePreview(value: number | null): string {
    return value == null ? 'Non esposto dal backend' : String(value);
  }

  get diagnosticaQuadratureNonCoerenti(): any {
    const documenti = this.documenti.filter(d => d.statoQuadratura === 'NON_COHERENTE');
    const codici = new Map<string, number>();
    const gruppi = new Map<string, number>();
    const componenti = new Map<string, number>();
    for (const doc of documenti) {
      for (const anomalia of doc.anomalieQuadratura || []) {
        const testo = String(anomalia).toUpperCase();
        const codice = testo.includes('NATURA N1') ? 'NATURA_N1_ALIQUOTA_INCOMPATIBILE'
          : testo.includes('PREZZOTOTALE') ? 'DETTAGLIO_PREZZOTOTALE_ASSENTE'
          : testo.includes('DATIRIEPILOGO') ? 'RIEPILOGO_CAMPI_INCOMPLETI'
          : testo.includes('IMPORTOTOTALEDOCUMENTO') ? 'TOTALE_DOCUMENTO_NON_RICONCILIATO'
          : testo.includes('IMPORTOBOLLO') ? 'BOLLO_NON_NUMERICO'
          : testo.includes('DATICASSAPREVIDENZIALE DUPLICATO') ? 'CASSA_PREVIDENZIALE_DUPLICATA'
          : testo.includes('DATICASSAPREVIDENZIALE INCOMPLETO') ? 'CASSA_PREVIDENZIALE_NON_ATTRIBUIBILE'
          : testo.includes('CONTRIBUTOCASSA') ? 'CASSA_NON_NUMERICA'
          : 'QUADRATURA_ANOMALIA_NON_CLASSIFICATA';
        codici.set(codice, (codici.get(codice) || 0) + 1);
      }
      if (doc.differenzaTotale != null && Number(doc.differenzaTotale) !== 0)
        componenti.set('TOTALE_DOCUMENTO_VS_COMPONENTI', (componenti.get('TOTALE_DOCUMENTO_VS_COMPONENTI') || 0) + 1);
      for (const gruppo of doc.differenzeAnalitiche || []) {
        if (gruppo?.coerente === false) {
          componenti.set('DETTAGLIO_LINEE_VS_RIEPILOGHI', (componenti.get('DETTAGLIO_LINEE_VS_RIEPILOGHI') || 0) + 1);
          const key = String(gruppo.chiave || 'GRUPPO_IVA_NON_CLASSIFICATO');
          gruppi.set(key, (gruppi.get(key) || 0) + 1);
        }
      }
      if (!doc.anomalieQuadratura?.length && (doc.differenzeAnalitiche || []).some((g: any) => g?.coerente === false))
        codici.set('GRUPPO_IVA_NON_COHERENTE', (codici.get('GRUPPO_IVA_NON_COHERENTE') || 0) + 1);
    }
    const documentiConDeltaConteggio = documenti.filter(d => (d.differenzaConteggioDettaglioRiepilogo || 0) !== 0);
    const documentiConDeltaTotale = documenti.filter(d => d.differenzaTotale != null && Number(d.differenzaTotale) !== 0);
    const deltaConteggioAggregato = documenti.reduce((sum, d) => sum + Number(d.differenzaConteggioDettaglioRiepilogo || 0), 0);
    const deltaTotaleAggregato = documenti.reduce((sum, d) => sum + Number(d.differenzaTotale || 0), 0);
    return {
      documenti: documenti.length,
      differenze: {
        documentiConDeltaConteggio: documentiConDeltaConteggio.length,
        deltaConteggioAggregato,
        documentiConDeltaTotale: documentiConDeltaTotale.length,
        deltaTotaleAggregato
      },
      codici: [...codici.entries()].map(([codice, conteggio]) => ({ codice, conteggio })),
      componenti: [...componenti.entries()].map(([componente, conteggio]) => ({ componente, conteggio })),
      gruppiIva: [...gruppi.entries()].map(([chiave, conteggio]) => ({ chiave, conteggio }))
    };
  }

  get posizioneAttiva(): number {
    if (!this.attivo) return 0;
    const index = this.documentiFiltrati.findIndex(d => d.documentoId === this.attivo?.documentoId);
    return index < 0 ? 0 : index + 1;
  }
  testoEccezione(issue: string): string {
    const code = String(issue || '').toUpperCase();
    if (code.includes('SNAPSHOT_STALE')) return 'I dati della fattura sono cambiati dopo l’ultima analisi. Aggiorna la revisione.';
    if (code.includes('CONTROPARTE_NON_VERIFICATA')) return 'Verifica o associa la controparte indicata nel documento.';
    if (code.includes('ALIQUOTA_DA_VERIFICARE')) return 'Verifica l’aliquota IVA della riga.';
    if (code.includes('DETRAIBILITA_DA_VERIFICARE')) return 'Indica la percentuale di IVA detraibile.';
    return issue;
  }

  get confermaDisabilitata(): boolean {
    const nonN5SenzaMotivo = this.righe.some(r => r.naturaXml?.toUpperCase() !== 'N5') && !this.motivo.trim();
    const margineSenzaVeicolo = this.righe.some(r => r.classificazione.includes('MARGINE') && !r.veicoloId);
    const detraibilitaMancante = this.direzione === 'ACQUISTO' && this.righe.some(r =>
      r.classificazione === 'SPESA_DETRAIBILE' && r.trattamento === 'ORDINARIO' && r.percentualeDetraibilita == null);
    const aliquotaMargineMancante = this.direzione === 'VENDITA' && this.righe.some(r =>
      r.classificazione.startsWith('VENDITA_VEICOLO') && (r.aliquotaMargine == null || r.aliquotaMargine <= 0 || r.aliquotaMargine >= 100));
    const n5NonPrevalidata = this.righe.some(r => r.naturaXml?.toUpperCase() === 'N5') && !this.attivo?.ammessaAlMargineDocumentata;
    return this.salvataggio || this.righe.length === 0 ||
      this.righe.some(r => r.trattamento === 'DA_VERIFICARE') ||
      margineSenzaVeicolo || detraibilitaMancante || aliquotaMargineMancante ||
      nonN5SenzaMotivo || n5NonPrevalidata;
  }
  get totaleDaRevisionare(): number {
    return this.documentiFiltrati.filter(d => d.statoRevisione === 'DA_CONFERMARE').length;
  }
  precedente(): void {
    if (!this.attivo) return;
    const list = this.documentiFiltrati;
    const index = list.findIndex(d => d.documentoId === this.attivo?.documentoId);
    if (index > 0) this.apri(list[index - 1]);
  }
  successiva(): void {
    if (!this.attivo) return;
    const list = this.documentiFiltrati;
    const index = list.findIndex(d => d.documentoId === this.attivo?.documentoId);
    if (index >= 0 && index < list.length - 1) this.apri(list[index + 1]);
  }
  saltaFattura(): void { this.successiva(); }
  solaVistaDocumento(): void { this.mostraSoloDocumento = !this.mostraSoloDocumento; }
  decisioneSemplice(row: EditableRow): string {
    if (row.classificazione?.includes('MARGINE')) return 'MARGINE';
    if (row.classificazione === 'SPESA_DETRAIBILE') return 'ORDINARIO_DETRAIBILE';
    if (row.classificazione === 'SPESA_INDETRAIBILE') return 'NON_DETRAIBILE';
    return 'DA_VERIFICARE';
  }
  get direzioneCondivisa(): 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE' {
    return this.direzione === 'ACQUISTO' || this.direzione === 'VENDITA' ? this.direzione : 'DA_VERIFICARE';
  }

  classificazioneCondivisa(row: EditableRow): string {
    return row.classificazione || 'DA_VERIFICARE';
  }

  applicaClassificazioneCondivisa(row: EditableRow, classificazione: string): void {
    if (classificazione === 'SPESA_DETRAIBILE') return this.impostaDecisioneSemplice(row, 'ORDINARIO_DETRAIBILE');
    if (classificazione === 'SPESA_INDETRAIBILE') return this.impostaDecisioneSemplice(row, 'NON_DETRAIBILE');
    if (classificazione === 'DA_VERIFICARE') return this.impostaDecisioneSemplice(row, 'DA_VERIFICARE');
    if (classificazione === 'SPESA_PARZIALE') {
      row.classificazione = classificazione; row.trattamento = 'ORDINARIO';
      row.ammessaAlMargine = false; row.veicoloId = '';
      return;
    }
    if (classificazione === 'VENDITA_ORDINARIA') {
      row.classificazione = classificazione; row.trattamento = 'ORDINARIO';
      row.percentualeDetraibilita = null; row.ammessaAlMargine = false; row.veicoloId = '';
      return;
    }
    if (['REVERSE_CHARGE', 'ESENTE', 'NON_IMPONIBILE', 'FUORI_CAMPO'].includes(classificazione)) {
      row.classificazione = classificazione; row.trattamento = classificazione as Treatment;
      row.percentualeDetraibilita = null; row.ammessaAlMargine = false; row.veicoloId = '';
      return;
    }
    if (classificazione.includes('MARGINE')) {
      row.classificazione = classificazione; row.trattamento = 'REGIME_MARGINE';
      row.percentualeDetraibilita = 0; row.ammessaAlMargine = row.naturaXml?.toUpperCase() !== 'N5';
      if (!row.veicoloId && this.attivo?.veicoloMarginePrevalidatoId) row.veicoloId = this.attivo.veicoloMarginePrevalidatoId;
    }
  }

  impostaDecisioneSemplice(row: EditableRow, decisione: string): void {
    if (decisione === 'ORDINARIO_DETRAIBILE') {
      row.classificazione = this.direzione === 'VENDITA' ? 'VENDITA_ORDINARIA' : 'SPESA_DETRAIBILE';
      row.trattamento = 'ORDINARIO';
      if (this.direzione === 'VENDITA') row.percentualeDetraibilita = null;
      row.ammessaAlMargine = false; row.veicoloId = '';
    } else if (decisione === 'MARGINE') {
      row.classificazione = this.direzione === 'VENDITA' ? 'VENDITA_VEICOLO_MARGINE' : 'ACQUISTO_VEICOLO_MARGINE';
      row.trattamento = 'REGIME_MARGINE'; row.percentualeDetraibilita = 0;
      row.ammessaAlMargine = row.naturaXml?.toUpperCase() !== 'N5';
      if (!row.veicoloId && this.attivo?.veicoloMarginePrevalidatoId) row.veicoloId = this.attivo.veicoloMarginePrevalidatoId;
    } else if (decisione === 'NON_DETRAIBILE') {
      row.classificazione = 'SPESA_INDETRAIBILE'; row.trattamento = 'ORDINARIO';
      row.percentualeDetraibilita = 0; row.ammessaAlMargine = false; row.veicoloId = '';
    } else {
      row.classificazione = 'DA_VERIFICARE'; row.trattamento = 'DA_VERIFICARE';
      row.percentualeDetraibilita = null; row.ammessaAlMargine = false; row.veicoloId = '';
    }
  }
  salvaBozzaLocale(): void {
    if (!this.attivo) return;
    const draft = { documentoId: this.attivo.documentoId, direzione: this.direzione, motivo: this.motivo,
      dataRicezione: this.dataRicezione, dataCompetenzaDetrazione: this.dataCompetenzaDetrazione,
      righe: this.righe.map(r => ({ numeroRiga: r.numeroRiga, trattamento: r.trattamento,
        classificazione: r.classificazione, imponibileConfermato: r.imponibileConfermato,
        impostaConfermata: r.impostaConfermata, percentualeDetraibilita: r.percentualeDetraibilita,
        aliquotaMargine: r.aliquotaMargine, tipoSpesa: r.tipoSpesa,
        ammessaAlMargine: r.ammessaAlMargine, veicoloId: r.veicoloId })) };
    this.decisioneIvaBozza.salva('documento:' + this.attivo.documentoId, draft);
    this.successo = 'Bozza salvata su questo dispositivo.';
  }

  apri(doc: ReviewDocument): void {
    this.attivo = doc;
    this.direzione = doc.direzioneSuggerita === 'VENDITA' ? 'VENDITA' : doc.direzioneSuggerita === 'ACQUISTO' ? 'ACQUISTO' : 'DA_VERIFICARE';
    this.motivo = '';
    this.dataRicezione = (doc as any).dataRicezione || '';
    this.dataCompetenzaDetrazione = (doc as any).dataCompetenzaDetrazione || '';
    this.veicoloIdN5 = doc.veicoloMarginePrevalidatoId || '';
    this.aliquotaMargineN5 = doc.aliquotaMarginePrevalidata || 22;
    this.motivoN5 = doc.motivoPrevalidazioneMargine || '';
    this.tipologiaCedenteN5 = 'PRIVATO';
    this.provenienzaVerificataN5 = false;
    this.mancataDetrazioneDocumentataN5 = false;
    this.riferimentoProvaN5 = '';
    this.righe = doc.righe.map(r => {
      const learned = r.apprendimento?.stato === 'PROPOSTA'
        && r.apprendimento?.confidenza === 'ALTA'
        && r.apprendimento?.applicato === false
        && Number(r.apprendimento?.regolaId) > 0;
      const classification = learned
        ? r.apprendimento.classificazioneProposta
        : this.defaultClassification(r, this.direzione);
      const treatment = learned
        ? r.apprendimento.trattamentoProposto as Treatment
        : this.treatmentFor(classification);
      const rate = r.aliquotaIvaXml && r.aliquotaIvaXml > 0 ? r.aliquotaIvaXml : null;
      const vehicleLinked = learned && classification.includes('MARGINE')
        ? String(r.apprendimento.veicoloIdProposto || doc.veicoloMarginePrevalidatoId || '')
        : '';
      const deduction = learned && typeof r.apprendimento.detraibilitaProposta === 'number'
        ? r.apprendimento.detraibilitaProposta
        : classification.includes('MARGINE') && this.direzione === 'ACQUISTO' ? 0 : null;
      return {
        ...r, trattamento: treatment, classificazione: classification,
        imponibileConfermato: r.imponibileXml, impostaConfermata: r.impostaXml,
        percentualeDetraibilita: deduction,
        aliquotaConfermata: rate,
        ammessaAlMargine: learned && classification.includes('MARGINE'),
        tipoSpesa: classification.includes('RIPARAZIONE') ? 'RIPARAZIONE' : 'ACCESSORIA_ACQUISTO',
        veicoloId: vehicleLinked, aliquotaMargine: doc.aliquotaMarginePrevalidata || rate, documentoOrigineId: ''
      };
    });
    this.modaleAperta = true;
    this.correggiImporti = false;
    this.mostraSoloDocumento = false;
    try {
      const saved = this.decisioneIvaBozza.carica<any>('documento:' + doc.documentoId);
      if (saved && saved.documentoId === doc.documentoId) {
        this.direzione = saved.direzione || this.direzione;
        this.motivo = saved.motivo || '';
        this.dataRicezione = saved.dataRicezione || this.dataRicezione;
        this.dataCompetenzaDetrazione = saved.dataCompetenzaDetrazione || this.dataCompetenzaDetrazione;
        if (saved.n5) {
          this.veicoloIdN5 = saved.n5.veicoloId || '';
          this.aliquotaMargineN5 = saved.n5.aliquotaMargine ?? this.aliquotaMargineN5;
          this.motivoN5 = saved.n5.motivo || '';
          this.tipologiaCedenteN5 = saved.n5.tipologiaCedente || this.tipologiaCedenteN5;
          this.provenienzaVerificataN5 = !!saved.n5.provenienzaVerificata;
          this.mancataDetrazioneDocumentataN5 = !!saved.n5.mancataDetrazioneDocumentata;
          this.riferimentoProvaN5 = saved.n5.riferimentoProva || '';
        }
        if (Array.isArray(saved.righe)) {
          for (const draftRow of saved.righe) {
            const row = this.righe.find(r => r.numeroRiga === draftRow.numeroRiga);
            if (row) Object.assign(row, draftRow);
          }
        } else if (Array.isArray(saved.classificazioni)) {
          this.righe.forEach((row, index) => {
            const decisione = saved.classificazioni[index];
            if (decisione) this.applicaClassificazioneCondivisa(row, decisione);
            if (Array.isArray(saved.percentuali) && saved.percentuali[index] != null)
              row.percentualeDetraibilita = saved.percentuali[index];
          });
        }
      }
    } catch { /* Bozza locale non leggibile: si usa il contenuto XML corrente. */ }
  }

  soloN5(doc: ReviewDocument | null): boolean {
    return !!doc && doc.righe.length > 0 && doc.righe.every(r =>
      r.naturaXml?.toUpperCase() === 'N5' && r.impostaXml === 0 &&
      (!r.esigibilitaIvaXml || r.esigibilitaIvaXml === 'I'));
  }

  async prevalidaN5(): Promise<void> {
    if (!this.attivo || !this.soloN5(this.attivo) || !this.veicoloIdN5 ||
        this.aliquotaMargineN5 == null || !this.motivoN5.trim() ||
        !this.provenienzaVerificataN5 || !this.mancataDetrazioneDocumentataN5 ||
        !this.riferimentoProvaN5.trim() || !this.tipologiaCedenteN5 || this.salvataggio) {
      this.errore = 'Per prevalidare N5 occorrono veicolo, aliquota, tipologia cedente, provenienza e mancata detrazione documentate, riferimento prova e motivazione.';
      return;
    }
    this.salvataggio = true; this.errore = '';
    try {
      await firstValueFrom(this.http.post(this.apiUrl + '/iva/revisione/documenti/' +
        this.attivo.documentoId + '/prevalidazione-n5', {
          veicoloId: this.veicoloIdN5, aliquotaMargine: this.aliquotaMargineN5, motivo: this.motivoN5,
          tipologiaCedente: this.tipologiaCedenteN5,
          provenienzaVerificata: this.provenienzaVerificataN5,
          mancataDetrazioneDocumentata: this.mancataDetrazioneDocumentataN5,
          riferimentoProva: this.riferimentoProvaN5
        }));
      this.successo = 'N5 prevalidata con audit. Non è una conferma IVA e non alimenta la liquidazione.';
      this.modaleAperta = false; this.attivo = null;
      await this.carica();
    } catch (e: any) {
      this.errore = e?.error?.message || 'Prevalidazione N5 non riuscita.';
    } finally { this.salvataggio = false; }
  }

  private defaultClassification(row: ReviewRow, direction: string): string {
    switch (row.classificazioneSuggerita) {
      case 'N5_MARGINE_DA_VERIFICARE': return direction === 'VENDITA' ? 'VENDITA_VEICOLO_MARGINE' : 'ACQUISTO_VEICOLO_MARGINE';
      case 'ORDINARIO_DA_CONFERMARE':
      case 'SCELTA_SIMONE_OBBLIGATORIA': return 'DA_VERIFICARE';
      case 'FUORI_CAMPO': return 'FUORI_CAMPO';
      case 'NON_IMPONIBILE': return 'NON_IMPONIBILE';
      case 'ESENTE': return 'ESENTE';
      case 'REGIME_MARGINE': return direction === 'VENDITA' ? 'VENDITA_VEICOLO_MARGINE' : 'ACQUISTO_VEICOLO_MARGINE';
      case 'REVERSE_CHARGE': return 'REVERSE_CHARGE';
      default: return 'DA_VERIFICARE';
    }
  }

  aggiornaClassificazione(row: EditableRow): void {
    row.trattamento = (row.classificazione === 'SPESA_RIPARAZIONE_MARGINE' || row.classificazione === 'SPESA_ACCESSORIA_MARGINE')
      ? this.trattamentoSpesaMargine(row)
      : row.classificazione.includes('MARGINE') ? this.trattamentoDaNatura(row) : this.treatmentFor(row.classificazione);
    if (!row.classificazione.includes('MARGINE')) {
      row.ammessaAlMargine = false;
      if (row.classificazione !== 'SPESA_DETRAIBILE' && row.classificazione !== 'SPESA_INDETRAIBILE') row.percentualeDetraibilita = null;
    } else if (this.direzione === 'ACQUISTO') {
      row.percentualeDetraibilita = 0;
    }
    if (row.classificazione === 'SPESA_RIPARAZIONE_MARGINE') row.tipoSpesa = 'RIPARAZIONE';
    if (row.classificazione === 'SPESA_ACCESSORIA_MARGINE') row.tipoSpesa = 'ACCESSORIA_ACQUISTO';
    if (row.classificazione === 'SPESA_DETRAIBILE') row.percentualeDetraibilita = 100;
    if (row.classificazione === 'SPESA_INDETRAIBILE') row.percentualeDetraibilita = 0;
  }

  private trattamentoDaNatura(row: EditableRow): Treatment {
    // Solo N5 può preimpostare il registro margine. Ogni altro codice richiede
    // una scelta esplicita di Simone, anche quando il trattamento sembra deducibile dal codice.
    return trattamentoDaNaturaXml(row.naturaXml);
  }

  private trattamentoSpesaMargine(row: EditableRow): Treatment {
    // Le spese non diventano automaticamente margine/ordinario in base al solo XML.
    // N5 resta l'unico codice con proposta automatica; gli altri richiedono scelta.
    return (row.naturaXml || '').trim().toUpperCase() === 'N5'
      ? 'REGIME_MARGINE' : 'DA_VERIFICARE';
  }

  private treatmentFor(classification: string): Treatment {
    if (classification.includes('MARGINE')) return 'REGIME_MARGINE';
    if (classification === 'ESENTE') return 'ESENTE';
    if (classification === 'NON_IMPONIBILE') return 'NON_IMPONIBILE';
    if (classification === 'FUORI_CAMPO') return 'FUORI_CAMPO';
    if (classification === 'REVERSE_CHARGE') return 'REVERSE_CHARGE';
    if (classification === 'DA_VERIFICARE') return 'DA_VERIFICARE';
    if (classification === 'ALTRO') return 'ALTRO';
    return 'ORDINARIO';
  }

  impostaAttesa(row: EditableRow): number | null {
    const rate = row.trattamento === 'REVERSE_CHARGE' ? row.aliquotaConfermata : row.aliquotaIvaXml;
    if (rate == null || row.imponibileConfermato == null || rate <= 0 ||
        (row.naturaXml && row.trattamento !== 'REVERSE_CHARGE')) return null;
    return Math.round((row.imponibileConfermato * rate / 100 + Number.EPSILON) * 100) / 100;
  }

  scenarioMargine(row: EditableRow): string {
    const amount = (row.imponibileConfermato ?? row.imponibileXml ?? 0) + (row.impostaConfermata ?? row.impostaXml ?? 0);
    if (row.classificazione.startsWith('SPESA_')) return 'Costo potenziale ' + this.formatEuro(amount) + '; IVA sulle spese riferibili ai beni in margine non detraibile; ammissibilità da provare.';
    if (this.direzione === 'VENDITA') return 'Corrispettivo lordo +' + this.formatEuro(amount) + '; IVA non attribuita alla singola fattura, calcolata sul margine globale trimestrale.';
    return 'Acquisto lordo −' + this.formatEuro(amount) + '; IVA del bene in margine non detraibile.';
  }

  scenarioOrdinario(row: EditableRow): string {
    const nature = row.naturaXml || '';
    if (nature.toUpperCase() === 'N5') return 'N5: se il veicolo rientra nel metodo globale non è ammessa una libera opzione ordinaria per singola cessione; verificare solo eventuale codice errato o operazione fuori perimetro.';
    if (nature.startsWith('N3')) return 'Non imponibile: nessuna IVA a debito/credito; verificare titolo e prova dell’operazione.';
    if (nature.startsWith('N4')) return 'Esente: nessuna IVA esposta; verificare norma e possibili effetti sul pro-rata.';
    if (nature.startsWith('N1') || nature.startsWith('N2')) return 'Fuori campo/non soggetta: nessuna IVA, verificare territorialità e presupposto.';
    if (nature.startsWith('N6')) return 'Reverse charge: IVA a debito e, se spettante, credito secondo detraibilità.';
    const tax = this.impostaAttesa(row);
    if (this.direzione === 'VENDITA') return 'IVA a debito potenziale ' + this.formatEuro(tax) + '.';
    if (row.percentualeDetraibilita == null) return 'IVA potenzialmente detraibile ' + this.formatEuro(tax) + ', percentuale da decidere; non conteggiata.';
    return 'IVA a credito potenziale ' + this.formatEuro((tax ?? 0) * row.percentualeDetraibilita / 100) + ' (' + row.percentualeDetraibilita + '%).';
  }

  sceltaRegimeObbligatoria(row: EditableRow): boolean {
    return row.naturaXml?.toUpperCase() !== 'N5';
  }

  effettoLiquidazione(row: EditableRow): string {
    if (row.classificazione.includes('MARGINE')) {
      if (row.classificazione.startsWith('SPESA_') && row.trattamento === 'ORDINARIO') return 'Costo nel margine + IVA secondo detraibilità';
      if (row.classificazione.startsWith('SPESA_') && row.trattamento === 'REVERSE_CHARGE') return 'Costo nel margine + reverse charge (debito/credito)';
      if (row.classificazione.startsWith('NOTA_CREDITO_VENDITA')) return 'Rettifica vendite margine (−)';
      if (row.classificazione.startsWith('NOTA_DEBITO_VENDITA')) return 'Rettifica vendite margine (+)';
      if (row.classificazione.startsWith('NOTA_CREDITO_ACQUISTO')) return 'Rettifica acquisti margine (−)';
      if (row.classificazione.startsWith('NOTA_DEBITO_ACQUISTO')) return 'Rettifica acquisti margine (+)';
      if (row.classificazione.startsWith('VENDITA')) return 'Debito da margine globale';
      return 'Costo nel margine globale';
    }
    if (row.trattamento === 'ESENTE' || row.trattamento === 'NON_IMPONIBILE' || row.trattamento === 'FUORI_CAMPO') return 'Neutro';
    if (row.trattamento === 'REVERSE_CHARGE') return 'Debito reverse + credito secondo detraibilità';
    if (row.trattamento === 'ORDINARIO' && this.direzione === 'VENDITA') return 'IVA a debito';
    if (row.trattamento === 'ORDINARIO' && this.direzione === 'ACQUISTO') {
      if (row.percentualeDetraibilita == null) return 'Detraibilità da definire';
      if (row.percentualeDetraibilita === 0) return 'Costo — IVA indetraibile';
      if (row.percentualeDetraibilita === 100) return 'IVA a credito';
      return 'IVA a credito parziale';
    }
    return 'Da classificare';
  }

  differenzaAttesa(row: EditableRow): number | null {
    const expected = this.impostaAttesa(row);
    if (expected == null || row.impostaXml == null) return null;
    return Math.round((row.impostaXml - expected + Number.EPSILON) * 100) / 100;
  }

  aggiornaImpostaCalcolata(row: EditableRow): void {
    const expected = this.impostaAttesa(row);
    if (expected != null) row.impostaConfermata = expected;
  }

  async confermaFattura(): Promise<void> {
    if (!this.attivo || this.salvataggio) return;
    const documentoCorrenteId = this.attivo.documentoId;
    if (this.righe.some(r => r.naturaXml?.toUpperCase() !== 'N5') && !this.motivo.trim()) {
      this.errore = 'Indica la motivazione della scelta per tutte le righe diverse da N5.';
      return;
    }
    if (this.righe.some(r => r.classificazione.includes('MARGINE') && !r.ammessaAlMargine)) {
      this.errore = 'Per il registro margine devi confermare esplicitamente l’ammissibilità documentale del veicolo e della provenienza.';
      return;
    }
    const validazioneCondivisa = validaDecisioneIvaCondivisa(
      this.righe.map(r => ({ naturaXml: r.naturaXml, classificazione: r.classificazione,
        percentualeDetraibilita: r.percentualeDetraibilita })),
      this.direzione === 'ACQUISTO' || this.direzione === 'VENDITA' ? this.direzione : 'DA_VERIFICARE', this.motivo
    );
    if (validazioneCondivisa) { this.errore = validazioneCondivisa; return; }
    if (this.righe.some(r => !r.classificazione.includes('MARGINE') && r.ammessaAlMargine)) {
      this.errore = 'Un bene dichiarato ammissibile al margine non può essere trattato come ordinario per scelta libera su singola cessione nel metodo globale.';
      return;
    }
    this.salvataggio = true; this.errore = '';
    try {
      const body = {
        direzione: this.direzione, motivo: this.motivo || null,
        dataRicezione: this.dataRicezione || undefined,
        dataCompetenzaDetrazione: this.dataCompetenzaDetrazione || undefined,
        righe: this.righe.map(r => ({
          numeroRiga: r.numeroRiga, trattamento: r.trattamento,
          imponibileConfermato: r.imponibileConfermato, impostaConfermata: r.impostaConfermata,
          percentualeDetraibilita: r.percentualeDetraibilita, aliquotaConfermata: r.aliquotaConfermata,
          classificazione: r.classificazione, ammessaAlMargine: r.ammessaAlMargine,
          tipoSpesa: r.tipoSpesa, veicoloId: r.veicoloId || null,
          aliquotaMargine: r.aliquotaMargine, documentoOrigineId: r.documentoOrigineId || null
        }))
      };
      await firstValueFrom(this.ivaAvanzata.confermaSingola(this.attivo.documentoId, body));
      this.decisioneIvaBozza.elimina('documento:' + documentoCorrenteId);
      this.successo = 'Fattura confermata.';
      this.modaleAperta = false; this.attivo = null;
      await this.carica();
      const successiva = this.documenti.find(doc => doc.documentoId !== documentoCorrenteId && doc.statoRevisione === 'DA_CONFERMARE');
      if (successiva) this.apri(successiva);
    } catch (e: any) {
      this.errore = diagnosiErroreHttp(e) || 'La revisione non è stata confermata. Verifica classificazione e calcolo.';
    } finally { this.salvataggio = false; }
  }

  async rianalizzaSnapshot(): Promise<void> {
    if (this.salvataggio || this.caricamento) return;
    this.salvataggio = true; this.errore = ''; this.successo = '';
    try {
      const result: any = await firstValueFrom(this.http.post(this.apiUrl + '/iva/revisione/rianalizza-snapshot', null, {
        params: { dal: this.dal, al: this.al }
      }));
      this.successo = 'Rianalisi idempotente completata: ' + result.analizzati + ' documenti distinti analizzati, ' +
        result.corretti + ' snapshot aggiornati, ' + result.invariati + ' invariati, ' +
        result.nonRianalizzabili + ' non rianalizzabili. Nessun documento o riepilogo è stato duplicato.';
      await this.carica();
    } catch (e: any) {
      this.errore = diagnosiErroreHttp(e) || 'Rianalisi snapshot non riuscita.';
    } finally { this.salvataggio = false; }
  }

  nuovaRegola(): void {
    this.modificaRegolaId = null; this.regolaImpatto = null; this.approvazioneRegola = '';
    this.regolaDraft = { nome: '', pivaFornitore: '', direzione: '', tipoDocumento: '', natura: '', aliquota: null,
      descrizioneContiene: '', veicoloId: null, trattamento: 'ORDINARIO', classificazione: 'SPESA_DETRAIBILE',
      percentualeDetraibilita: null, priorita: 100, validaDal: this.dal, validaAl: this.al };
  }
  modificaBozza(rule: any): void { if (rule.stato === 'BOZZA') { this.modificaRegolaId = rule.id; this.regolaDraft = { ...rule }; this.regolaImpatto = null; } }
  async salvaRegola(): Promise<void> {
    this.salvataggio = true; this.errore = '';
    try {
      if (this.modificaRegolaId) await firstValueFrom(this.http.put(this.apiUrl + '/iva/regole-classificazione/' + this.modificaRegolaId, this.regolaDraft));
      else await firstValueFrom(this.http.post(this.apiUrl + '/iva/regole-classificazione', this.regolaDraft));
      this.successo = 'Bozza salvata; nessuna regola è attiva prima di approvazione e attivazione separate.';
      this.nuovaRegola(); await this.carica();
    } catch (e: any) { this.errore = e?.error?.message || 'Salvataggio bozza non riuscito.'; }
    finally { this.salvataggio = false; }
  }
  async creaNuovaVersioneRegola(rule: any): Promise<void> {
    this.salvataggio = true;
    try {
      const created: any = await firstValueFrom(this.http.post(this.apiUrl + '/iva/regole-classificazione/' + rule.id + '/nuova-versione', rule));
      this.modificaRegolaId = created.id; this.regolaDraft = { ...created }; this.regolaImpatto = null;
      this.successo = 'Nuova versione in bozza creata. La versione precedente resta invariata.';
      await this.carica();
    } catch (e: any) { this.errore = e?.error?.message || 'Creazione nuova versione non riuscita.'; }
    finally { this.salvataggio = false; }
  }

  apriPromozioneCandidato(candidate: any): void {
    if (!candidate?.promozionabile) return;
    this.candidatoDaPromuovere = candidate;
    this.confermaPromozione = '';
    this.bozzaCandidata = null;
  }
  annullaPromozioneCandidato(): void {
    this.candidatoDaPromuovere = null;
    this.confermaPromozione = '';
  }
  async promuoviCandidato(): Promise<void> {
    const candidate = this.candidatoDaPromuovere;
    if (!candidate || this.confermaPromozione !== 'PROMUOVI REGOLA CANDIDATA') {
      this.errore = 'Digitare esattamente PROMUOVI REGOLA CANDIDATA.';
      return;
    }
    this.salvataggio = true; this.errore = '';
    try {
      this.bozzaCandidata = await firstValueFrom(this.http.post<any>(
        this.apiUrl + '/iva/apprendimento/candidati/' + encodeURIComponent(candidate.patternKey) + '/promuovi',
        { versioneCandidata: candidate.versioneCandidata, conferma: this.confermaPromozione }));
      this.successo = 'Candidata convertita in BOZZA. Nessuna regola è stata approvata o attivata.';
      this.candidatoDaPromuovere = null; this.confermaPromozione = '';
      await this.carica();
      if (this.bozzaCandidata?.id) await this.anteprimaImpattoRegola(this.bozzaCandidata.id);
    } catch (e: any) { this.errore = e?.error?.message || 'Promozione candidata rifiutata.'; }
    finally { this.salvataggio = false; }
  }

  async anteprimaImpattoRegola(id: number): Promise<void> {
    try { this.regolaImpatto = await firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/regole-classificazione/' + id + '/anteprima-impatto')); }
    catch (e: any) { this.errore = e?.error?.message || 'Anteprima impatto non disponibile.'; }
  }
  async approvaRegola(rule: any): Promise<void> {
    if (this.approvazioneRegola !== 'APPROVO COME SIMONE') { this.errore = 'Digitare esattamente APPROVO COME SIMONE per approvare.'; return; }
    this.salvataggio = true;
    try {
      await firstValueFrom(this.http.post(this.apiUrl + '/iva/regole-classificazione/' + rule.id + '/approva', { conferma: this.approvazioneRegola }));
      this.approvazioneRegola = ''; this.successo = 'Versione approvata con audit; attivazione separata.'; await this.carica();
    } catch (e: any) { this.errore = e?.error?.message || 'Approvazione non riuscita.'; }
    finally { this.salvataggio = false; }
  }
  async cambiaStatoRegola(rule: any, activate: boolean): Promise<void> {
    this.salvataggio = true;
    try {
      if (activate && this.regolaImpatto?.regolaId !== rule.id) throw new Error('Aprire prima l’anteprima impatto della regola.');
      await firstValueFrom(this.http.post(this.apiUrl + '/iva/regole-classificazione/' + rule.id + (activate ? '/attiva' : '/disattiva'),
        activate ? { fingerprint: this.regolaImpatto.fingerprint } : {}));
      this.successo = activate ? 'Regola attivata.' : 'Regola disattivata.'; await this.carica();
    } catch (e: any) { this.errore = e?.error?.message || 'Cambio stato regola rifiutato.'; }
    finally { this.salvataggio = false; }
  }
  usaPropostaVeicolo(doc: ReviewDocument): void {
    if (doc.propostaVeicoloN5?.stato === 'PROPOSTA_UNIVOCA' && doc.propostaVeicoloN5.veicoloId)
      this.veicoloIdN5 = String(doc.propostaVeicoloN5.veicoloId);
  }

  async caricaAnteprimaAggregata(): Promise<void> {
    if (!this.trimestreCompleto) {
      this.aggregata = null;
      this.errore = this.annualeInformativa
        ? 'L’elenco annuale è informativo. Per la simulazione IVA seleziona un trimestre solare completo (Q1, Q2, Q3 o Q4).'
        : 'La simulazione richiede un trimestre solare completo. L’elenco documentale può invece essere consultato su qualsiasi intervallo.';
      return;
    }
    if (this.riportoNegativoIniziale == null || this.riportoNegativoIniziale < 0 ||
        this.creditoIvaPrecedente == null || this.creditoIvaPrecedente < 0) {
      this.errore = 'Indica separatamente il riporto negativo del margine e il credito IVA precedente, entrambi riconciliati. Non vengono assunti automaticamente pari a zero.'; return;
    }
    this.salvataggio = true; this.errore = ''; this.aggregata = null;
    try {
      this.aggregata = await firstValueFrom(this.http.get(this.apiUrl + '/iva/revisione/anteprima-aggregata', {
        params: { dal: this.dal, al: this.al, riportoNegativoIniziale: String(this.riportoNegativoIniziale),
          creditoIvaPrecedente: String(this.creditoIvaPrecedente) }
      }));
    } catch (e: any) {
      this.errore = e?.error?.message || 'Impossibile calcolare l’anteprima aggregata.';
    } finally { this.salvataggio = false; }
  }

  apriAzione(doc: ReviewDocument, tipo: 'RIAPRI' | 'STORNA'): void {
    this.azioneDoc = doc; this.azioneTipo = tipo; this.motivoAzione = '';
  }

  async eseguiAzione(): Promise<void> {
    if (!this.azioneDoc || !this.azioneTipo || !this.motivoAzione.trim() || this.salvataggio) return;
    this.salvataggio = true; this.errore = '';
    try {
      const endpoint = this.azioneTipo === 'RIAPRI' ? 'riapri' : 'storna';
      await firstValueFrom(this.http.post(this.apiUrl + '/iva/revisione/documenti/' +
        this.azioneDoc.documentoId + '/' + endpoint, { motivo: this.motivoAzione.trim() }));
      this.successo = this.azioneTipo === 'RIAPRI'
        ? 'Revisione riaperta con audit. Non alimenta la liquidazione.'
        : 'Revisione stornata con audit.';
      this.azioneDoc = null; this.azioneTipo = null; this.motivoAzione = '';
      await this.carica();
    } catch (e: any) {
      this.errore = e?.error?.message || 'Operazione non consentita. Verifica il periodo e il motivo.';
    } finally { this.salvataggio = false; }
  }

  chiudiAzione(): void {
    if (!this.salvataggio) { this.azioneDoc = null; this.azioneTipo = null; this.motivoAzione = ''; }
  }

  chiudiModale(): void { if (!this.salvataggio) { this.modaleAperta = false; this.attivo = null; } }
  formatEuro(value: number | null | undefined): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }
}
