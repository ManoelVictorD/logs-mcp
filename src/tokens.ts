/**
 * Tokens de identidade do logs-mcp (A92): papel quente, verde de terminal
 * contido e laranja de alerta; tipografia do sistema nos textos e mono nos
 * dados de log. Fonte única consumida pelo relatório HTML gerado (demo.ts)
 * — mudar aqui muda a identidade inteira, sem hex solto no template.
 */
export const TOKENS_CSS = `:root {
    --papel: #F4F1EA; --cartao: #fffdf8; --tinta: #1f2937; --suave: #4b5563;
    --verde: #047857; --alerta: #C2410C; --linha: #d8d2c4; --linha-suave: #e5e0d3;
    --codigo: #ece7d9; --raio: 10px;
    --fonte: system-ui, sans-serif; --fonte-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  }`;
