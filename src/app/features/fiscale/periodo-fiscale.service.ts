import { Injectable, computed, signal } from '@angular/core';

export interface IntervalloFiscale {
  dal: string;
  al: string;
  anno: number;
  trimestre: number;
}

@Injectable({ providedIn: 'root' })
export class PeriodoFiscaleService {
  private readonly storageKey = 'vecto.periodo-fiscale';
  readonly periodo = signal(this.leggiPeriodo());
  readonly intervallo = computed<IntervalloFiscale>(() => {
    const [annoRaw, trimestreRaw] = this.periodo().split('-T');
    const anno = Number(annoRaw);
    const trimestre = Number(trimestreRaw);
    const meseIniziale = (trimestre - 1) * 3;
    return {
      anno,
      trimestre,
      dal: this.iso(new Date(anno, meseIniziale, 1)),
      al: this.iso(new Date(anno, meseIniziale + 3, 0))
    };
  });

  imposta(valore: string): void {
    if (!/^\d{4}-T[1-4]$/.test(valore)) return;
    this.periodo.set(valore);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(this.storageKey, valore);
    } catch {
      // La preferenza resta in memoria se lo storage del browser non è disponibile.
    }
  }

  get etichetta(): string {
    const { anno, trimestre } = this.intervallo();
    return `T${trimestre} ${anno}`;
  }

  private leggiPeriodo(): string {
    try {
      const salvato = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
      if (salvato && /^\d{4}-T[1-4]$/.test(salvato)) return salvato;
    } catch {
      // Fallback al trimestre corrente.
    }
    const oggi = new Date();
    return `${oggi.getFullYear()}-T${Math.floor(oggi.getMonth() / 3) + 1}`;
  }

  private iso(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
