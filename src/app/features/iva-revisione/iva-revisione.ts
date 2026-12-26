import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

type Treatment = 'DA_VERIFICARE' | 'ORDINARIO' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO' | 'REGIME_MARGINE' | 'REVERSE_CHARGE' | 'ALTRO';
interface ReviewRow {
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
  ammessaAlMargine?: boolean;
}
interface ReviewDocument {
  documentoId: number;
  tipo: string;
  tipoDocumentoXml?: string | null;
  numeroDocumento: string | null;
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
@Component({
  selector: 'app-iva-revisione',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './iva-revisione.html',
  styleUrl: './iva-revisione.scss'
})
export class IvaRevisioneComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  dal = this.quarterStart();
  al = this.quarterEnd();
  documenti: ReviewDocument[] = [];
  veicoli: any[] = [];
  veicoloIdN5 = '';
  aliquotaMargineN5: number | null = 22;
  motivoN5 = '';
  selezionati = new Set<number>();
  attivo: ReviewDocument | null = null;
  righe: EditableRow[] = [];
  direzione = 'ACQUISTO';
  motivo = '';
  aggregata: any = null;
  riportoNegativoIniziale: number | null = null;
  creditoIvaPrecedente: number | null = null;
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';
  progresso = '';
  modaleAperta = false;
  massivaConfermaAperta = false;
  azioneDoc: ReviewDocument | null = null;
  azioneTipo: 'RIAPRI' | 'STORNA' | null = null;
  motivoAzione = '';

  get confermatiStaging(): number { return this.documenti.filter(d => d.statoRevisione === 'CONFERMATA_STAGING').length; }
  get daConfermare(): number { return this.documenti.length - this.confermatiStaging; }

  ngOnInit(): void { void this.carica(); }

  private quarterStart(): string {
    const d = new Date();
    const m = Math.floor(d.getMonth() / 3) * 3;
    return this.iso(new Date(d.getFullYear(), m, 1));
  }
  private quarterEnd(): string {
    const d = new Date();
    const m = Math.floor(d.getMonth() / 3) * 3;
    return this.iso(new Date(d.getFullYear(), m + 3, 0));
  }
  private iso(d: Date): string {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  async carica(): Promise<void> {
    this.caricamento = true; this.errore = ''; this.aggregata = null;
    try {
      const [result, veicoli] = await Promise.all([
        firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/revisione/documenti', {
          params: { dal: this.dal, al: this.al }
        })),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/auto'))
      ]);
      this.documenti = result.documenti || [];
      this.veicoli = veicoli || [];
      this.selezionati.clear();
    } catch (e: any) {
      this.errore = e?.error?.message || 'Impossibile rianalizzare i documenti del periodo.';
    } finally { this.caricamento = false; }
  }

  apri(doc: ReviewDocument): void {
    this.attivo = doc;
    this.direzione = doc.direzioneSuggerita === 'VENDITA' ? 'VENDITA' : doc.direzioneSuggerita === 'ACQUISTO' ? 'ACQUISTO' : 'DA_VERIFICARE';
    this.motivo = '';
    this.veicoloIdN5 = doc.veicoloMarginePrevalidatoId || '';
    this.aliquotaMargineN5 = doc.aliquotaMarginePrevalidata || 22;
    this.motivoN5 = doc.motivoPrevalidazioneMargine || '';
    this.righe = doc.righe.map(r => {
      const classification = this.defaultClassification(r, this.direzione);
      const treatment = this.treatmentFor(classification);
      const rate = r.aliquotaIvaXml && r.aliquotaIvaXml > 0 ? r.aliquotaIvaXml : null;
      return {
        ...r, trattamento: treatment, classificazione: classification,
        imponibileConfermato: r.imponibileXml, impostaConfermata: r.impostaXml,
        percentualeDetraibilita: classification.includes('MARGINE') && this.direzione === 'ACQUISTO' ? 0 : null,
        aliquotaConfermata: rate,
        ammessaAlMargine: false,
        tipoSpesa: classification.includes('RIPARAZIONE') ? 'RIPARAZIONE' : 'ACCESSORIA_ACQUISTO',
        veicoloId: '', aliquotaMargine: rate, documentoOrigineId: ''
      };
    });
    this.modaleAperta = true;
  }

  soloN5(doc: ReviewDocument | null): boolean {
    return !!doc && doc.righe.length > 0 && doc.righe.every(r =>
      r.naturaXml?.toUpperCase() === 'N5' && r.impostaXml === 0 &&
      (!r.esigibilitaIvaXml || r.esigibilitaIvaXml === 'I'));
  }

  async prevalidaN5(): Promise<void> {
    if (!this.attivo || !this.soloN5(this.attivo) || !this.veicoloIdN5 ||
        this.aliquotaMargineN5 == null || !this.motivoN5.trim() || this.salvataggio) {
      this.errore = 'Per prevalidare N5 seleziona veicolo, aliquota margine e motivo documentale.';
      return;
    }
    this.salvataggio = true; this.errore = '';
    try {
      await firstValueFrom(this.http.post(this.apiUrl + '/iva/revisione/documenti/' +
        this.attivo.documentoId + '/prevalidazione-n5', {
          veicoloId: this.veicoloIdN5, aliquotaMargine: this.aliquotaMargineN5, motivo: this.motivoN5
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
    const natura = row.naturaXml || '';
    if (natura.startsWith('N1') || natura.startsWith('N2')) return 'FUORI_CAMPO';
    if (natura.startsWith('N3')) return 'NON_IMPONIBILE';
    if (natura.startsWith('N4')) return 'ESENTE';
    if (natura.startsWith('N5')) return 'REGIME_MARGINE';
    if (natura.startsWith('N6')) return 'REVERSE_CHARGE';
    return row.aliquotaIvaXml != null && row.aliquotaIvaXml > 0 ? 'ORDINARIO' : 'DA_VERIFICARE';
  }

  private trattamentoSpesaMargine(row: EditableRow): Treatment {
    const natura = row.naturaXml || '';
    if (natura.startsWith('N1') || natura.startsWith('N2')) return 'FUORI_CAMPO';
    if (natura.startsWith('N3')) return 'NON_IMPONIBILE';
    if (natura.startsWith('N4')) return 'ESENTE';
    if (natura.startsWith('N5')) return 'REGIME_MARGINE';
    if (natura.startsWith('N6')) return 'REVERSE_CHARGE';
    if (row.aliquotaIvaXml != null && row.aliquotaIvaXml > 0 && !natura) return 'ORDINARIO';
    return 'DA_VERIFICARE';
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
    if (this.righe.some(r => r.naturaXml?.toUpperCase() !== 'N5') && !this.motivo.trim()) {
      this.errore = 'Motiva la scelta manuale di Simone per tutte le righe non-N5.';
      return;
    }
    if (this.righe.some(r => r.classificazione.includes('MARGINE') && !r.ammessaAlMargine)) {
      this.errore = 'Per il registro margine devi confermare esplicitamente l’ammissibilità documentale del veicolo e della provenienza.';
      return;
    }
    if (this.righe.some(r => !r.classificazione.includes('MARGINE') && r.ammessaAlMargine)) {
      this.errore = 'Un bene dichiarato ammissibile al margine non può essere trattato come ordinario per scelta libera su singola cessione nel metodo globale.';
      return;
    }
    this.salvataggio = true; this.errore = '';
    try {
      const body = {
        direzione: this.direzione, motivo: this.motivo || null,
        righe: this.righe.map(r => ({
          numeroRiga: r.numeroRiga, trattamento: r.trattamento,
          imponibileConfermato: r.imponibileConfermato, impostaConfermata: r.impostaConfermata,
          percentualeDetraibilita: r.percentualeDetraibilita, aliquotaConfermata: r.aliquotaConfermata,
          classificazione: r.classificazione, ammessaAlMargine: r.ammessaAlMargine,
          tipoSpesa: r.tipoSpesa, veicoloId: r.veicoloId || null,
          aliquotaMargine: r.aliquotaMargine, documentoOrigineId: r.documentoOrigineId || null
        }))
      };
      await firstValueFrom(this.http.put(this.apiUrl + '/iva/revisione/documenti/' + this.attivo.documentoId + '/conferma', body));
      this.successo = 'Revisione salvata nell’area staging. Nessuna liquidazione è stata alimentata.';
      this.modaleAperta = false; this.attivo = null;
      await this.carica();
    } catch (e: any) {
      this.errore = e?.error?.message || 'La revisione non è stata confermata. Verifica classificazione e calcolo.';
    } finally { this.salvataggio = false; }
  }

  selezionabile(doc: ReviewDocument): boolean {
    return (doc.tipo === 'FATTURA_VENDITA' || doc.tipo === 'FATTURA_ACQUISTO') &&
      (doc.direzioneSuggerita === 'VENDITA' || doc.direzioneSuggerita === 'ACQUISTO') &&
      doc.statoRevisione === 'DA_CONFERMARE' && (!doc.audit || doc.audit.length === 0) && doc.righe.length > 0 &&
      doc.ammessaAlMargineDocumentata && doc.righe.every(r => r.classificazioneSuggerita === 'N5_MARGINE_DA_VERIFICARE' &&
        r.naturaXml?.toUpperCase() === 'N5' && r.impostaXml === 0 &&
        (!r.esigibilitaIvaXml || r.esigibilitaIvaXml === 'I'));
  }

  toggle(id: number, checked: boolean): void {
    if (checked) this.selezionati.add(id); else this.selezionati.delete(id);
  }

  apriConfermaMassiva(): void {
    if (this.selezionati.size > 0 && !this.salvataggio) this.massivaConfermaAperta = true;
  }

  chiudiConfermaMassiva(): void {
    if (!this.salvataggio) this.massivaConfermaAperta = false;
  }

  async confermaMassiva(): Promise<void> {
    const ids = [...this.selezionati];
    if (!ids.length || this.salvataggio) return;
    this.salvataggio = true; this.errore = ''; this.progresso = '';
    let confirmed = 0, blocked = 0;
    try {
      for (let i = 0; i < ids.length; i += 5) {
        const batch = ids.slice(i, i + 5);
        const result: any = await firstValueFrom(this.http.post<any>(this.apiUrl + '/iva/revisione/conferma-massiva', {
          dal: this.dal, al: this.al, documentoIds: batch
        }));
        confirmed += result.confermatiStaging || 0; blocked += result.bloccati || 0;
        this.progresso = 'Elaborati ' + Math.min(i + batch.length, ids.length) + ' di ' + ids.length;
      }
      this.successo = confirmed + ' righe N5 elaborate in staging; ' + blocked + ' bloccate e lasciate da revisionare.';
      this.massivaConfermaAperta = false;
      await this.carica();
    } catch (e: any) {
      this.errore = e?.error?.message || 'Conferma massiva interrotta. Ricarica l’elenco: i blocchi già completati sono idempotenti.';
      await this.carica();
    } finally { this.salvataggio = false; this.progresso = ''; }
  }

  async caricaAnteprimaAggregata(): Promise<void> {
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
        : 'Revisione stornata in staging con audit.';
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
