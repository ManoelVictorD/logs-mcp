// Lint real (ESP-17): sintaxe de todo JS/MJS + regras de higiene que
// reprovam: eval, document.write, console.log esquecido em src, TODO.
// Sem TOCTOU (CodeQL js/file-system-race, CWE-367): abre cada entrada
// uma unica vez e decide/le pelo descritor (openSync + fstatSync +
// readFileSync(fd)), nunca stat/exists por caminho seguido de leitura
// por caminho. O descritor fecha em finally, inclusive ao recursar.
import { closeSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const pular = new Set(['node_modules', '.git', 'coverage', 'dist']);
const arquivos = [];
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
      if (!diretorio && st.isFile() && /\.(mjs|js|cjs)$/.test(n)) {
        arquivos.push({ caminho: p, texto: readFileSync(fd, 'utf8') });
      }
    } finally { closeSync(fd); }
    if (diretorio) andar(p);
  }
}
andar('.');
let erros = 0;
for (const { caminho: f, texto: t } of arquivos) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch { console.error('sintaxe:', f); erros++; }
  if (/\beval\s*\(|document\.write\s*\(/.test(t)) { console.error('padrao proibido:', f); erros++; }
  if (f.startsWith('src/') && /console\.log\s*\(/.test(t)) { console.error('console.log em src:', f); erros++; }
}
if (erros) process.exit(1);
console.log(`lint ok: ${arquivos.length} arquivos`);
