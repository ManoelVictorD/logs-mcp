/**
 * Log mínimo da casa: só o nome da tool e o status.
 *
 * Argumentos NUNCA vão para o log — eles podem conter trechos de log
 * da aplicação, que podem conter segredos. Escreve em `stderr` porque
 * `stdout` é o fio do transporte stdio.
 */
export function logTool(tool: string, status: "ok" | "erro"): void {
  console.error(`[logs-mcp] tool=${tool} status=${status}`);
}
