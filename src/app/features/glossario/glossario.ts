import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface VoceGlossario {
  termine: string;
  categoria: 'Documenti' | 'IVA e regimi' | 'Contabilità' | 'F24 e periodi';
  descrizione: string;
  dettaglio?: string;
}

@Component({
  selector: 'app-glossario',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './glossario.html',
  styleUrl: './glossario.scss'
})
export class GlossarioComponent {
  ricerca = '';
  categoria: 'TUTTE' | VoceGlossario['categoria'] = 'TUTTE';

  readonly voci: VoceGlossario[] = [
    { termine: 'Acquisito', categoria: 'Documenti', descrizione: 'Il documento originale è stato importato e conservato. Non significa che sia stato verificato fiscalmente o registrato.' },
    { termine: 'Da revisionare IVA', categoria: 'Documenti', descrizione: 'Il documento è in coda di controllo: direzione, righe, imponibili, imposte e trattamento devono essere verificati.' },
    { termine: 'IVA confermata', categoria: 'Documenti', descrizione: 'La revisione IVA è stata confermata. La conferma della revisione non equivale alla contabilizzazione né alla liquidazione ufficiale.' },
    { termine: 'Registrato', categoria: 'Documenti', descrizione: 'Il documento è stato registrato nel flusso amministrativo. Lo stato non prova da solo che la scrittura contabile sia stata contabilizzata.' },
    { termine: 'Contabilizzato', categoria: 'Documenti', descrizione: 'Esiste una scrittura definitiva in prima nota, con periodo aperto, conti validi e quadratura verificata.' },
    { termine: 'Archiviato', categoria: 'Documenti', descrizione: 'Il documento è conservato nell’archivio e non compare nella vista degli elementi attivi.' },
    { termine: 'Anomalia', categoria: 'Documenti', descrizione: 'È presente una condizione che richiede verifica. VECTO non deve trasformare automaticamente un’anomalia in una registrazione.' },
    { termine: 'N5', categoria: 'IVA e regimi', descrizione: 'Codice Natura XML associato al regime del margine. È l’unico codice che può proporre automaticamente il trattamento margine.', dettaglio: 'La proposta non sostituisce i controlli documentali e di quadratura.' },
    { termine: 'Non-N5', categoria: 'IVA e regimi', descrizione: 'Qualsiasi altra Natura o riga senza N5. Il trattamento fiscale deve essere scelto manualmente da Simone, senza deduzioni automatiche.' },
    { termine: 'Regime del margine', categoria: 'IVA e regimi', descrizione: 'Regime IVA applicato ai beni usati nei casi previsti. VECTO mantiene separati i movimenti e il calcolo del margine globale.' },
    { termine: 'Margine globale', categoria: 'IVA e regimi', descrizione: 'Calcolo del margine sul gruppo complessivo di beni secondo le regole applicabili. Non coincide con il semplice totale delle fatture.' },
    { termine: 'Quadratura XML', categoria: 'IVA e regimi', descrizione: 'Controllo obbligatorio tra i dati di dettaglio delle righe e i riepiloghi IVA del documento.', dettaglio: 'DatiRiepilogo e DettaglioLinee devono essere coerenti. I documenti e i riepiloghi non sono conteggi intercambiabili.' },
    { termine: 'Scenario ordinario', categoria: 'IVA e regimi', descrizione: 'Simulazione separata delle operazioni trattate in regime ordinario. Non deve essere sommata implicitamente allo scenario margine.' },
    { termine: 'Scenario margine', categoria: 'IVA e regimi', descrizione: 'Simulazione separata del regime del margine, con basi e riporto espliciti.' },
    { termine: 'Saldo ufficiale', categoria: 'IVA e regimi', descrizione: 'Valore fiscale ufficiale disponibile soltanto dopo la conferma della liquidazione. Una bozza o una simulazione non produce saldo ufficiale.' },
    { termine: 'Gestione interna', categoria: 'Contabilità', descrizione: 'Quaderno gestionale libero. I dati inseriti qui non alimentano contabilità, IVA, bilancio o posizione fiscale.' },
    { termine: 'Prima nota', categoria: 'Contabilità', descrizione: 'Registro delle scritture contabili in partita doppia, con righe Dare/Avere e collegamento al documento di origine.' },
    { termine: 'Bozza', categoria: 'Contabilità', descrizione: 'Scrittura preparatoria modificabile. Non è contabilizzata e non produce saldo ufficiale.' },
    { termine: 'Stornata', categoria: 'Contabilità', descrizione: 'Scrittura contabilizzata successivamente neutralizzata da una scrittura di storno tracciata.' },
    { termine: 'Partitario', categoria: 'Contabilità', descrizione: 'Dettaglio dei movimenti e del saldo progressivo per singolo cliente o fornitore.' },
    { termine: 'Periodo aperto', categoria: 'Contabilità', descrizione: 'Intervallo contabile nel quale sono consentite le registrazioni definitive, se tutti gli altri controlli sono superati.' },
    { termine: 'Scadenziario', categoria: 'Contabilità', descrizione: 'Funzione non ancora disponibile: manca un contratto API backend per partite aperte, scadenze, residui e incassi/pagamenti.' },
    { termine: 'F24 da verificare', categoria: 'F24 e periodi', descrizione: 'Riga F24 inserita ma non ancora validata. Non equivale a pagamento riconciliato.' },
    { termine: 'F24 validato', categoria: 'F24 e periodi', descrizione: 'Riga F24 controllata nel gestionale. La validazione non prova da sola l’avvenuto addebito bancario.' },
    { termine: 'Trimestre', categoria: 'F24 e periodi', descrizione: 'Intervallo fiscale selezionato nel workspace. Il trimestre è condiviso tra revisione, registri, liquidazione e F24.' }
  ];

  get vociFiltrate(): VoceGlossario[] {
    const query = this.ricerca.trim().toLocaleLowerCase('it-IT');
    return this.voci.filter(voce =>
      (this.categoria === 'TUTTE' || voce.categoria === this.categoria) &&
      (!query || [voce.termine, voce.categoria, voce.descrizione, voce.dettaglio || '']
        .some(testo => testo.toLocaleLowerCase('it-IT').includes(query)))
    );
  }
}
