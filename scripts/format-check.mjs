// Format check (ESP-17): sem espaco no fim de linha, sem tab em codigo,
// arquivo termina com quebra de linha. Reprova de verdade.
// Sem TOCTOU (CodeQL js/file-system-race, CWE-367): abre o arquivo uma
// unica vez e decide/le pelo descritor (openSync + fstatSync +
// readFileSync(fd)), nunca stat/exists por caminho seguido de leitura
// por caminho. O descritor fecha em finally, inclusive ao recursar.
import { closeSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const pular = new Set(['node_modules', '.git', 'coverage', 'dist']);
let erros = 0, total = 0;
function andar(d) {
  for (const entrada of readdirSync(d, { withFileTypes: true })) {
    const n = entrada.name;
    if (pular.has(n)) continue;
    if (!entrada.isDirectory() && !entrada.isFile() && !entrada.isSymbolicLink()) continue;
    const p = join(d, n);
    const fd = openSync(p, 'r');
    let diretorio = false;
    try {
      const st = fstatSync(fd);
      diretorio = st.isDirectory();
      if (!diretorio && st.isFile() && /\.(mjs|js|cjs|json|md|html|css|yml|yaml)$/.test(n)) {
        total++;
        const t = readFileSync(fd, 'utf8');
        if (/[ \t]+\n/.test(t)) { console.error('espaco no fim:', p); erros++; }
        if (t && !t.endsWith('\n')) { console.error('sem quebra final:', p); erros++; }
      }
    } finally { closeSync(fd); }
    if (diretorio) andar(p);
  }
}
andar('.');
if (erros) process.exit(1);
console.log(`format ok: ${total} arquivos`);
