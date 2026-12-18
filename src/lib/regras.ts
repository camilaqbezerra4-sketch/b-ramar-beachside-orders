// Preço Claro: regras da casa combinadas antes do pedido (o que o Procon cobra
// na orla: tudo o que é cobrado tem de estar no cardápio e ser avisado antes).

export interface Regras {
  /** o gestor revisou e ligou: só então o cliente vê o cartão "preço combinado" */
  ativo: boolean;
  /** consumo mínimo por mesa em R$ (0 = não tem) */
  consumo_minimo: number;
  /** aviso livre da casa, ex.: "Cooler próprio: taxa de R$ 20" */
  aviso: string;
  /** telefone ou canal do Procon mostrado no cardápio (vazio = não mostra) */
  contato_procon: string;
}

export const REGRAS_VAZIAS: Regras = {
  ativo: false,
  consumo_minimo: 0,
  aviso: "",
  contato_procon: "",
};

/** Limpa e limita o que vier do navegador ou do banco. */
export function sanitizarRegras(bruto: unknown): Regras {
  const r = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const n = Math.round(Number(r["consumo_minimo"]) * 100) / 100;
  return {
    ativo: r["ativo"] === true,
    consumo_minimo: Number.isFinite(n) && n > 0 && n <= 10000 ? n : 0,
    aviso: String(r["aviso"] ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200),
    contato_procon: String(r["contato_procon"] ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60),
  };
}

/** Categoria do cardápio para o que é cobrado pelo uso do espaço (opcional para o cliente). */
export const CATEGORIA_ALUGUEL = "Cadeira e guarda-sol";

/** A categoria é de aluguel/uso (cadeira, guarda-sol, cooler, mesa)? */
export const ehAluguel = (categoria: string) =>
  /cadeira|guarda-?sol|aluguel|cooler|espregui/i.test(categoria);
