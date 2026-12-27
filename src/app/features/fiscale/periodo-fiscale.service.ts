import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

export interface IntervalloFiscale {
  dal: string;
  al: string;
  anno: number;
  trimestre: number;
}

@Injectable({ providedIn: 'root' })
export class PeriodoFiscaleService {
  private readonly storageKey = 'vecto.periodo-fiscale';
  private readonly router = inject(Router);
  readonly periodo = signal(this.leggiPeriodoIniziale());
  readonly versioneDati = signal(0);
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

  constructor() {
    // The complete URL, not a possibly stale root ActivatedRoute snapshot, is authoritative.
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.sincronizzaDaUrl());

    const daUrl = this.leggiPeriodoDaUrl();
    if (daUrl) {
      this.impostaDaUrl(daUrl);
    } else {
      // If the URL has no valid period, migrate the preference into the URL once.
      void this.router.navigate([], {
        queryParams: { periodo: this.periodo() }, queryParamsHandling: 'merge', replaceUrl: true
      });
    }
  }

  get opzioni(): { value: string; label: string }[] {
    const oggi = new Date();
    const annoCorrente = oggi.getFullYear();
    const valori: { value: string; label: string }[] = [];
    for (let anno = annoCorrente - 2; anno <= annoCorrente + 1; anno++) {
      for (let trimestre = 1; trimestre <= 4; trimestre++) {
        valori.push({ value: `${anno}-T${trimestre}`, label: `T${trimestre} ${anno}` });
      }
    }
    const selected = this.periodo();
    if (!valori.some(o => o.value === selected)) {
      const [anno, trimestre] = selected.split('-T');
      valori.push({ value: selected, label: `T${trimestre} ${anno}` });
    }
    return valori.sort((a, b) => b.value.localeCompare(a.value));
  }

  imposta(valore: string): void {
    if (!/^\d{4}-T[1-4]$/.test(valore) || valore === this.periodo()) return;
    // Update the single in-memory source immediately; NavigationEnd then reconciles it with the URL.
    const precedente = this.periodo();
    this.periodo.set(valore);
    void this.router.navigate([], {
      queryParams: { periodo: valore }, queryParamsHandling: 'merge', replaceUrl: true
    }).then(navigato => {
      if (!navigato && this.periodo() === valore) this.periodo.set(precedente);
    }).catch(() => {
      if (this.periodo() === valore) this.periodo.set(precedente);
    });
  }

  notificaModificaDati(): void {
    this.versioneDati.update(v => v + 1);
  }

  get etichetta(): string {
    const { anno, trimestre } = this.intervallo();
    return `T${trimestre} ${anno}`;
  }

  private sincronizzaDaUrl(): void {
    const daUrl = this.leggiPeriodoDaUrl();
    if (daUrl) this.impostaDaUrl(daUrl);
  }

  private leggiPeriodoDaUrl(): string | null {
    const valore = this.router.parseUrl(this.router.url).queryParams['periodo'];
    return typeof valore === 'string' && /^\d{4}-T[1-4]$/.test(valore) ? valore : null;
  }

  private leggiPeriodoIniziale(): string {
    return this.leggiPeriodoDaUrl() || this.leggiPreferenza() || this.trimestreCorrente();
  }

  private leggiPreferenza(): string | null {
    try {
      const salvato = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
      return salvato && /^\d{4}-T[1-4]$/.test(salvato) ? salvato : null;
    } catch {
      return null;
    }
  }

  private trimestreCorrente(): string {
    const oggi = new Date();
    return `${oggi.getFullYear()}-T${Math.floor(oggi.getMonth() / 3) + 1}`;
  }

  private impostaDaUrl(valore: string): void {
    if (this.periodo() !== valore) this.periodo.set(valore);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(this.storageKey, valore);
    } catch {
      // URL and in-memory state remain authoritative if browser storage is unavailable.
    }
  }

  private iso(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
