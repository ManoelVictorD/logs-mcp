import { describe, expect, it } from "vitest";
import { redigir } from "../redacao.js";

// ESP-14, teste baseado em lista de verificação (ISTQB CTFL v4.0,
// seção 4.4.3), passada de 2026-12-28. Regra central: nenhuma
// resposta sai com segredo ou dado pessoal legível. Cobertura
// declarada: a lista cobre 7 de 7 itens da regra, sendo senha em
// par chave e valor, token nomeado, CPF formatado, e-mail mascarado,
// cartão em blocos, texto comum preservado e entrada que não é
// texto tratada como segredo. Cada item é um teste executado.
const LISTA = [
  {
    item: "senha em par chave e valor sai escondida",
    verificar: () => {
      const saida = redigir("login falhou senha=minha-senha-de-teste no banco");
      expect(saida).not.toContain("minha-senha-de-teste");
      expect(saida).toContain("[SEGREDO]");
    },
  },
  {
    item: "token nomeado sai escondido mesmo com nome composto",
    verificar: () => {
      const saida = redigir("aws_secret_access_key=valor-de-teste-123");
      expect(saida).not.toContain("valor-de-teste-123");
    },
  },
  {
    item: "CPF formatado sai mascarado",
    verificar: () => {
      const saida = redigir("titular 123.456.789-09 consultou o extrato");
      expect(saida).not.toContain("123.456.789-09");
      expect(saida).toContain("***.***.***-**");
    },
  },
  {
    item: "e-mail sai com o nome mascarado e o domínio visível",
    verificar: () => {
      const saida = redigir("aviso enviado para maria.exemplo@empresa.com.br");
      expect(saida).not.toContain("maria.exemplo@");
      expect(saida).toContain("@empresa.com.br");
    },
  },
  {
    item: "cartão em quatro blocos sai totalmente mascarado",
    verificar: () => {
      const saida = redigir("pagamento 4111 1111 1111 1111 recusado");
      expect(saida).not.toContain("4111");
      expect(saida).toContain("**** **** **** ****");
    },
  },
  {
    item: "texto comum de log continua legível para diagnóstico",
    verificar: () => {
      const linha = "2026-12-28 INFO servico iniciado na porta 8000";
      expect(redigir(linha)).toBe(linha);
    },
  },
  {
    item: "entrada que não é texto é tratada como segredo",
    verificar: () => {
      expect(redigir(undefined as unknown as string)).toBe("[SEGREDO]");
      expect(redigir(42 as unknown as string)).toBe("[SEGREDO]");
    },
  },
];

describe("ESP-14 lista de verificação da redação de log", () => {
  for (const caso of LISTA) {
    it(caso.item, caso.verificar);
  }
  it("a lista executada tem os 7 itens declarados", () => {
    expect(LISTA).toHaveLength(7);
  });
});
