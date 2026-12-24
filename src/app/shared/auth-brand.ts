import { Component } from '@angular/core';
import { BRAND } from '../layouts/admin-nav';

/** Pannello di marca condiviso da accesso e registrazione. */
@Component({
  selector: 'app-auth-brand',
  standalone: true,
  template: `
    <div class="wordmark">
      <span class="monogram" aria-hidden="true">{{ brand.monogram }}</span>
      <span class="name">{{ brand.name }}</span>
    </div>
    <div class="pitch">
      <h2>La piattaforma gestionale per il settore automotive</h2>
      <dl>
        <div><dt>Inventario</dt><dd>Stock, giacenza e margini di ogni veicolo.</dd></div>
        <div><dt>Movimenti e permute</dt><dd>Costi e ricavi collegati alla singola vettura.</dd></div>
        <div><dt>Report</dt><dd>Indicatori per decidere su dati aggiornati.</dd></div>
      </dl>
    </div>
    <small>© {{ year }} M&amp;C Auto</small>
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; justify-content: space-between; gap: 40px;
      padding: clamp(32px, 5vw, 72px); background: var(--ink); color: #fff; overflow: hidden;
    }
    .wordmark { display: flex; align-items: center; gap: 14px; }
    .monogram {
      display: grid; place-items: center; width: 44px; height: 44px; border-radius: 8px;
      background: #fff; color: var(--ink); font-size: 22px; font-weight: 800;
    }
    .name { font-size: 18px; font-weight: 800; letter-spacing: 0.06em; }
    .pitch { max-width: 500px; }
    h2 { margin: 0; color: #fff; font-size: clamp(28px, 2.8vw, 40px); font-weight: 500; line-height: 1.25; text-wrap: balance; }
    dl { margin: 40px 0 0; }
    dl div { padding: 18px 0; border-top: 1px solid rgba(255, 255, 255, 0.13); }
    dt { font-size: 15px; font-weight: 700; }
    dd { margin: 4px 0 0; color: #a9b9c1; }
    small { font-size: 13px; color: #8fa2ab; }
    @media (max-width: 900px) {
      :host { padding: max(20px, env(safe-area-inset-top)) 24px 20px; }
      .pitch, small { display: none; }
    }
  `,
})
export class AuthBrandComponent {
  readonly brand = BRAND;
  readonly year = new Date().getFullYear();
}
