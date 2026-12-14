/**
 * Guardas do transporte HTTP (testáveis sem subir o servidor):
 * porta válida, Origin só da porta efetiva do próprio servidor,
 * Host loopback/configurado e rate-limit por IP com teto rígido.
 * Auditoria quíntupla 14/12/2026, bloco C.
 */

export const HOSTS_LOCAIS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/** PORT válida: inteiro 1..65535, senão null (fail-closed no boot). */
export function portaValida(bruto: string | undefined, padrao = 3000): number | null {
  if (bruto === undefined || bruto.trim() === "") return padrao;
  const n = Number(bruto);
  return Number.isInteger(n) && n >= 1 && n <= 65_535 ? n : null;
}

/**
 * Origin de navegador aceita: host loopback E porta efetiva igual à do
 * servidor. Sem porta explícita vale a padrão do esquema (80/443) —
 * página em http://127.0.0.1 (porta 80) NÃO chama um servidor na 3000.
 */
export function origemLocal(origem: string | undefined, portaServidor: number): boolean {
  if (origem === undefined) return true; // sem Origin: não é navegador
  try {
    const url = new URL(origem);
    if (!HOSTS_LOCAIS.has(url.hostname)) return false;
    const efetiva = url.port === "" ? (url.protocol === "https:" ? 443 : 80) : Number(url.port);
    return efetiva === portaServidor;
  } catch {
    return false;
  }
}

/** Host loopback ou o HOST configurado (nunca 0.0.0.0/:: como nome). */
export function hostPermitido(hostHeader: string | undefined, hostConfigurado: string): boolean {
  if (hostHeader === undefined) return false;
  const host = hostHeader.startsWith("[")
    ? hostHeader.slice(0, hostHeader.indexOf("]") + 1)
    : (hostHeader.split(":")[0] ?? "");
  if (HOSTS_LOCAIS.has(host)) return true;
  return hostConfigurado !== "0.0.0.0" && hostConfigurado !== "::" && host === hostConfigurado;
}

/** Rate-limit por IP com teto rígido de IPs (despeja o mais antigo). */
export function criarLimiteIp(maxPorMinuto: number, maxIps = 1000): (ip: string) => boolean {
  const requisicoes = new Map<string, number[]>();
  return (ip: string): boolean => {
    const agora = Date.now();
    const recentes = (requisicoes.get(ip) ?? []).filter((t) => agora - t < 60_000);
    if (recentes.length >= maxPorMinuto) {
      requisicoes.set(ip, recentes);
      return false;
    }
    recentes.push(agora);
    requisicoes.set(ip, recentes);
    // Teto rígido (14/12, melhoria 8): poda expirados e, persistindo,
    // despeja os IPs mais antigos — o mapa nunca cresce sem limite.
    if (requisicoes.size > maxIps) {
      for (const [chave, tempos] of requisicoes) {
        if (tempos.every((t) => agora - t >= 60_000)) requisicoes.delete(chave);
      }
      while (requisicoes.size > maxIps) {
        const primeira = requisicoes.keys().next().value;
        if (primeira === undefined) break;
        requisicoes.delete(primeira);
      }
    }
    return true;
  };
}
