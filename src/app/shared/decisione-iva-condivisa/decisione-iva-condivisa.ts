import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface RigaDecisioneIvaCondivisa {
  naturaXml?: string | null;
  classificazione: string;
  percentualeDetraibilita?: number | null;
}

export function validaDecisioneIvaCondivisa(
  righe: RigaDecisioneIvaCondivisa[], direzione: 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE', motivo: string
): string | null {
  if (!righe?.length) return 'Il documento non contiene riepiloghi IVA da classificare.';
  if (direzione === 'DA_VERIFICARE') return 'Seleziona la direzione IVA prima della conferma.';
  if (righe.some(r => !r.classificazione || r.classificazione === 'DA_VERIFICARE'))
    return 'Classifica ogni riepilogo IVA prima della conferma.';
  if (righe.some(r => r.naturaXml?.toUpperCase() !== 'N5') && !motivo.trim())
    return 'Indica la motivazione della scelta IVA per le righe diverse da N5.';
  if (righe.some(r => r.classificazione === 'SPESA_PARZIALE'
      && (r.percentualeDetraibilita == null || !Number.isFinite(r.percentualeDetraibilita)
        || r.percentualeDetraibilita < 0 || r.percentualeDetraibilita > 100)))
    return 'Indica per ogni spesa parzialmente detraibile una percentuale compresa tra 0 e 100.';
  return null;
}

export type ClassificazioneIvaCondivisa =
  | 'DA_VERIFICARE' | 'SPESA_DETRAIBILE' | 'SPESA_INDETRAIBILE' | 'SPESA_PARZIALE'
  | 'VENDITA_ORDINARIA' | 'REVERSE_CHARGE' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO'
  | 'ACQUISTO_VEICOLO_MARGINE' | 'VENDITA_VEICOLO_MARGINE'
  | 'SPESA_RIPARAZIONE_MARGINE' | 'SPESA_ACCESSORIA_MARGINE';

@Component({
  selector: 'app-decisione-iva-condivisa',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './decisione-iva-condivisa.html'
})
export class DecisioneIvaCondivisaComponent {
  @Input() classification: ClassificazioneIvaCondivisa | string = 'DA_VERIFICARE';
  @Input() natura: string | null = null;
  @Input() direction: 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE' = 'DA_VERIFICARE';
  @Input() disabled = false;
  @Input() name = 'decisioneIva';
  @Output() classificationChange = new EventEmitter<ClassificazioneIvaCondivisa>();

  get opzioni(): { value: ClassificazioneIvaCondivisa; label: string }[] {
    const acquisto: { value: ClassificazioneIvaCondivisa; label: string }[] = [
      { value: 'SPESA_DETRAIBILE', label: 'Spesa detraibile' },
      { value: 'SPESA_INDETRAIBILE', label: 'Spesa indetraibile' },
      { value: 'SPESA_PARZIALE', label: 'Spesa parzialmente detraibile' },
      { value: 'ACQUISTO_VEICOLO_MARGINE', label: 'Acquisto veicolo — margine' },
      { value: 'SPESA_RIPARAZIONE_MARGINE', label: 'Riparazione — margine' },
      { value: 'SPESA_ACCESSORIA_MARGINE', label: 'Spesa accessoria — margine' }
    ];
    const vendita: { value: ClassificazioneIvaCondivisa; label: string }[] = [
      { value: 'VENDITA_ORDINARIA', label: 'Vendita ordinaria' },
      { value: 'VENDITA_VEICOLO_MARGINE', label: 'Vendita veicolo — margine' }
    ];
    const comuni: { value: ClassificazioneIvaCondivisa; label: string }[] = [
      { value: 'REVERSE_CHARGE', label: 'Reverse charge' },
      { value: 'ESENTE', label: 'Esente' },
      { value: 'NON_IMPONIBILE', label: 'Non imponibile' },
      { value: 'FUORI_CAMPO', label: 'Fuori campo' }
    ];
    const specifiche = this.direction === 'VENDITA' ? vendita : this.direction === 'ACQUISTO' ? acquisto : [...acquisto, ...vendita];
    return [
      { value: 'DA_VERIFICARE', label: 'Da verificare' },
      ...specifiche, ...comuni
    ];
  }

  cambia(value: string): void {
    if (this.disabled) return;
    this.classificationChange.emit(value as ClassificazioneIvaCondivisa);
  }
}
