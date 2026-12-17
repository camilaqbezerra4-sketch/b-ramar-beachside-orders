// Indicadores do piloto, calculados a partir dos pedidos e do uso do cardápio.
// Funções puras: o servidor chama com os dados do período e devolve o resultado
// pronto para a tela e para a planilha. Os dias seguem o horário de Recife.

export interface PedidoParaIndicador {
  status: string;
  origem: string;
  criado_em: string;
  liberado_em: string | null;
  preparo_em: string | null;
  pronto_em: string | null;
  entregue_em: string | null;
  total: number;
  pago: boolean;
  itens: Array<{ produto_id: string | null; nome_produto: string; quantidade: number }>;
}

export interface EventoParaIndicador {
  sessao: string;
  tipo: string;
  detalhe: string;
  criado_em: string;
}

export interface AvaliacaoParaIndicador {
  quem: string;
  nota: number;
  comentario: string;
  criado_em: string;
}

/** Média e mediana de uma lista de minutos (null quando não há dado). */
export interface Tempo {
  media: number | null;
  mediana: number | null;
  n: number;
}

export interface IndicadoresDoDia {
  /** "2026-12-21" (data em Recife) */
  dia: string;
  pedidosFeitos: number;
  pedidosDoCliente: number;
  pedidosDoGarcom: number;
  concluidos: number;
  cancelados: number;
  expirados: number;
  /** do pedido até a cozinha tocar "Começar a preparar" */
  ateCozinhaComecar: Tempo;
  /** de "Começar a preparar" até entregue na mesa */
  comecouAteEntregar: Tempo;
  /** do pedido até entregue na mesa */
  total: Tempo;
  /** pronto, esperando o garçom levar */
  prontoEsperando: Tempo;
  acessos: number;
  comecaram: number;
  abriramPedido: number;
  enviaram: number;
  /** enviaram / acessos, em % */
  conversao: number | null;
  /** enviaram / comecaram (puseram algo no pedido), em % */
  concluiramOPedido: number | null;
  /** do cardápio aberto até enviar o pedido (só quem enviou) */
  tempoAteEnviar: Tempo;
  pedidosDeAjuda: number;
  errosNoEnvio: number;
  vendido: number;
  /** nota média (1 a 5) que os clientes deram ao pedir pelo celular */
  notaClientes: number | null;
  avaliacoesClientes: number;
  /** nota média (1 a 5) que a equipe deu ao dia com o app */
  notaEquipe: number | null;
  avaliacoesEquipe: number;
}

export interface Indicadores {
  dias: IndicadoresDoDia[];
  periodo: IndicadoresDoDia;
  itens: Array<{ nome: string; quantidade: number; pedidos: number }>;
  erros: Array<{ motivo: string; vezes: number }>;
  comentarios: Array<{ quando: string; quem: string; nota: number; comentario: string }>;
}

const FUSO = "America/Recife";
const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
/** "2026-12-21": a data em Recife de um instante. */
export const diaDe = (iso: string) => formatoDia.format(new Date(iso));

const minutos = (de: string | null, ate: string | null) =>
  de && ate ? (new Date(ate).getTime() - new Date(de).getTime()) / 60000 : null;

function tempo(lista: Array<number | null>): Tempo {
  const v = lista.filter((x): x is number => x != null && x >= 0).sort((a, b) => a - b);
  if (!v.length) return { media: null, mediana: null, n: 0 };
  const meio = Math.floor(v.length / 2);
  const mediana = v.length % 2 ? v[meio]! : (v[meio - 1]! + v[meio]!) / 2;
  const media = v.reduce((s, x) => s + x, 0) / v.length;
  const r = (x: number) => Math.round(x * 10) / 10;
  return { media: r(media), mediana: r(mediana), n: v.length };
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Motivos de erro em português, para a planilha. */
export const MOTIVOS_ERRO: Record<string, string> = {
  indisponivel: "Item acabou enquanto o cliente pedia",
  escolha: "Escolha que acabou ou ficou inválida",
  limite: "Passou do limite da conta da mesa",
  final_desligado: "Pagar no final estava desligado",
  garcom: "Faltou escolher o garçom da caixinha",
  mesa: "Mesa não encontrada",
  barraca: "Estabelecimento fora do ar",
  invalido: "Pedido inválido",
  rede: "Sem internet na hora (o pedido ficou guardado e foi depois)",
  servidor: "Erro no servidor",
};

const mediaNotas = (l: AvaliacaoParaIndicador[]) =>
  l.length ? Math.round((l.reduce((s, a) => s + a.nota, 0) / l.length) * 10) / 10 : null;

function doDia(
  dia: string,
  pedidos: PedidoParaIndicador[],
  eventos: EventoParaIndicador[],
  avaliacoes: AvaliacaoParaIndicador[],
) {
  const deClientes = avaliacoes.filter((a) => a.quem === "cliente");
  const daEquipe = avaliacoes.filter((a) => a.quem === "equipe");
  const sessoes = (tipo: string) =>
    new Set(eventos.filter((e) => e.tipo === tipo).map((e) => e.sessao));
  const abriram = sessoes("abriu");
  const enviaramSes = sessoes("enviou");
  // quem enviou sem ter aberto nesta lista (virou o dia, voltou de outra aba) também conta
  const acessos = new Set([...abriram, ...sessoes("adicionou"), ...enviaramSes]);
  const comecaram = new Set([...sessoes("adicionou"), ...enviaramSes]);

  // do primeiro "abriu" ao primeiro "enviou", por sessão
  const primeiro = (tipo: string) => {
    const m = new Map<string, string>();
    for (const e of eventos)
      if (e.tipo === tipo && (!m.has(e.sessao) || e.criado_em < m.get(e.sessao)!))
        m.set(e.sessao, e.criado_em);
    return m;
  };
  const inicio = primeiro("abriu");
  const envio = primeiro("enviou");

  const r: IndicadoresDoDia = {
    dia,
    pedidosFeitos: pedidos.length,
    pedidosDoCliente: pedidos.filter((p) => p.origem !== "garcom").length,
    pedidosDoGarcom: pedidos.filter((p) => p.origem === "garcom").length,
    concluidos: pedidos.filter((p) => p.status === "entregue").length,
    cancelados: pedidos.filter((p) => p.status === "cancelado").length,
    expirados: pedidos.filter((p) => p.status === "expirado").length,
    ateCozinhaComecar: tempo(pedidos.map((p) => minutos(p.criado_em, p.preparo_em))),
    comecouAteEntregar: tempo(pedidos.map((p) => minutos(p.preparo_em, p.entregue_em))),
    total: tempo(pedidos.map((p) => minutos(p.criado_em, p.entregue_em))),
    prontoEsperando: tempo(pedidos.map((p) => minutos(p.pronto_em, p.entregue_em))),
    acessos: acessos.size,
    comecaram: comecaram.size,
    abriramPedido: sessoes("abriu_pedido").size,
    enviaram: enviaramSes.size,
    conversao: pct(enviaramSes.size, acessos.size),
    concluiramOPedido: pct(enviaramSes.size, comecaram.size),
    tempoAteEnviar: tempo([...envio].map(([s, ate]) => minutos(inicio.get(s) ?? null, ate))),
    pedidosDeAjuda: eventos.filter((e) => e.tipo === "ajuda" || e.tipo === "ajuda_painel").length,
    errosNoEnvio: eventos.filter((e) => e.tipo === "erro").length,
    vendido:
      Math.round(
        pedidos.filter((p) => p.pago || p.status === "entregue").reduce((s, p) => s + p.total, 0) *
          100,
      ) / 100,
    notaClientes: mediaNotas(deClientes),
    avaliacoesClientes: deClientes.length,
    notaEquipe: mediaNotas(daEquipe),
    avaliacoesEquipe: daEquipe.length,
  };
  return r;
}

/** Calcula os indicadores de cada dia do período e do período inteiro. */
export function calcularIndicadores(
  pedidos: PedidoParaIndicador[],
  eventos: EventoParaIndicador[],
  avaliacoes: AvaliacaoParaIndicador[] = [],
): Indicadores {
  const dias = [
    ...new Set([
      ...pedidos.map((p) => diaDe(p.criado_em)),
      ...eventos.map((e) => diaDe(e.criado_em)),
      ...avaliacoes.map((a) => diaDe(a.criado_em)),
    ]),
  ].sort();
  const porDia = dias.map((d) =>
    doDia(
      d,
      pedidos.filter((p) => diaDe(p.criado_em) === d),
      eventos.filter((e) => diaDe(e.criado_em) === d),
      avaliacoes.filter((a) => diaDe(a.criado_em) === d),
    ),
  );

  // itens mais pedidos: pelo item do cardápio (sem as escolhas e a observação)
  const itens = new Map<string, { nome: string; quantidade: number; pedidos: number }>();
  for (const p of pedidos) {
    if (p.status === "cancelado" || p.status === "expirado") continue;
    for (const i of p.itens) {
      const nome = i.nome_produto.split(" (")[0]!.split(" · Obs:")[0]!.trim();
      const chave = i.produto_id || nome;
      const a = itens.get(chave) ?? { nome, quantidade: 0, pedidos: 0 };
      a.quantidade += i.quantidade;
      a.pedidos += 1;
      itens.set(chave, a);
    }
  }

  const erros = new Map<string, number>();
  for (const e of eventos)
    if (e.tipo === "erro") {
      const m = MOTIVOS_ERRO[e.detalhe] ?? (e.detalhe || "Outro");
      erros.set(m, (erros.get(m) ?? 0) + 1);
    }

  return {
    dias: porDia,
    periodo: doDia("período", pedidos, eventos, avaliacoes),
    itens: [...itens.values()].sort((a, b) => b.quantidade - a.quantidade),
    erros: [...erros]
      .map(([motivo, vezes]) => ({ motivo, vezes }))
      .sort((a, b) => b.vezes - a.vezes),
    comentarios: avaliacoes
      .map((a) => ({ quando: a.criado_em, quem: a.quem, nota: a.nota, comentario: a.comentario }))
      .sort((a, b) => b.quando.localeCompare(a.quando)),
  };
}
