// Voci di navigazione: per aggiungere un modulo basta una riga qui.
export interface NavItem {
  label: string;
  icon: string;
  path: string;
  /** Altri prefissi di URL che tengono attiva la voce (es. pagine di dettaglio). */
  also?: string[];
}

export const BRAND = { name: 'VECTO', monogram: 'V' };

export const NAV: { title?: string; items: NavItem[] }[] = [
  { items: [{ label: 'Panoramica', icon: 'dashboard', path: '/admin/dashboard' }] },
  {
    title: 'Operatività',
    items: [
      {
        label: 'Parco Auto',
        icon: 'car',
        path: '/admin/inventario',
        also: ['/admin/auto/', '/admin/permute/'],
      },
      { label: 'Pubblicazione Vetrina', icon: 'global', path: '/admin/marketing' },
    ],
  },
  {
    title: 'Amministrazione',
    items: [{ label: 'Documenti e anagrafiche', icon: 'file-text', path: '/admin/amministrazione' }],
  },
  {
    title: 'Contabilità',
    items: [
      { label: 'Piano dei conti e prima nota', icon: 'book', path: '/admin/contabilita' },
      { label: 'IVA e regime del margine', icon: 'file-text', path: '/admin/iva' },
    ],
  },
  { title: 'Analisi', items: [{ label: 'Report', icon: 'bar-chart', path: '/admin/report' }] },
];
