import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const versionFile = readFileSync('src/environments/api-contract-version.ts', 'utf8');
const version = versionFile.match(/API_CONTRACT_VERSION\\s*=\\s*'([^']+)'/)?.[1];
if (!version || version !== '2026-12-27.23') throw new Error('Versione canonica frontend assente o inattesa');
const environments = ['environment.ts', 'environment.prod.ts', 'environment.pages.ts'];
for (const name of environments) {
  const source = readFileSync(join('src/environments', name), 'utf8');
  if (!source.includes("import { API_CONTRACT_VERSION } from './api-contract-version'") || !source.includes('apiContractVersion: API_CONTRACT_VERSION')) {
    throw new Error(name + ' non usa la versione canonica condivisa');
  }
}
const roots = ['src/app'];
const files = [];
function walk(dir) { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\\.ts$/.test(name) && !/\\.spec\\.ts$/.test(name)) files.push(path); } }
for (const root of roots) walk(root);
const literal = /2026-\\d{2}-\\d{2}\\.\\d+/;
const offenders = files.filter(path => literal.test(readFileSync(path, 'utf8')));
if (offenders.length) throw new Error('Versioni API hardcoded nel frontend: ' + offenders.join(', '));
console.log('Frontend API contract ' + version + ': configurazioni e sorgenti coerenti.');
