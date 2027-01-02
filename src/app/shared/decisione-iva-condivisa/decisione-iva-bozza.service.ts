import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DecisioneIvaBozzaService {
  private prefisso = 'vecto-iva-draft-';

  salva(chiave: string, bozza: unknown): void {
    if (typeof localStorage === 'undefined' || !chiave.trim()) return;
    localStorage.setItem(this.prefisso + chiave, JSON.stringify(bozza));
  }

  carica<T>(chiave: string): T | null {
    if (typeof localStorage === 'undefined' || !chiave.trim()) return null;
    try {
      return JSON.parse(localStorage.getItem(this.prefisso + chiave) || 'null') as T | null;
    } catch {
      return null;
    }
  }

  elimina(chiave: string): void {
    if (typeof localStorage !== 'undefined' && chiave.trim()) localStorage.removeItem(this.prefisso + chiave);
  }
}
