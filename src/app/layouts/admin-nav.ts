// Navigazione VECTO: percorso ordinario separato dagli strumenti di manutenzione.
export interface NavItem { label: string; icon: string; path: string; also?: string[]; }
export const BRAND = { name: 'VECTO', monogram: 'V' };
export const CONTABILITA_UI_ABILITATA = false;
export const NAV: { title?: string; items: NavItem[] }[] = [
  { items: [{ label: 'Panoramica', icon: 'dashboard', path: '/admin/dashboard' }] },
  { title: 'Operatività', items: [
    { label: 'Parco auto', icon: 'car', path: '/admin/inventario', also: ['/admin/auto/', '/admin/permute/'] },
    { label: 'Vetrina', icon: 'global', path: '/admin/marketing' },
  ]},
  { title: 'Amministrazione', items: [
    { label: 'Documenti da controllare', icon: 'file-text', path: '/admin/amministrazione/documenti' },
    { label: 'Archivio documenti', icon: 'file-text', path: '/admin/amministrazione/archivio' },
    { label: 'Anagrafiche', icon: 'contacts', path: '/admin/amministrazione/anagrafiche' },
  ]},
  { title: 'Fiscale e IVA', items: [
    { label: 'Da classificare', icon: 'audit', path: '/admin/fiscale/da-classificare' },
    { label: 'Registri', icon: 'read', path: '/admin/fiscale/registri', also: ['/admin/fiscale/registro-margine', '/admin/fiscale/registrazioni'] },
    { label: 'Liquidazione', icon: 'calculator', path: '/admin/fiscale/liquidazione', also: ['/admin/fiscale/anteprima'] },
    { label: 'F24', icon: 'wallet', path: '/admin/fiscale/f24' },
  ]},
  { title: 'Strumenti tecnici', items: [
    { label: 'Manutenzione coda e audit', icon: 'setting', path: '/admin/amministrazione/documenti?strumenti=coda' },
    { label: 'Reset documenti', icon: 'setting', path: '/admin/amministrazione/strumenti-avanzati/reset-documenti' },
    { label: 'Configurazioni IVA', icon: 'setting', path: '/admin/fiscale/strumenti-avanzati' },
  ]},
  { title: 'Analisi', items: [{ label: 'Report', icon: 'bar-chart', path: '/admin/report' }] },
  { title: 'Riferimenti', items: [{ label: 'Glossario', icon: 'book', path: '/admin/glossario' }] },
].filter(section => CONTABILITA_UI_ABILITATA || section.title !== 'Contabilità');
