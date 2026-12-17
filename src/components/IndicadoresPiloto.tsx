// Indicadores do piloto: o que o app mede sozinho (tempos, pedidos, uso do
// cardápio, erros) e a planilha diária com as colunas para anotar à mão.
import { useState } from "react";
import { useDados, useIndicadores, type IndicadoresPiloto } from "@/lib/store";
import { baixarXlsx, type Celula } from "@/lib/planilha";
import { IconeBaixar } from "@/components/Icones";
import type { IndicadoresDoDia, Tempo } from "@/lib/indicadores";

const PERIODOS: Array<[number, string]> = [
  [1, "Hoje"],
  [7, "7 dias"],
  [30, "30 dias"],
];

const min = (t: Tempo) => (t.mediana == null ? "—" : `${String(t.mediana).replace(".", ",")} min`);
const pct = (v: number | null) => (v == null ? "—" : `${String(v).replace(".", ",")}%`);
const dataBr = (dia: string) => dia.split("-").reverse().join("/");
const nota = (v: number | null) => (v == null ? "—" : String(v).replace(".", ","));

export function IndicadoresPilotoTela() {
  const { barraca } = useDados();
  const [dias, setDias] = useState(1);
  const { dados, carregando, erro } = useIndicadores(dias);
  const p = dados?.periodo;

  return (
    <div className="grid gap-[18px]">
      <p className="-mt-1 text-sm text-muted-foreground">
        O que o app mede sozinho durante o piloto. Os tempos usam a mediana: um pedido esquecido não
        distorce o número.
      </p>
      <div className="flex rounded-full bg-card p-1" role="tablist">
        {PERIODOS.map(([d, rotulo]) => (
          <button
            key={d}
            role="tab"
            aria-selected={dias === d}
            onClick={() => setDias(d)}
            className={`flex h-11 flex-1 items-center justify-center rounded-full text-[15px] ${
              dias === d ? "bg-espuma font-semibold text-mar-texto" : "text-muted-foreground"
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {erro && (
        <p className="text-destructive">
          Não deu para carregar. Confira a internet e tente de novo.
        </p>
      )}
      {carregando && <p className="text-muted-foreground">Carregando…</p>}

      {p && dados && (
        <>
          <Bloco titulo="Pedidos">
            <Numero rotulo="Feitos" valor={String(p.pedidosFeitos)} />
            <Numero rotulo="Entregues" valor={String(p.concluidos)} />
            <Numero rotulo="Cancelados" valor={String(p.cancelados)} />
            <Numero rotulo="Pix não pago (expirou)" valor={String(p.expirados)} />
          </Bloco>

          <Bloco titulo="Tempos (mediana)">
            <Numero rotulo="Do pedido até a cozinha começar" valor={min(p.ateCozinhaComecar)} />
            <Numero rotulo="Da cozinha começar até entregar" valor={min(p.comecouAteEntregar)} />
            <Numero rotulo="Total, do pedido até a mesa" valor={min(p.total)} destaque />
            <Numero rotulo="Pronto, esperando o garçom" valor={min(p.prontoEsperando)} />
          </Bloco>

          <Bloco titulo="Uso do cardápio">
            <Numero rotulo="Acessos (visitas)" valor={String(p.acessos)} />
            <Numero rotulo="Puseram algo no pedido" valor={String(p.comecaram)} />
            <Numero rotulo="Enviaram o pedido" valor={String(p.enviaram)} />
            <Numero rotulo="Conversão (enviaram ÷ acessos)" valor={pct(p.conversao)} destaque />
            <Numero rotulo="Começaram e concluíram o pedido" valor={pct(p.concluiramOPedido)} />
            <Numero rotulo="Tempo até enviar (mediana)" valor={min(p.tempoAteEnviar)} />
            <Numero rotulo="Pedidos de ajuda no app" valor={String(p.pedidosDeAjuda)} />
            <Numero rotulo="Erros ao enviar" valor={String(p.errosNoEnvio)} />
          </Bloco>

          <Bloco titulo="Avaliações no app (1 a 5)">
            <Numero
              rotulo={`Clientes (${p.avaliacoesClientes} ${p.avaliacoesClientes === 1 ? "resposta" : "respostas"})`}
              valor={nota(p.notaClientes)}
              destaque
            />
            <Numero
              rotulo={`Equipe (${p.avaliacoesEquipe} ${p.avaliacoesEquipe === 1 ? "resposta" : "respostas"})`}
              valor={nota(p.notaEquipe)}
            />
          </Bloco>

          {dados.comentarios.some((c) => c.comentario) && (
            <section className="grid gap-2">
              <h2 className="text-lg">O que disseram</h2>
              <ul className="card-praia px-4 py-1">
                {dados.comentarios
                  .filter((c) => c.comentario)
                  .slice(0, 8)
                  .map((c) => (
                    <li key={c.quando} className="border-b border-border py-2.5 last:border-0">
                      <p>“{c.comentario}”</p>
                      <p className="text-[13px] text-muted-foreground">
                        {c.quem === "equipe" ? "Equipe" : "Cliente"} · nota {c.nota} ·{" "}
                        {new Date(c.quando).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          {dados.itens.length > 0 && (
            <section className="grid gap-2">
              <h2 className="text-lg">Itens mais pedidos</h2>
              <ol className="card-praia px-4 py-1">
                {dados.itens.slice(0, 8).map((i, n) => (
                  <li
                    key={i.nome}
                    className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0"
                  >
                    <span>
                      <span className="mr-2 text-muted-foreground">{n + 1}.</span>
                      {i.nome}
                    </span>
                    <span className="font-semibold tabular-nums">{i.quantidade}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {dados.erros.length > 0 && (
            <section className="grid gap-2">
              <h2 className="text-lg">Erros ao enviar</h2>
              <ul className="card-praia px-4 py-1">
                {dados.erros.map((e) => (
                  <li
                    key={e.motivo}
                    className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0"
                  >
                    <span>{e.motivo}</span>
                    <span className="font-semibold tabular-nums">{e.vezes}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button
            onClick={() => baixarPlanilha(dados, dias, barraca.nome, barraca.slug)}
            className="btn-base h-[52px] w-full bg-espuma text-mar-texto"
          >
            <IconeBaixar width={18} height={18} />
            Baixar planilha diária do piloto
          </button>
          <p className="-mt-2 text-[13px] text-muted-foreground">
            Uma linha por dia, com o que o app mediu e colunas em branco para anotar no local
            (dúvidas, objeções, facilidade de uso, travas). Abre no Excel e no Google Planilhas.
          </p>
        </>
      )}
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-lg">{titulo}</h2>
      <div className="card-praia px-4 py-1">{children}</div>
    </section>
  );
}

function Numero({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0">
      <span className={destaque ? "font-semibold" : ""}>{rotulo}</span>
      <span
        className={`whitespace-nowrap tabular-nums ${destaque ? "font-display text-xl font-semibold" : "font-semibold"}`}
      >
        {valor}
      </span>
    </div>
  );
}

// ---------- planilha ----------

const COLUNAS_APP: Array<[string, (d: IndicadoresDoDia) => Celula]> = [
  ["Pedidos feitos", (d) => d.pedidosFeitos],
  ["Pelo cliente (QR Code)", (d) => d.pedidosDoCliente],
  ["Lançados pela equipe", (d) => d.pedidosDoGarcom],
  ["Entregues (concluídos)", (d) => d.concluidos],
  ["Cancelados", (d) => d.cancelados],
  ["Pix não pago (expirou)", (d) => d.expirados],
  ["Pedido → cozinha começar (min)", (d) => d.ateCozinhaComecar.mediana],
  ["Cozinha começar → entregar (min)", (d) => d.comecouAteEntregar.mediana],
  ["Total do pedido (min)", (d) => d.total.mediana],
  ["Pronto esperando garçom (min)", (d) => d.prontoEsperando.mediana],
  ["Acessos ao cardápio", (d) => d.acessos],
  ["Puseram algo no pedido", (d) => d.comecaram],
  ["Enviaram o pedido", (d) => d.enviaram],
  ["Conversão (%)", (d) => d.conversao],
  ["Começaram x concluíram (%)", (d) => d.concluiramOPedido],
  ["Tempo até enviar (min)", (d) => d.tempoAteEnviar.mediana],
  ["Pedidos de ajuda no app", (d) => d.pedidosDeAjuda],
  ["Erros ao enviar", (d) => d.errosNoEnvio],
  ["Vendido (R$)", (d) => d.vendido],
  ["Nota dos clientes no app (1 a 5)", (d) => d.notaClientes],
  ["Avaliações de clientes", (d) => d.avaliacoesClientes],
  ["Nota da equipe no app (1 a 5)", (d) => d.notaEquipe],
];

const COLUNAS_ANOTAR = [
  "Erros de pedido (anotados no local)",
  "Dúvidas no local (quantas vezes pediram ajuda)",
  "Resistência / objeções do cliente",
  "Facilidade de uso, dono (conversa no fim do dia)",
  "Ganho percebido (agilidade, controle)",
  "Principais travas",
  "Observações",
];

const COMO_LER: Array<[string, string, string, string]> = [
  [
    "Operacional",
    "Tempo do pedido até a cozinha dar check",
    "Pedido → cozinha começar",
    "App: do pedido enviado até a cozinha tocar “Começar a preparar”. No Pix, inclui a espera do pagamento ser confirmado.",
  ],
  [
    "Operacional",
    "Tempo do check até a entrega",
    "Cozinha começar → entregar",
    "App: de “Começar a preparar” até “Levou pra mesa”.",
  ],
  [
    "Operacional",
    "Tempo total do pedido",
    "Total do pedido",
    "App: do pedido enviado até “Levou pra mesa”.",
  ],
  [
    "Operacional",
    "(extra)",
    "Pronto esperando garçom",
    "App: de “Ficou pronto” até “Levou pra mesa”. Mostra se o gargalo é a cozinha ou a entrega.",
  ],
  [
    "Operacional",
    "Pedidos concluídos",
    "Entregues (concluídos)",
    "App: pedidos que chegaram em “Levou pra mesa”.",
  ],
  [
    "Operacional",
    "Pedidos iniciados x concluídos",
    "Começaram x concluíram (%)",
    "App: visitas que puseram algo no pedido e chegaram a enviar.",
  ],
  [
    "Operacional",
    "Erros de pedido",
    "Erros ao enviar + Erros de pedido (anotados)",
    "App: pedidos que não entraram (item acabou, sem internet, limite da conta…). Anotar à mão os erros vistos no local (item trocado, mesa errada).",
  ],
  [
    "Operacional",
    "Pedidos cancelados",
    "Cancelados / Pix não pago",
    "App: cancelados pela equipe e Pix que expirou sem pagamento (10 minutos).",
  ],
  [
    "Uso",
    "Cliques na tela inicial",
    "Acessos ao cardápio",
    "App: visitas ao cardápio da mesa (cada aba do celular conta uma vez).",
  ],
  [
    "Uso",
    "Tempo na tela de pedido",
    "Tempo até enviar",
    "App: do cardápio aberto até o pedido enviado (só de quem enviou).",
  ],
  [
    "Uso",
    "Dúvidas do usuário",
    "Pedidos de ajuda no app + Dúvidas no local",
    "App: toques no WhatsApp de suporte e perguntas abertas na Ajuda do painel. Anotar as dúvidas feitas pessoalmente.",
  ],
  [
    "Uso",
    "Itens mais pedidos",
    "Aba “Itens mais pedidos”",
    "App: ranking do período. Preencher a posição de antes do app para comparar.",
  ],
  [
    "Uso",
    "Conversão (extra)",
    "Conversão (%)",
    "App: visitas que enviaram pedido ÷ visitas ao cardápio.",
  ],
  [
    "Comercial",
    "Resistência do cliente ao uso",
    "Resistência / objeções",
    "Anotar no local: o que disseram para não usar.",
  ],
  [
    "Feedback",
    "Facilidade de uso",
    "Nota dos clientes / da equipe no app",
    "App: depois de enviar o pedido, o cliente dá uma nota de 1 a 5 (uma vez por dia por celular). A equipe dá a nota do dia no Caixa, a partir do meio-dia. Os comentários ficam na aba “Comentários”.",
  ],
  [
    "Feedback",
    "Ganho percebido",
    "Ganho percebido",
    "Anotar: o dono sentiu mais agilidade ou controle?",
  ],
  [
    "Feedback",
    "Principais travas",
    "Principais travas + aba “Comentários”",
    "Anotar os problemas relatados no dia. Os comentários escritos no app já vêm na aba “Comentários”.",
  ],
];

function baixarPlanilha(dados: IndicadoresPiloto, dias: number, nome: string, slug: string) {
  const cabecalho = ["Data", ...COLUNAS_APP.map((c) => c[0]), ...COLUNAS_ANOTAR];
  const linha = (d: IndicadoresDoDia, rotulo: string): Celula[] => [
    rotulo,
    ...COLUNAS_APP.map(([, f]) => f(d)),
    ...COLUNAS_ANOTAR.map(() => ""),
  ];
  const diario: Celula[][] = [
    cabecalho,
    ...dados.dias.map((d) => linha(d, dataBr(d.dia))),
    linha(dados.periodo, dias === 1 ? "Total de hoje" : `Total (${dias} dias)`),
  ];
  const itens: Celula[][] = [
    ["Posição", "Item", "Quantidade", "Em quantos pedidos", "Posição antes do app (anotar)"],
    ...dados.itens.map((i, n) => [n + 1, i.nome, i.quantidade, i.pedidos, ""]),
  ];
  const erros: Celula[][] = [["Motivo", "Vezes"], ...dados.erros.map((e) => [e.motivo, e.vezes])];
  const comentarios: Celula[][] = [
    ["Data", "Hora", "Quem", "Nota (1 a 5)", "Comentário"],
    ...dados.comentarios.map((c) => {
      const d = new Date(c.quando);
      return [
        d.toLocaleDateString("pt-BR"),
        d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        c.quem === "equipe" ? "Equipe" : "Cliente",
        c.nota,
        c.comentario,
      ];
    }),
  ];
  const comoLer: Celula[][] = [
    ["Categoria", "Indicador sugerido", "Coluna na aba Diário", "Como é medido"],
    ...COMO_LER,
    [],
    ["", "", "", `${nome} · gerado em ${new Date().toLocaleString("pt-BR")}`],
  ];
  const hoje = new Date().toISOString().slice(0, 10);
  baixarXlsx(`piloto-${slug}-${hoje}`, [
    {
      nome: "Diário",
      linhas: diario,
      larguras: [14, ...COLUNAS_APP.map(() => 16), ...COLUNAS_ANOTAR.map(() => 26)],
    },
    { nome: "Itens mais pedidos", linhas: itens, larguras: [9, 32, 12, 18, 28] },
    { nome: "Comentários", linhas: comentarios, larguras: [12, 8, 10, 12, 80] },
    { nome: "Erros ao enviar", linhas: erros, larguras: [52, 8] },
    { nome: "Como ler", linhas: comoLer, larguras: [12, 38, 36, 80] },
  ]);
}
