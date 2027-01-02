// Navigazione VECTO: ogni voce porta al passo operativo canonico.
export interface NavItem {
  label: string;
  icon: string;
  path: string;
  /** Prefissi aggiuntivi che mantengono attiva la voce per le pagine di dettaglio. */
  also?: string[];
}

export const BRAND = { name: 'VECTO', monogram: 'V' };

/** Disabilita temporaneamente l'accesso UI alla contabilità generale senza rimuoverne codice o API. */
export const CONTABILITA_UI_ABILITATA = false;

export const NAV: { title?: string; items: NavItem[] }[] = [
  { items: [{ label: 'Panoramica', icon: 'dashboard', path: '/admin/dashboard' }] },
  {
    title: 'Operatività',
    items: [
      {
        label: 'Parco auto',
        icon: 'car',
        path: '/admin/inventario',
        also: ['/admin/auto/', '/admin/permute/'],
      },
      { label: 'Vetrina', icon: 'global', path: '/admin/marketing' },
    ],
  },
  {
    title: 'Amministrazione',
    items: [
      { label: 'Documenti', icon: 'file-text', path: '/admin/amministrazione/documenti' },
      { label: 'Atti manuali', icon: 'file-add', path: '/admin/amministrazione/atti-manuali' },
      { label: 'Anagrafiche', icon: 'contacts', path: '/admin/amministrazione/anagrafiche' },
      { label: 'Strumenti avanzati', icon: 'setting', path: '/admin/amministrazione/strumenti-avanzati/reset-documenti' },
    ],
  },
  {
    title: 'Fiscale e IVA',
    items: [
      { label: 'Revisione fatture', icon: 'audit', path: '/admin/fiscale/revisione-fatture' },
      { label: 'Registri IVA', icon: 'read', path: '/admin/fiscale/registri', also: ['/admin/fiscale/registro-margine', '/admin/fiscale/registrazioni'] },
      { label: 'Liquidazione IVA', icon: 'calculator', path: '/admin/fiscale/liquidazione', also: ['/admin/fiscale/anteprima'] },
      { label: 'F24', icon: 'wallet', path: '/admin/fiscale/f24' },
      { label: 'Strumenti avanzati', icon: 'setting', path: '/admin/fiscale/strumenti-avanzati' },
    ],
  },
  {
    title: 'Contabilità',
    items: [
      { label: 'Prima nota', icon: 'book', path: '/admin/contabilita/prima-nota' },
      { label: 'Partitari', icon: 'unordered-list', path: '/admin/contabilita/partitari' },
      { label: 'Bilancio', icon: 'wallet', path: '/admin/contabilita/bilancio' },
      { label: 'Impostazioni contabili', icon: 'setting', path: '/admin/contabilita/impostazioni', also: ['/admin/contabilita/causali', '/admin/contabilita/periodi'] },
    ],
  },
  { title: 'Analisi', items: [{ label: 'Report', icon: 'bar-chart', path: '/admin/report' }] },
  { title: 'Riferimenti', items: [{ label: 'Glossario', icon: 'book', path: '/admin/glossario' }] },
].filter(section => CONTABILITA_UI_ABILITATA || section.title !== 'Contabilità');
