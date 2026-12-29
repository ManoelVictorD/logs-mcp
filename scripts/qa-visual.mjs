// qa-visual.mjs — QA visual real (fechamento total 17/12/2026, A84/A85/
// A92-A96): screenshot nos 3 viewports (desktop 1440, tablet 768, mobile
// 390) com zero overflow horizontal, axe-core reprovando violação
// critical/serious, console-zero (console + pageerror + requestfailed
// reprovando qualquer ocorrência), regressão visual contra baseline
// versionada (desktop 1440, diff por pixel) e estados da UI exercitados
// no navegador: carregando (loading/skeleton com aria-busy enquanto o
// dado/bundle não chega), vazio (empty: nenhum resultado, com próxima
// ação) e erro (error/falha com recuperação). Configuração por repo em
// scripts/qa-visual.json; --update-baseline só com revisão visual.
// Ferramentas reais e fixadas no lockfile: playwright-core, axe-core, pngjs.
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(raiz, "scripts", "qa-visual.json"), "utf8"));
const requireTools = createRequire(join(raiz, cfg.toolsDir || ".", "package.json"));
const { chromium } = requireTools("playwright-core");
const { PNG } = requireTools("pngjs");
const base = cfg.base || "/";
const dir = join(raiz, cfg.dir);
const entry = cfg.entry || "index.html";
const baselinePath = join(raiz, cfg.baseline || "tests/visual/baseline-1440.png");
const VIEWPORTS = [
  { nome: "desktop", width: 1440, height: 900 },
  { nome: "tablet", width: 768, height: 1024 },
  { nome: "mobile", width: 390, height: 844 },
];

if (!existsSync(join(dir, entry))) {
  console.error(`ERRO: ${dir}/${entry} não existe (rode o build antes).`);
  process.exit(2);
}
const tipos = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".csv": "text/csv", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".wasm": "application/wasm" };
const servidor = createServer((req, res) => {
  let caminho = decodeURIComponent((req.url || "/").split("?")[0]);
  if (base !== "/" && caminho.startsWith(base)) caminho = "/" + caminho.slice(base.length);
  if (caminho === "/") caminho = "/" + entry;
  // API simulada determinística para painéis que buscam /api/* (cfg.api):
  // respostas fixas declaradas na configuração, sem servidor real.
  if (cfg.api && Object.prototype.hasOwnProperty.call(cfg.api, caminho)) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(cfg.api[caminho]));
    return;
  }
  const arquivo = normalize(join(dir, caminho));
  let dados = null;
  if (arquivo.startsWith(dir)) {
    let fd;
    try {
      fd = openSync(arquivo, "r");
      if (fstatSync(fd).isFile()) dados = readFileSync(fd);
    } catch { dados = null; } finally {
      if (fd !== undefined) closeSync(fd);
    }
  }
  if (dados === null) {
    if (extname(caminho) && extname(caminho) !== ".html") { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(readFileSync(join(dir, entry)));
    return;
  }
  res.writeHead(200, { "content-type": tipos[extname(arquivo)] ?? "application/octet-stream" });
  res.end(dados);
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${servidor.address().port}${base}`;

function findChrome() {
  for (const env of ["CHROME_PATH", "CHROMIUM_EXECUTABLE"]) {
    if (process.env[env] && existsSync(process.env[env])) return process.env[env];
  }
  const cache = join(homedir(), ".cache", "ms-playwright");
  try {
    for (const e of readdirSync(cache).sort().reverse()) {
      for (const rel of ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux/chrome", "chrome-linux64/chrome"]) {
        const p = join(cache, e, rel);
        if (existsSync(p)) return p;
      }
    }
  } catch { /* cache ausente */ }
  for (const name of ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"]) {
    try {
      const found = execSync(`command -v ${name}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (found) return found;
    } catch { /* próximo */ }
  }
  return null;
}
const executablePath = findChrome();
if (!executablePath) { console.error("ERRO: nenhum Chrome/Chromium encontrado."); servidor.close(); process.exit(2); }
const axeSource = readFileSync(join(raiz, cfg.toolsDir || ".", "node_modules", "axe-core", "axe.min.js"), "utf8");
const browser = await chromium.launch({
  executablePath,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--hide-scrollbars", "--font-render-hinting=none", "--disable-lcd-text", "--force-device-scale-factor=1"],
});

let falhas = 0;
function reprova(msg) { console.error(`FALHA: ${msg}`); falhas += 1; }

function escutaConsole(page, rotulo, ignorar = []) {
  const msgs = [];
  page.on("console", (m) => {
    const texto = m.text();
    // Ruído do driver GL em renderização por software (screenshot de
    // canvas WebGL): não é mensagem da aplicação. Qualquer outro
    // warning/error da aplicação continua reprovando (console-zero).
    if (/GL Driver Message.*GPU stall due to ReadPixels/.test(texto)) return;
    msgs.push(`console.${m.type()}: ${texto}`);
  });
  page.on("pageerror", (e) => msgs.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => msgs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ""}`));
  return () => {
    const reais = msgs.filter((m) => !ignorar.some((padrao) => m.includes(padrao)));
    for (const m of reais) reprova(`console-zero (${rotulo}): ${m}`);
    if (!reais.length) console.log(`console-zero (${rotulo}): limpo`);
  };
}

async function abrePagina(viewport) {
  const contexto = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", bypassCSP: true });
  return contexto.newPage();
}

async function esperaChave(page) {
  await page.waitForFunction(
    (texto) => document.body && document.body.textContent.includes(texto),
    cfg.keyText, { timeout: 60000 },
  );
  await page.waitForTimeout(cfg.settleMs ?? 700);
}

async function estabiliza(page) {
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}html{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}" }).catch((erro) => console.warn("[qa-visual] estilo de estabilizacao nao aplicado:", erro.message));
  await page.evaluate(() => document.fonts.ready).catch((erro) => console.warn("[qa-visual] espera das fontes falhou:", erro.message));
  await page.waitForTimeout(200);
}

async function rodaAxe(page, rotulo) {
  await page.evaluate(axeSource);
  const violacoes = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, alvos: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  });
  const graves = violacoes.filter((v) => v.impact === "serious" || v.impact === "critical");
  const teto = cfg.axeMaxGraves ?? 0;
  console.log(`axe (${rotulo}): violações=${violacoes.length} graves=${graves.length} (teto ${teto})`);
  for (const v of violacoes) console.log(`  [${v.impact}] ${v.id} (${v.nodes} nós) ${v.alvos.join(" | ")}`);
  if (graves.length > teto) reprova(`axe graves ${graves.length} acima do teto ${teto} (${rotulo})`);
}

function comparaBaseline(shot) {
  if (process.argv.includes("--update-baseline")) {
    mkdirSync(dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, shot);
    console.log(`visual-regression: baseline atualizada ${baselinePath} (${shot.length} bytes)`);
    return;
  }
  const expected = PNG.sync.read(readFileSync(baselinePath));
  const actual = PNG.sync.read(shot);
  if (expected.width !== actual.width || expected.height !== actual.height) {
    reprova(`visual-regression: dimensões ${actual.width}x${actual.height} != baseline ${expected.width}x${expected.height}`);
    return;
  }
  let diff = 0;
  for (let i = 0; i < expected.data.length; i += 4) {
    if (Math.abs(expected.data[i] - actual.data[i]) > 16 || Math.abs(expected.data[i + 1] - actual.data[i + 1]) > 16 || Math.abs(expected.data[i + 2] - actual.data[i + 2]) > 16) diff++;
  }
  const ratio = diff / (expected.width * expected.height);
  const teto = cfg.maxDiffRatio ?? 0.045;
  console.log(`visual-regression: diff ${(ratio * 100).toFixed(3)}% (máx ${(teto * 100).toFixed(1)}%)`);
  if (ratio > teto) {
    // Screenshot real ao lado da baseline: o CI publica como artefato para
    // revisão humana antes de qualquer atualização de baseline.
    const atual = baselinePath.replace(/baseline-1440\.png$/, "actual-1440.png");
    writeFileSync(atual, shot);
    reprova("visual-regression: diff acima do teto");
  }
}

async function executaPassos(page, passos = []) {
  for (const passo of passos) {
    if (passo.fill) await page.locator(passo.fill).first().fill(passo.value ?? "");
    else if (passo.type) await page.locator(passo.type).first().pressSequentially(passo.value ?? "");
    else if (passo.click) await page.locator(passo.click).first().click();
    else if (passo.clickText) await page.getByRole("button", { name: passo.clickText }).first().click();
    else if (passo.select) await page.locator(passo.select).first().selectOption(passo.value);
    else if (passo.check) await page.locator(passo.check).first().check();
    else if (passo.press) await page.keyboard.press(passo.press);
    else if (passo.waitMs) await page.waitForTimeout(passo.waitMs);
    else if (passo.waitText) await page.waitForFunction((t) => document.body.textContent.includes(t), passo.waitText, { timeout: 10000 });
    else if (passo.evaluate) await page.evaluate(`(${passo.evaluate})()`);
    else if (passo.upload) await page.locator(passo.upload).first().setInputFiles({ name: passo.name || "arquivo.csv", mimeType: passo.mimeType || "text/csv", buffer: Buffer.from(passo.content || "") });
    else throw new Error(`passo desconhecido: ${JSON.stringify(passo)}`);
  }
}

async function assertTextoVisivel(page, texto, rotulo) {
  // Esperar o texto aparecer (montagem/recuperação assíncrona) até 10 s.
  await page.waitForFunction((t) => document.body && document.body.innerText.includes(t), texto, { timeout: 10000 }).catch((erro) => console.warn(`[qa-visual] texto do estado ${rotulo} nao apareceu na espera:`, erro.message));
  const ok = await page.evaluate((t) => {
    const els = [...document.querySelectorAll("body *")];
    return els.some((el) => el.children.length === 0 && el.textContent.includes(t)
      && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
  }, texto).catch(() => false);
  // texto pode estar em elemento com filhos (ex.: <p><strong>erro</strong> ...)
  const okAmplo = ok || await page.evaluate((t) => document.body.innerText.includes(t), texto);
  if (!okAmplo) reprova(`estado ${rotulo}: texto esperado não visível: "${texto}"`);
  else console.log(`estado ${rotulo}: "${texto}" visível`);
}

try {
  // ---- 3 viewports: screenshot + overflow + axe + console-zero ----
  for (const vp of VIEWPORTS) {
    const page = await abrePagina(vp);
    const confereConsole = escutaConsole(page, vp.nome);
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await esperaChave(page);
    await estabiliza(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`screenshot ${vp.nome} ${vp.width}x${vp.height}: overflow=${overflow}px`);
    if (overflow > (cfg.overflowMaxPx ?? 1)) reprova(`overflow horizontal ${overflow}px no viewport ${vp.nome}`);
    const shot = await page.screenshot({ type: "png", animations: "disabled" });
    const png = PNG.sync.read(shot);
    if (png.width !== vp.width) reprova(`screenshot ${vp.nome}: largura ${png.width} != ${vp.width}`);
    const cores = new Set();
    for (let i = 0; i < png.data.length; i += 4 * 997) cores.add(png.data.readUInt32BE(i));
    if (cores.size < 8) reprova(`screenshot ${vp.nome}: imagem aparentemente em branco (${cores.size} cores amostradas)`);
    if (process.env.QA_SHOTS_DIR) {
      mkdirSync(process.env.QA_SHOTS_DIR, { recursive: true });
      writeFileSync(join(process.env.QA_SHOTS_DIR, `${vp.nome}-${vp.width}.png`), shot);
    }
    await rodaAxe(page, vp.nome);
    if (vp.nome === "desktop") comparaBaseline(shot);
    confereConsole();
    await page.context().close();
  }

  // ---- estados: carregando / vazio / erro ----
  const estados = cfg.estados || {};
  if (estados.carregando && estados.carregando.steps) {
    const page = await abrePagina(VIEWPORTS[0]);
    const confereConsole = escutaConsole(page, "carregando");
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await esperaChave(page);
    await executaPassos(page, estados.carregando.steps);
    const seletor = estados.carregando.selector || "[data-estado='carregando']";
    try {
      await page.waitForSelector(seletor, { state: "visible", timeout: 3000 });
      console.log("estado carregando (loading): visível durante o processamento");
    } catch { reprova("estado carregando (loading) não apareceu durante o processamento"); }
    await page.waitForSelector(seletor, { state: "hidden", timeout: 5000 }).catch(() => reprova("estado carregando não saiu após processar"));
    confereConsole();
    await page.context().close();
  } else if (estados.carregando) {
    const page = await abrePagina(VIEWPORTS[0]);
    const confereConsole = escutaConsole(page, "carregando");
    let liberar;
    const trava = new Promise((r) => { liberar = r; });
    await page.route(estados.carregando.delay, async (route) => { await trava; await route.continue(); });
    const navegacao = page.goto(url, { waitUntil: "commit", timeout: 30000 });
    const seletor = estados.carregando.selector || "[data-estado='carregando']";
    try {
      await page.waitForSelector(seletor, { state: "visible", timeout: 10000 });
      const ariaBusy = await page.evaluate((s) => {
        const el = document.querySelector(s);
        return el ? (el.getAttribute("aria-busy") === "true" || el.closest("[aria-busy='true']") !== null || el.getAttribute("role") === "status") : false;
      }, seletor);
      console.log(`estado carregando (loading): visível durante a espera, aria-busy/status=${ariaBusy}`);
      if (!ariaBusy) reprova("estado carregando sem aria-busy/role=status");
    } catch {
      reprova("estado carregando (loading) não apareceu enquanto o recurso estava retido");
    }
    liberar();
    await navegacao;
    await esperaChave(page);
    // O skeleton sai quando a aplicação monta; esperar de verdade (até 15 s)
    // em vez de checar no instante em que o texto-chave aparece no título.
    await page.waitForFunction((s) => {
      const el = document.querySelector(s);
      return !el || el.getClientRects().length === 0 || getComputedStyle(el).display === "none" || el.hidden;
    }, seletor, { timeout: 15000 }).catch((erro) => console.warn("[qa-visual] espera do elemento sumir falhou:", erro.message));
    const sumiu = await page.evaluate((s) => {
      const el = document.querySelector(s);
      return !el || el.getClientRects().length === 0 || getComputedStyle(el).display === "none" || el.hidden;
    }, seletor);
    if (!sumiu) reprova("estado carregando continuou visível depois do carregamento");
    else console.log("estado carregando: saiu após carregar");
    confereConsole();
    await page.context().close();
  }
  if (estados.vazio) {
    const page = await abrePagina(VIEWPORTS[0]);
    const confereConsole = escutaConsole(page, "vazio");
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await esperaChave(page);
    await executaPassos(page, estados.vazio.steps);
    await page.waitForTimeout(400);
    await assertTextoVisivel(page, estados.vazio.assertText, "vazio (empty)");
    confereConsole();
    await page.context().close();
  }
  if (estados.erro) {
    const page = await abrePagina(VIEWPORTS[0]);
    const ignorar = estados.erro.abort ? ["ERR_FAILED", "Failed to load resource", "requestfailed"] : [];
    const confereConsole = escutaConsole(page, "erro", ignorar);
    if (estados.erro.abort) await page.route(estados.erro.abort, (route) => route.abort());
    if (estados.erro.initScript) {
      const script = estados.erro.initScript.trim();
      await page.addInitScript(script.startsWith("()") ? `(${script})()` : script);
    }
    await page.goto(url, { waitUntil: "load", timeout: 30000 }).catch((erro) => console.warn("[qa-visual] navegacao falhou, seguindo para a leitura da tela:", erro.message));
    await page.waitForTimeout(cfg.settleMs ?? 700);
    if (estados.erro.steps) await executaPassos(page, estados.erro.steps);
    await page.waitForTimeout(400);
    await assertTextoVisivel(page, estados.erro.assertText, "erro (error/falha)");
    if (estados.erro.recoverySteps) {
      if (estados.erro.abort) await page.unroute(estados.erro.abort);
      await executaPassos(page, estados.erro.recoverySteps);
      await page.waitForTimeout(600);
      if (estados.erro.assertAfterText) await assertTextoVisivel(page, estados.erro.assertAfterText, "erro recuperado");
    }
    confereConsole();
    await page.context().close();
  }
} finally {
  await browser.close();
  servidor.close();
}
if (falhas > 0) { console.error(`QA VISUAL NÃO PASSA: ${falhas} falha(s).`); process.exit(1); }
console.log("OK: qa-visual — 3 viewports, axe, console-zero, baseline e estados carregando/vazio/erro.");
