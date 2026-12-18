import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { AppHeader } from "@/components/AppHeader";
import { Folha } from "@/components/Folha";
import { Avaliacao } from "@/components/Avaliacao";
import { IndicadoresPilotoTela } from "@/components/IndicadoresPiloto";
import {
  IconeBaixar,
  IconeCartao,
  IconeDinheiro,
  IconeGrafico,
  IconeGuardaSol,
  IconeMais,
  IconeMenos as IconeMenosAjuda,
  IconeMenu,
  IconeOk,
  IconePanela,
  IconePix,
  IconeQr,
  IconeRelogio,
  IconeSom,
  IconeTrocar,
} from "@/components/Icones";
import { AbaCardapio, AbaEquipe } from "@/components/GestaoBarraca";
import { RegrasDaCasa } from "@/components/RegrasDaCasa";
import { TelaPin } from "@/components/PortaoPin";
import { ItensParaLancar, NomeComObs, useCarrinho } from "@/components/Escolhas";
import { gruposDaMesa, anterioresDeHoje, abreGrupo, resumoDaMesa } from "@/lib/mesas";
import { gerarCodigoPix } from "@/lib/pix";
import {
  abrirConta,
  alternarQrCodeMesa,
  atualizarStatus,
  avisoDoPedido,
  confirmarPagamento,
  criarPedido,
  encerrarPedido,
  fecharConta,
  formatarReal,
  liberarMesa,
  trocarMesa,
  recusarConta,
  registrarServico,
  registrarUso,
  diaLocal,
  enviarAvaliacao,
  jaRespondeu,
  marcarRespondido,
  sairDoPainel,
  useDados,
  useHistorico,
} from "@/lib/store";
import { liberadoParaCozinha, type Pedido } from "@/lib/types";

export const Route = createFileRoute("/$slug/painel")({
  head: () => ({
    meta: [
      { title: "Painel da Barraca — BóraMar" },
      {
        name: "description",
        content: "Caixa, cozinha, cardápio, equipe, mesas e resultados do dia da barraca.",
      },
      { property: "og:title", content: "Painel da Barraca — BóraMar" },
      {
        property: "og:description",
        content: "Acompanhe pedidos, faturamento e caixinha por garçom.",
      },
    ],
  }),
  component: PainelPage,
});

/** Áreas da barra de baixo; Cardápio, Equipe, Histórico e Ajuda ficam em "Mais". */
type Aba = "caixa" | "cozinha" | "mesas" | "resultados" | "mais";
type AbaMais = "cardapio" | "regras" | "equipe" | "historico" | "ajuda";

const MINUTO = 60000;
const JANELA_RODADA = 5 * MINUTO;
const LIMITE_PRONTO = 5 * MINUTO;

// ---- Som (precisa de um toque do usuário para o navegador liberar) ----
let ctxAudio: AudioContext | null = null;

function liberarAudio() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctxAudio = ctxAudio ?? new Ctx();
    if (ctxAudio.state === "suspended") ctxAudio.resume();
    return true;
  } catch {
    return false;
  }
}

function tocarSino() {
  const ctx = ctxAudio;
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.62);
  } catch {
    /* som é opcional */
  }
}

// PIN do painel: componente e utilidades em @/components/PortaoPin

// ---- Rodadas da cozinha ----
interface Rodada {
  chave: string;
  mesaId: string;
  numeroMesa: number | string;
  pedidos: Pedido[];
  emPreparo: Pedido[];
  prontos: Pedido[];
  aguardando: Pedido[]; // pagos ainda não iniciados
  numero: number;
}

const instantePago = (p: Pedido) => new Date(p.pago_em ?? p.criado_em).getTime();

const ATIVOS: Pedido["status"][] = ["pago", "em_preparo", "pronto"];

function agruparRodadas(lista: Pedido[]): Pedido[][] {
  const ordenada = [...lista].sort((a, b) => instantePago(a) - instantePago(b));
  const grupos: Pedido[][] = [];
  for (const p of ordenada) {
    const g = grupos[grupos.length - 1];
    const ultimo = g?.[g.length - 1];
    const aberta = g?.some((x) => x.status === "em_preparo" || x.status === "pronto");
    if (g && ultimo && (aberta || instantePago(p) - instantePago(ultimo) <= JANELA_RODADA)) {
      g.push(p);
    } else {
      grupos.push([p]);
    }
  }
  return grupos;
}

const horaCurta = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function minutosDesde(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / MINUTO));
}

function PainelPage() {
  const { slug } = Route.useParams();
  const dados = useDados(slug);
  const { barraca, mesas, garcons, produtos, pedidos, liberacoes, servicos } = dados;
  const [aba, setAba] = useState<Aba>("caixa");
  const [mais, setMais] = useState<AbaMais>("cardapio");
  // avaliação do dia pela equipe: uma vez por dia neste aparelho, a partir do meio-dia
  const chaveDia = `boramar:avaliou-equipe:${slug}:${diaLocal()}`;
  const [avaliarDia, setAvaliarDia] = useState(false);
  useEffect(() => {
    if (new Date().getHours() >= 12 && !jaRespondeu(chaveDia)) setAvaliarDia(true);
  }, [chaveDia]);
  const [lancando, setLancando] = useState(false);
  const [fechando, setFechando] = useState<string | null>(null);
  const [somAtivo, setSomAtivo] = useState(false);
  const [alertas, setAlertas] = useState<string[]>([]);
  const [, forcarRelogio] = useState(0);
  const pagosConhecidos = useRef<string[] | null>(null);
  const prontoDesde = useRef<Record<string, number>>({});

  // som: qualquer toque na tela já libera (o navegador exige um toque)
  useEffect(() => {
    if (somAtivo) return;
    const ligar = () => {
      if (liberarAudio()) setSomAtivo(true);
    };
    window.addEventListener("pointerdown", ligar, { once: true });
    return () => window.removeEventListener("pointerdown", ligar);
  }, [somAtivo]);

  // relógio para os tempos de espera e a expiração automática
  useEffect(() => {
    const t = setInterval(() => forcarRelogio((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);

  // volta ao topo ao trocar de área
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [aba]);

  const pendentesCaixa = useMemo(
    () =>
      pedidos
        .filter((p) => !p.pago && p.status === "novo")
        // quem avisou que pagou (precisa conferir) sobe; depois, o mais antigo
        .sort((a, b) => {
          const avisouA = a.fechamento_solicitado_em ? 0 : 1;
          const avisouB = b.fechamento_solicitado_em ? 0 : 1;
          return avisouA - avisouB || a.criado_em.localeCompare(b.criado_em);
        }),
    [pedidos],
  );

  // pedido aguardando Pix há mais de 10 minutos expira sozinho: quem faz
  // isso agora é o servidor, a cada carga do painel e a cada consulta do cliente

  // contas abertas e serviço a receber, mesa por mesa
  const resumos = useMemo(
    () =>
      [...mesas]
        .sort((a, b) => a.numero - b.numero)
        .map((mesa) => ({
          mesa,
          ...resumoDaMesa(pedidos, liberacoes, servicos, mesa.id, barraca.servico_percentual),
        })),
    [mesas, pedidos, liberacoes, servicos, barraca.servico_percentual],
  );
  const contasAbertas = resumos.filter((r) => r.emAberto > 0);
  const servicosAReceber = resumos.filter((r) => r.emAberto === 0 && r.servicoPendente > 0);

  // entrou item para preparar (pago ou na conta) → alerta da cozinha
  useEffect(() => {
    const ids = pedidos
      .filter((p) => liberadoParaCozinha(p) && ATIVOS.includes(p.status))
      .map((p) => p.id);
    if (pagosConhecidos.current === null) {
      pagosConhecidos.current = ids;
      return;
    }
    const chegaram = ids.filter((id) => !pagosConhecidos.current!.includes(id));
    pagosConhecidos.current = ids;
    if (chegaram.length) {
      tocarSino();
      setAlertas((a) => [...new Set([...a, ...chegaram])]);
    }
  }, [pedidos]);

  useEffect(() => {
    if (alertas.length === 0) return;
    const t = setInterval(() => tocarSino(), 30000);
    return () => clearInterval(t);
  }, [alertas.length]);

  const nomeMesa = (id: string) => mesas.find((m) => m.id === id)?.numero ?? "?";
  const nomeGarcom = (id: string | null) => garcons.find((g) => g.id === id)?.nome ?? "—";

  const rodadas = useMemo<Rodada[]>(() => {
    const hoje = new Date().toDateString();
    const saida: Rodada[] = [];
    for (const mesa of mesas) {
      const daMesa = pedidos.filter((p) => p.mesa_id === mesa.id && liberadoParaCozinha(p));
      const entreguesHoje = daMesa.filter(
        (p) =>
          p.status === "entregue" && new Date(p.pago_em ?? p.criado_em).toDateString() === hoje,
      );
      const jaFechadas = agruparRodadas(entreguesHoje).length;
      const ativos = daMesa.filter((p) => ATIVOS.includes(p.status));
      agruparRodadas(ativos).forEach((grupo, i) => {
        saida.push({
          chave: grupo[0]!.id,
          mesaId: mesa.id,
          numeroMesa: mesa.numero,
          pedidos: grupo,
          emPreparo: grupo.filter((p) => p.status === "em_preparo"),
          prontos: grupo.filter((p) => p.status === "pronto"),
          aguardando: grupo.filter((p) => p.status === "pago"),
          numero: jaFechadas + i + 1,
        });
      });
    }
    return saida;
  }, [mesas, pedidos]);

  // marca desde quando cada card está pronto (para o tempo de espera)
  useEffect(() => {
    const agora = Date.now();
    const mapa = prontoDesde.current;
    for (const r of rodadas) {
      const pronto = r.prontos.length > 0 && r.emPreparo.length === 0;
      if (pronto && !mapa[r.chave]) mapa[r.chave] = agora;
      if (!pronto && mapa[r.chave]) delete mapa[r.chave];
    }
  }, [rodadas]);

  // fila da cozinha: prontos em cima (o garçom precisa levar), depois em preparo,
  // depois o que ainda não começou; em cada grupo, o mais antigo primeiro
  const estaPronta = (r: Rodada) => r.prontos.length > 0 && r.emPreparo.length === 0;
  const etapa = (r: Rodada) => (estaPronta(r) ? 0 : r.emPreparo.length ? 1 : 2);
  const fila = [...rodadas].sort(
    (a, b) =>
      etapa(a) - etapa(b) ||
      Math.min(...a.pedidos.map(instantePago)) - Math.min(...b.pedidos.map(instantePago)),
  );
  const aPreparar = rodadas.filter((r) => etapa(r) === 2).length;

  if (!dados.pronto) {
    return (
      <div className="min-h-screen">
        <AppHeader linha2="Painel" />
        <p className="mx-auto max-w-3xl px-4 pt-8 text-xl font-semibold">Carregando os pedidos…</p>
      </div>
    );
  }

  if (!dados.existe) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <p className="mx-auto max-w-3xl px-4 pt-8 text-xl font-semibold">Barraca não encontrada.</p>
      </div>
    );
  }

  if (!dados.liberado) {
    return <TelaPin slug={slug} titulo="Painel da Barraca" subtitulo="Painel" />;
  }

  const abas: Array<{ id: Aba; rotulo: string; icone: ReactNode; contador: number }> = [
    { id: "caixa", rotulo: "Caixa", icone: <IconeDinheiro />, contador: pendentesCaixa.length },
    { id: "cozinha", rotulo: "Cozinha", icone: <IconePanela />, contador: aPreparar },
    { id: "mesas", rotulo: "Mesas", icone: <IconeGuardaSol />, contador: 0 },
    { id: "resultados", rotulo: "Resultados", icone: <IconeGrafico />, contador: 0 },
    { id: "mais", rotulo: "Mais", icone: <IconeMenu />, contador: 0 },
  ];

  const cardRodada = (r: Rodada) => (
    <CardRodada
      key={r.chave}
      rodada={r}
      garcomDe={nomeGarcom}
      alertas={alertas}
      grupoNovo={abreGrupo(r.pedidos[0]!, pedidos, liberacoes)}
      prontoDesde={prontoDesde.current[r.chave]}
      aoTocar={() => setAlertas((a) => a.filter((id) => !r.pedidos.some((p) => p.id === id)))}
    />
  );

  return (
    <div className="min-h-screen pb-28">
      <AppHeader
        titulo={barraca.nome}
        linha2="Painel"
        acao={
          <button
            onClick={() => void sairDoPainel(slug)}
            className="h-11 px-3.5 text-sm font-semibold text-muted-foreground"
          >
            Sair
          </button>
        }
      />

      <main className="mx-auto max-w-3xl px-4 pt-5">
        {aba === "caixa" && (
          <div className="grid gap-[22px]">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[30px] leading-tight">Caixa</h1>
              <button
                onClick={() => setLancando(true)}
                className="btn-base shadow-[0_6px_16px_rgba(255,138,61,.32)] bg-accent text-accent-foreground"
              >
                <IconeMais width={18} height={18} />
                Lançar pedido
              </button>
            </div>

            {avaliarDia && (
              <Avaliacao
                pergunta="Como está sendo usar o BóraMar hoje?"
                dicaComentario="O que travou ou o que ajudou? (opcional)"
                aoEnviar={(nota, comentario) => enviarAvaliacao(slug, "equipe", nota, comentario)}
                aoDispensar={() => {
                  marcarRespondido(chaveDia);
                  setAvaliarDia(false);
                }}
              />
            )}

            <section className="grid gap-2.5">
              <div>
                <h2 className="text-lg">Aguardando pagamento</h2>
                <p className="text-sm text-muted-foreground">
                  {pendentesCaixa.length
                    ? `${pendentesCaixa.length} pedido(s). Depois de 10 minutos o pedido expira sozinho.`
                    : "Nada pendente agora."}
                </p>
              </div>
              {pendentesCaixa.map((p) => (
                <article key={p.id} className="card-praia surge grid gap-2.5 p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="flex-1 text-2xl leading-none">Mesa {nomeMesa(p.mesa_id)}</h3>
                    {!p.na_conta && abreGrupo(p, pedidos, liberacoes) && <SeloGrupoNovo />}
                    <span className="font-display text-xl font-semibold">
                      {formatarReal(p.total)}
                    </span>
                  </div>
                  {p.na_conta ? (
                    <p className="flex items-center gap-1.5 text-[15px] font-semibold text-sol-texto">
                      <IconeRelogio width={18} height={18} />
                      Quer abrir conta · paga no final
                    </p>
                  ) : p.forma_pagamento === "cartao" ? (
                    <p className="flex items-center gap-1.5 text-[15px] font-semibold text-cartao-texto">
                      <IconeCartao width={18} height={18} />
                      Cartão: levar a maquininha
                    </p>
                  ) : p.fechamento_solicitado_em ? (
                    <p className="flex items-center gap-1.5 text-[15px] font-semibold text-pix-texto">
                      <IconePix width={18} height={18} />
                      Diz que pagou no Pix · confira
                    </p>
                  ) : (
                    <p className="flex items-center gap-1.5 text-[15px] text-muted-foreground">
                      <IconePix width={18} height={18} />
                      Pix · esperando o cliente pagar
                    </p>
                  )}
                  <ul className="text-base">
                    {p.itens.map((i) => (
                      <li key={i.id}>
                        {i.quantidade}× <NomeComObs nome={i.nome_produto} />
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm text-muted-foreground">
                    há {minutosDesde(p.criado_em)} min · Garçom: {nomeGarcom(p.garcom_id)}
                  </p>
                  <div className="flex gap-2">
                    {p.na_conta ? (
                      <>
                        <button
                          onClick={() => abrirConta(p.id)}
                          className="btn-base h-[52px] flex-1 bg-success text-success-foreground"
                        >
                          Abrir conta
                        </button>
                        <button
                          onClick={() => recusarConta(p.id)}
                          className="btn-base h-[52px] bg-perigo-claro px-4 text-destructive"
                        >
                          Recusar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => confirmarPagamento(p.id)}
                          className="btn-base h-[52px] flex-1 bg-success text-success-foreground"
                        >
                          {p.forma_pagamento === "cartao"
                            ? "Recebi no cartão"
                            : "Confirmar pagamento"}
                        </button>
                        <button
                          onClick={() => encerrarPedido(p.id, "cancelado")}
                          className="btn-base h-[52px] bg-perigo-claro px-4 text-destructive"
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </section>

            {contasAbertas.length > 0 && (
              <section className="grid gap-2.5">
                <div>
                  <h2 className="text-lg">Contas abertas</h2>
                  <p className="text-sm text-muted-foreground">
                    Mesas que vão pagar no final. De olho na saída.
                  </p>
                </div>
                {contasAbertas.map((c) => (
                  <article key={c.mesa.id} className="card-praia grid gap-2.5 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-2xl leading-none">Mesa {c.mesa.numero}</h3>
                      <span className="font-display text-xl font-semibold">
                        {formatarReal(c.emAberto)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      na conta desde {c.contaDesde ? horaCurta(c.contaDesde) : "—"}
                      {c.servicoPendente > 0 ? ` · serviço ${formatarReal(c.servicoPendente)}` : ""}
                    </p>
                    {c.fechamentoSolicitado && (
                      <p className="flex items-center gap-1.5 text-[15px] font-semibold text-pix-texto">
                        <IconePix width={18} height={18} />
                        Avisou que pagou no Pix · confira no banco
                      </p>
                    )}
                    <button
                      onClick={() => setFechando(c.mesa.id)}
                      className="btn-base h-[52px] bg-espuma text-mar-texto"
                    >
                      Fechar conta
                    </button>
                  </article>
                ))}
              </section>
            )}

            {servicosAReceber.length > 0 && (
              <section className="grid gap-2.5">
                <div>
                  <h2 className="text-lg">Serviço a receber</h2>
                  <p className="text-sm text-muted-foreground">
                    Mesas que já pagaram o consumo e ainda não deixaram o serviço.
                  </p>
                </div>
                {servicosAReceber.map((c) => (
                  <article key={c.mesa.id} className="card-praia flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl leading-tight">Mesa {c.mesa.numero}</h3>
                      <p className="text-sm text-muted-foreground">
                        consumo {formatarReal(c.consumo)} · serviço{" "}
                        <strong className="text-foreground">
                          {formatarReal(c.servicoPendente)}
                        </strong>
                      </p>
                    </div>
                    <button
                      onClick={() => setFechando(c.mesa.id)}
                      className="btn-base bg-sol-claro text-sol-texto"
                    >
                      Cobrar
                    </button>
                  </article>
                ))}
              </section>
            )}
          </div>
        )}

        {aba === "cozinha" && (
          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[30px] leading-tight">Cozinha</h1>
              <span className="text-sm text-muted-foreground">
                {aPreparar ? `${aPreparar} a preparar` : "Só o que já pode sair"}
              </span>
            </div>
            {!somAtivo && (
              <div className="flex items-center gap-2.5 rounded-[20px] bg-sol-claro py-2 pl-4 pr-2 text-sol-texto">
                <p className="flex-1 text-[15px] font-semibold">
                  Som desligado: pedido novo chega sem aviso.
                </p>
                <button
                  onClick={() => {
                    if (liberarAudio()) {
                      tocarSino();
                      setSomAtivo(true);
                    }
                  }}
                  className="btn-base whitespace-nowrap bg-card px-4"
                >
                  <IconeSom width={18} height={18} />
                  Ativar som
                </button>
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">{fila.map(cardRodada)}</div>
            {rodadas.length === 0 && (
              <p className="py-12 text-center text-muted-foreground">
                Tudo entregue. Bora descansar um minutinho.
              </p>
            )}
          </div>
        )}

        {aba === "mesas" && <AbaMesas slug={slug} aoFecharConta={setFechando} />}
        {aba === "resultados" && <AbaResultados />}

        {aba === "mais" && (
          <div className="grid gap-4">
            <h1 className="text-[30px] leading-tight">Mais</h1>
            <Segmentos
              valor={mais}
              aoMudar={setMais}
              opcoes={[
                ["cardapio", "Cardápio"],
                ["regras", "Preço Claro"],
                ["equipe", "Equipe"],
                ["historico", "Histórico"],
                ["ajuda", "Ajuda"],
              ]}
            />
            <div>
              {mais === "cardapio" && <AbaCardapio produtos={produtos} />}
              {mais === "regras" && (
                <RegrasDaCasa
                  slug={slug}
                  regras={barraca.regras}
                  servicoPercentual={barraca.servico_percentual}
                  produtos={produtos}
                />
              )}
              {mais === "equipe" && <AbaEquipe />}
              {mais === "historico" && <AbaHistorico />}
              {mais === "ajuda" && <AbaAjuda whatsapp={barraca.whatsapp_suporte} slug={slug} />}
            </div>
          </div>
        )}
      </main>

      <nav
        aria-label="Áreas do painel"
        className="fixed inset-x-3 bottom-3 z-40 mx-auto flex h-[68px] max-w-[560px] items-center gap-0.5 rounded-full bg-white/90 p-1.5 shadow-[0_10px_30px_rgba(18,59,82,.14)] backdrop-blur-md"
      >
        {abas.map((a) =>
          aba === a.id ? (
            <button
              key={a.id}
              aria-current="page"
              className="flex h-14 flex-[2] items-center justify-center gap-1.5 rounded-full bg-espuma text-sm font-semibold text-mar-texto"
            >
              {a.icone}
              {a.rotulo}
            </button>
          ) : (
            <button
              key={a.id}
              onClick={() => setAba(a.id)}
              aria-label={a.contador ? `${a.rotulo} (${a.contador})` : a.rotulo}
              className="relative flex h-14 flex-1 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              {a.icone}
              {a.contador > 0 && (
                <span className="surge absolute left-1/2 top-1.5 ml-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] font-semibold text-accent-foreground">
                  {a.contador}
                </span>
              )}
            </button>
          ),
        )}
      </nav>

      {lancando && <LancarPedido aoFechar={() => setLancando(false)} />}
      {fechando && <FecharMesa mesaId={fechando} aoFechar={() => setFechando(null)} />}
    </div>
  );
}

/** Controle de segmentos em pílula (Hoje | 7 dias…, Cardápio | Equipe…). */
function Segmentos<T extends string>({
  valor,
  aoMudar,
  opcoes,
}: {
  valor: T;
  aoMudar: (v: T) => void;
  opcoes: Array<[T, string]>;
}) {
  return (
    <div className="flex overflow-x-auto rounded-full bg-card p-1" role="tablist">
      {opcoes.map(([id, rotulo]) => (
        <button
          key={id}
          role="tab"
          aria-selected={valor === id}
          onClick={() => aoMudar(id)}
          className={`flex h-11 flex-1 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 text-[15px] ${
            valor === id ? "bg-espuma font-semibold text-mar-texto" : "text-muted-foreground"
          }`}
        >
          {rotulo}
        </button>
      ))}
    </div>
  );
}

function SeloGrupoNovo() {
  return (
    <span className="rounded-full bg-sol-claro px-2.5 py-1 text-[13px] font-semibold text-sol-texto">
      grupo novo
    </span>
  );
}

function CardRodada({
  rodada,
  garcomDe,
  alertas,
  grupoNovo,
  prontoDesde,
  aoTocar,
}: {
  rodada: Rodada;
  garcomDe: (id: string | null) => string;
  alertas: string[];
  grupoNovo: boolean;
  prontoDesde: number | undefined;
  aoTocar: () => void;
}) {
  const emAlerta = rodada.pedidos.filter((p) => alertas.includes(p.id));
  const aberta = rodada.emPreparo.length > 0 || rodada.prontos.length > 0;
  const novos = aberta ? rodada.aguardando : [];
  const pronta = rodada.prontos.length > 0 && rodada.emPreparo.length === 0;
  const esperaPronto = prontoDesde ? Math.floor((Date.now() - prontoDesde) / MINUTO) : 0;
  const atrasado = pronta && prontoDesde ? Date.now() - prontoDesde > LIMITE_PRONTO : false;
  const desde = Math.min(...rodada.pedidos.map(instantePago));

  const somar = (lista: Pedido[]) => {
    const mapa = new Map<string, { nome: string; qtd: number }>();
    for (const p of lista)
      for (const i of p.itens) {
        const atual = mapa.get(i.nome_produto) ?? {
          nome: i.nome_produto,
          qtd: 0,
        };
        atual.qtd += i.quantidade;
        mapa.set(i.nome_produto, atual);
      }
    return [...mapa.values()];
  };

  const itens = somar(rodada.pedidos);
  const itensNovos = somar(novos);
  const total = rodada.pedidos.reduce((s, p) => s + p.total, 0);
  const garcom = garcomDe(
    [...rodada.pedidos].reverse().find((p) => p.garcom_id)?.garcom_id ?? null,
  );
  const naConta = rodada.pedidos.some((p) => p.na_conta && !p.pago);

  async function iniciarPreparo() {
    for (const p of rodada.aguardando) await atualizarStatus(p.id, "em_preparo");
  }
  async function marcarPronto() {
    for (const p of rodada.emPreparo) await atualizarStatus(p.id, "pronto");
  }
  async function entregar() {
    for (const p of rodada.prontos) await atualizarStatus(p.id, "entregue");
    for (const p of rodada.aguardando) await atualizarStatus(p.id, "em_preparo");
  }

  return (
    <article
      onClick={aoTocar}
      className={`card-praia grid gap-2.5 p-4 ${
        emAlerta.length || atrasado ? "destaque-novo ring-2 ring-accent" : ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 whitespace-nowrap text-2xl leading-none">Mesa {rodada.numeroMesa}</h2>
        {grupoNovo && <SeloGrupoNovo />}
        {rodada.numero > 1 && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-[13px] font-semibold">
            {rodada.numero}ª rodada
          </span>
        )}
        {pronta ? (
          <span className="flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-[13px] font-semibold text-success-foreground">
            <IconeOk width={14} height={14} />
            Pronto
          </span>
        ) : rodada.emPreparo.length ? (
          <span className="rounded-full bg-espuma px-2.5 py-1 text-[13px] font-semibold text-mar-texto">
            Em preparo
          </span>
        ) : (
          <span className="rounded-full bg-sol-claro px-2.5 py-1 text-[13px] font-semibold text-sol-texto">
            A preparar
          </span>
        )}
      </div>

      {pronta && (
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-destructive">
          <IconeRelogio width={18} height={18} />
          Esperando o garçom há {esperaPronto} min
          {atrasado ? " — passou de 5 minutos!" : ""}
        </p>
      )}

      {emAlerta.length > 0 && novos.length > 0 && (
        <div className="rounded-2xl bg-sol-claro p-3 text-sol-texto">
          <p className="font-semibold">Chegou mais coisa pra esta mesa</p>
          <p>{itensNovos.map((i) => `${i.qtd}× ${i.nome}`).join(", ")}</p>
        </div>
      )}

      <ul className="grid gap-1 text-[17px]">
        {itens.map((i) => (
          <li key={i.nome}>
            {i.qtd}× <NomeComObs nome={i.nome} />
          </li>
        ))}
      </ul>

      <p className="text-sm text-muted-foreground">
        há {Math.max(0, Math.floor((Date.now() - desde) / MINUTO))} min · {formatarReal(total)} ·{" "}
        {naConta ? "na conta" : "pago"} · {garcom}
      </p>

      {rodada.aguardando.length > 0 && (
        <button
          onClick={() => void iniciarPreparo()}
          className="btn-base h-[52px] w-full bg-espuma text-mar-texto"
        >
          Começar a preparar
        </button>
      )}
      {rodada.emPreparo.length > 0 && (
        <button
          onClick={() => void marcarPronto()}
          className="btn-base h-[52px] w-full bg-accent text-accent-foreground"
        >
          Ficou pronto? Toque aqui
        </button>
      )}
      {rodada.prontos.length > 0 && (
        <button
          onClick={() => void entregar()}
          className="btn-base h-[52px] w-full bg-pix-claro text-pix-texto"
        >
          Levou pra mesa? Toque aqui
        </button>
      )}
    </article>
  );
}

function AbaMesas({
  slug,
  aoFecharConta,
}: {
  slug: string;
  aoFecharConta: (mesaId: string) => void;
}) {
  const { barraca, mesas, pedidos, liberacoes, servicos } = useDados();
  const [aberta, setAberta] = useState<string | null>(null);

  const ordenadas = [...mesas].sort((a, b) => a.numero - b.numero);
  const ocupadaDe = (id: string) => gruposDaMesa(pedidos, liberacoes, id).atual.pedidos.length > 0;
  const nOcupadas = ordenadas.filter((m) => ocupadaDe(m.id)).length;

  return (
    <div className="grid gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[30px] leading-tight">Mesas</h1>
        <Link
          to="/$slug/qrcodes"
          params={{ slug }}
          className="btn-base bg-espuma px-4 text-mar-texto"
        >
          <IconeQr width={18} height={18} />
          Gerar QR Codes
        </Link>
      </div>
      <p className="-mt-1.5 text-sm text-muted-foreground">
        {nOcupadas} ocupada(s) · {ordenadas.length - nOcupadas} livre(s). Toque numa mesa.
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {ordenadas.map((m) => {
          const { atual } = gruposDaMesa(pedidos, liberacoes, m.id);
          const ocupada = atual.pedidos.length > 0;
          const conta = resumoDaMesa(
            pedidos,
            liberacoes,
            servicos,
            m.id,
            barraca.servico_percentual,
          );
          return ocupada ? (
            <button
              key={m.id}
              onClick={() => setAberta(m.id)}
              className="flex min-h-[108px] flex-col justify-between rounded-3xl bg-card p-3.5 text-left shadow-[inset_0_0_0_2px_#0b7fab,0_8px_24px_rgba(18,59,82,.06)]"
            >
              <span className="flex items-center justify-between">
                <span className="font-display text-[22px] font-semibold leading-none">
                  Mesa {m.numero}
                </span>
                <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold">{formatarReal(atual.total)}</span>
                <span className="text-[13px] text-muted-foreground">
                  {conta.emAberto > 0
                    ? "Na conta"
                    : conta.servicoPendente > 0
                      ? "Falta o serviço"
                      : "Pago"}{" "}
                  · desde {horaCurta(atual.pedidos.map((p) => p.criado_em).sort()[0] ?? "")}
                </span>
              </span>
            </button>
          ) : (
            <button
              key={m.id}
              onClick={() => setAberta(m.id)}
              className="flex min-h-[108px] flex-col justify-between rounded-3xl bg-white/60 p-3.5 text-left"
            >
              <span className="font-display text-[22px] font-medium leading-none text-muted-foreground">
                Mesa {m.numero}
              </span>
              <span className="flex items-center justify-between text-sm text-muted-foreground">
                Livre
                <span className="text-[13px] font-semibold">
                  {m.tem_qrcode ? "Com QR" : "Sem QR"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {aberta && (
        <FolhaMesa
          mesaId={aberta}
          aoFechar={() => setAberta(null)}
          aoAbrirOutra={setAberta}
          aoFecharConta={aoFecharConta}
        />
      )}
    </div>
  );
}

/** A mesa abre como folha: consumo do grupo, serviço, trocar de mesa e liberar. */
function FolhaMesa({
  mesaId,
  aoFechar,
  aoAbrirOutra,
  aoFecharConta,
}: {
  mesaId: string;
  aoFechar: () => void;
  aoAbrirOutra: (id: string) => void;
  aoFecharConta: (mesaId: string) => void;
}) {
  const { barraca, mesas, garcons, pedidos, liberacoes, servicos } = useDados();
  const [trocando, setTrocando] = useState(false);
  const mesa = mesas.find((m) => m.id === mesaId);
  if (!mesa) return null;
  const { atual, anteriores } = gruposDaMesa(pedidos, liberacoes, mesa.id);
  const resumo = resumoDaMesa(pedidos, liberacoes, servicos, mesa.id, barraca.servico_percentual);
  const ocupada = atual.pedidos.length > 0;
  const garcom =
    garcons.find((g) => g.id === [...atual.pedidos].reverse().find((p) => p.garcom_id)?.garcom_id)
      ?.nome ?? "";

  // itens do grupo somados (o mesmo item em pedidos diferentes vira uma linha)
  const linhas = new Map<string, { qtd: number; valor: number }>();
  for (const p of atual.pedidos)
    for (const i of p.itens) {
      const a = linhas.get(i.nome_produto) ?? { qtd: 0, valor: 0 };
      a.qtd += i.quantidade;
      a.valor += i.preco * i.quantidade;
      linhas.set(i.nome_produto, a);
    }

  return (
    <Folha
      titulo={`Mesa ${mesa.numero}`}
      subtitulo={
        ocupada
          ? `${resumo.emAberto > 0 ? "Na conta" : "Pago"} · desde ${horaCurta(
              atual.pedidos.map((p) => p.criado_em).sort()[0] ?? "",
            )}${garcom ? ` · ${garcom}` : ""}`
          : "Livre no momento"
      }
      aoFechar={aoFechar}
    >
      {ocupada && (
        <>
          <ul>
            {[...linhas].map(([nome, l]) => (
              <li key={nome} className="flex justify-between gap-3 border-b border-border py-2.5">
                <span>
                  {l.qtd}× <NomeComObs nome={nome} />
                </span>
                <span className="whitespace-nowrap">{formatarReal(l.valor)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between pt-3">
            <span className="font-display text-lg font-semibold">Total do grupo</span>
            <span className="font-display text-[28px] font-semibold">
              {formatarReal(atual.total)}
            </span>
          </div>
        </>
      )}

      {resumo.emAberto > 0 && (
        <div className="card-praia mt-4 flex items-center gap-3 py-3.5 pl-4 pr-3.5">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">Na conta, a receber</p>
            <p className="font-display text-xl font-semibold">{formatarReal(resumo.emAberto)}</p>
          </div>
          <button
            onClick={() => aoFecharConta(mesa.id)}
            className="btn-base h-[52px] bg-espuma px-5 text-mar-texto"
          >
            Fechar conta
          </button>
        </div>
      )}

      {barraca.servico_percentual > 0 && ocupada && (
        <div className="card-praia mt-3 flex items-center gap-3 py-3.5 pl-4 pr-3.5">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">
              Serviço do garçom ({barraca.servico_percentual}%)
            </p>
            <p className="font-display text-xl font-semibold">
              {formatarReal(
                resumo.servicoPendente > 0 ? resumo.servicoPendente : resumo.servicoPago,
              )}
            </p>
          </div>
          {resumo.servicoPendente > 0 ? (
            <button
              onClick={() => aoFecharConta(mesa.id)}
              className="btn-base h-[52px] bg-accent px-5 text-accent-foreground shadow-[0_6px_16px_rgba(255,138,61,.32)]"
            >
              Cobrar serviço
            </button>
          ) : (
            <span className="surge flex h-11 items-center gap-1.5 rounded-full bg-pix-claro px-3.5 font-semibold text-pix-texto">
              <IconeOk width={18} height={18} />
              Cobrado
            </span>
          )}
        </div>
      )}

      {ocupada && !trocando && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => setTrocando(true)}
            className="btn-base h-[52px] flex-1 whitespace-nowrap bg-espuma px-3 text-mar-texto"
          >
            <IconeTrocar width={18} height={18} />
            Trocar de mesa
          </button>
          <button
            onClick={() => {
              const falta = [
                resumo.emAberto > 0 ? `a conta de ${formatarReal(resumo.emAberto)}` : "",
                resumo.servicoPendente > 0
                  ? `o serviço de ${formatarReal(resumo.servicoPendente)}`
                  : "",
              ].filter(Boolean);
              if (
                falta.length &&
                !window.confirm(
                  `A Mesa ${mesa.numero} ainda não pagou ${falta.join(" e ")}. Liberar mesmo assim?`,
                )
              )
                return;
              void liberarMesa(mesa.id).then((ok) => ok && aoFechar());
            }}
            className="btn-base h-[52px] flex-1 whitespace-nowrap bg-card px-3 shadow-[0_1px_2px_rgba(18,59,82,.08)]"
          >
            Liberar mesa
          </button>
        </div>
      )}

      {trocando && (
        <div className="surge mt-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold">Pra qual mesa o grupo foi?</p>
            <button
              onClick={() => setTrocando(false)}
              className="h-11 px-2 text-sm font-semibold text-muted-foreground"
            >
              Cancelar
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            A conta e o serviço vão junto. Mesa ocupada junta as duas turmas numa conta só.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {[...mesas]
              .filter((m) => m.id !== mesa.id)
              .sort((a, b) => a.numero - b.numero)
              .map((m) => {
                const ocupadaOutra =
                  gruposDaMesa(pedidos, liberacoes, m.id).atual.pedidos.length > 0;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      if (
                        ocupadaOutra &&
                        !window.confirm(
                          `A Mesa ${m.numero} está ocupada. Juntar as duas turmas numa conta só, na Mesa ${m.numero}?`,
                        )
                      )
                        return;
                      setTrocando(false);
                      void trocarMesa(mesa.id, m.id, ocupadaOutra).then((ok) => {
                        if (ok) aoAbrirOutra(m.id);
                      });
                    }}
                    aria-label={`Mesa ${m.numero}${ocupadaOutra ? ", ocupada" : ""}`}
                    className={`h-[52px] min-w-16 rounded-full px-4 font-display text-lg font-semibold ${
                      ocupadaOutra
                        ? "border border-dashed border-tracejado text-muted-foreground"
                        : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)] hover:ring-2 hover:ring-inset hover:ring-primary"
                    }`}
                  >
                    {m.numero}
                  </button>
                );
              })}
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Depois da troca, o cliente lê o QR Code da mesa nova para continuar pedindo.
          </p>
        </div>
      )}

      <div className="mt-4 flex items-center gap-3">
        <p className="flex-1 font-semibold">Plaquinha com QR Code</p>
        <button
          onClick={() => alternarQrCodeMesa(mesa.id)}
          role="switch"
          aria-checked={mesa.tem_qrcode}
          className="flex h-12 items-center gap-2 pl-2.5 pr-1.5 text-sm font-semibold text-mar-texto"
        >
          {mesa.tem_qrcode ? "Tem" : "Não tem"}
          <span
            className={`flex h-7 w-12 items-center rounded-full p-[3px] ${
              mesa.tem_qrcode ? "justify-end bg-primary" : "bg-tracejado"
            }`}
          >
            <span className="h-[22px] w-[22px] rounded-full bg-white" />
          </span>
        </button>
      </div>

      {anterioresDeHoje(anteriores).length > 0 && (
        <section className="mt-5">
          <h3 className="text-base text-muted-foreground">Grupos anteriores de hoje</h3>
          <ul className="mt-1.5 grid gap-1 text-sm text-muted-foreground">
            {anterioresDeHoje(anteriores).map((g, i) => (
              <li key={i}>
                {g.inicio ? horaCurta(g.inicio) : "—"} até {g.fim ? horaCurta(g.fim) : "—"} ·{" "}
                {formatarReal(g.total)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Folha>
  );
}

type Periodo = "hoje" | "semana" | "mes";

function AbaHistorico() {
  const { mesas, garcons } = useDados();
  const [periodo, setPeriodo] = useState<Periodo>("hoje");
  const historico = useHistorico(periodo === "hoje" ? 1 : periodo === "semana" ? 7 : 30);
  const pedidos = historico.pedidos;
  const [status, setStatus] = useState<string[]>(["entregue"]);

  const nomeMesa = (id: string) => mesas.find((m) => m.id === id)?.numero ?? "?";
  const nomeGarcom = (id: string | null) => garcons.find((g) => g.id === id)?.nome ?? "—";

  const dentroDoPeriodo = (iso: string) => {
    const d = new Date(iso).getTime();
    if (periodo === "hoje") return new Date(iso).toDateString() === new Date().toDateString();
    const dias = periodo === "semana" ? 7 : 30;
    return d >= Date.now() - dias * 86400000;
  };

  const lista = pedidos
    .filter((p) => dentroDoPeriodo(p.criado_em) && status.includes(p.status))
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em));

  const totalValor = lista.reduce((s, p) => s + p.total, 0);

  const rotulos: Record<string, string> = {
    entregue: "Entregues",
    expirado: "Expirados",
    cancelado: "Cancelados",
  };

  const alternar = (s: string) =>
    setStatus((atual) => (atual.includes(s) ? atual.filter((x) => x !== s) : [...atual, s]));

  return (
    <>
      {historico.carregando && (
        <p className="mt-2 text-lg font-semibold text-muted-foreground">Carregando…</p>
      )}
      {historico.erro && (
        <p className="mt-2 text-lg font-semibold text-destructive">
          Não deu para carregar. Confira a internet e abra a aba de novo.
        </p>
      )}

      <Segmentos
        valor={periodo}
        aoMudar={setPeriodo}
        opcoes={[
          ["hoje", "Hoje"],
          ["semana", "Semana"],
          ["mes", "Mês"],
        ]}
      />

      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries(rotulos).map(([id, rotulo]) => (
          <button
            key={id}
            onClick={() => alternar(id)}
            aria-pressed={status.includes(id)}
            className={`flex h-11 items-center gap-1.5 rounded-full px-4 ${
              status.includes(id)
                ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
            }`}
          >
            {status.includes(id) && <IconeOk width={16} height={16} />}
            {rotulo}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3">
        {lista.map((p) => (
          <article key={p.id} className="card-praia p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl">
                {new Date(p.criado_em).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · Mesa {nomeMesa(p.mesa_id)}
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[13px] font-semibold text-muted-foreground">
                {rotulos[p.status] ?? p.status}
              </span>
            </div>
            <p className="mt-2">
              {p.itens.map((i) => `${i.quantidade}× ${i.nome_produto}`).join(", ")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Garçom: {nomeGarcom(p.garcom_id)} · {formatarReal(p.total)}
            </p>
          </article>
        ))}
        {lista.length === 0 && (
          <p className="text-lg text-muted-foreground">Nenhum pedido neste filtro.</p>
        )}
      </div>

      <div className="card-praia mt-4 flex flex-wrap justify-between gap-3 p-4">
        <span className="font-semibold">{lista.length} pedido(s)</span>
        <span className="font-display text-xl font-semibold">{formatarReal(totalValor)}</span>
      </div>
    </>
  );
}

interface ResumoGrupo {
  pedidos: number;
  faturamento: number;
  ticket: number;
  mesas: number;
  mesasQuePediram: number;
  porMesa: number;
  pix: number;
  cartao: number;
  dinheiro: number;
  /** custo dos itens vendidos que têm custo cadastrado */
  custo: number;
  /** quanto esses mesmos itens renderam */
  receitaComCusto: number;
  /** unidades vendidas sem custo cadastrado */
  unidadesSemCusto: number;
}

function AbaResultados() {
  const { mesas, garcons, barraca, produtos } = useDados();
  const [visao, setVisao] = useState<"vendas" | "piloto">("vendas");
  // 1 = hoje
  const [dias, setDias] = useState(7);
  const historico = useHistorico(dias);
  const pedidos = historico.pedidos;
  const aReceber = pedidos
    .filter(
      (p) =>
        p.na_conta &&
        !p.pago &&
        p.status !== "novo" &&
        p.status !== "cancelado" &&
        p.status !== "expirado",
    )
    .reduce((s, p) => s + p.total, 0);
  const servicoPorGarcom = [...garcons, { id: null as string | null, nome: "Equipe (sem nome)" }]
    .map((g) => ({
      nome: g.nome,
      total: historico.servicos
        .filter((x) => x.garcom_id === g.id)
        .reduce((s, x) => s + x.valor, 0),
    }))
    .filter((x) => x.total > 0 || x.nome !== "Equipe (sem nome)");

  const custos = (l: Pedido[]) => {
    let custo = 0;
    let receitaComCusto = 0;
    let unidadesSemCusto = 0;
    for (const p of l)
      for (const i of p.itens) {
        if (i.custo == null) unidadesSemCusto += i.quantidade;
        else {
          custo += i.custo * i.quantidade;
          receitaComCusto += i.preco * i.quantidade;
        }
      }
    return { custo, receitaComCusto, unidadesSemCusto };
  };

  const resumo = (lista: Pedido[]) => {
    // Todos os números consideram apenas pedidos pagos.
    const pagos = lista.filter((p) => p.pago);
    const comQr: Pedido[] = [];
    const semQr: Pedido[] = [];
    for (const p of pagos) {
      const mesa = mesas.find((m) => m.id === p.mesa_id);
      (mesa?.tem_qrcode ? comQr : semQr).push(p);
    }
    const calc = (l: Pedido[], totalMesas: number): ResumoGrupo => {
      const faturamento = l.reduce((s, p) => s + p.total - p.gorjeta, 0);
      const soma = (forma: "pix" | "cartao" | "dinheiro") =>
        l.filter((p) => p.forma_pagamento === forma).reduce((s, p) => s + p.total - p.gorjeta, 0);
      return {
        pedidos: l.length,
        faturamento,
        ticket: l.length ? faturamento / l.length : 0,
        mesas: totalMesas,
        mesasQuePediram: new Set(l.map((p) => p.mesa_id)).size,
        porMesa: totalMesas ? faturamento / totalMesas : 0,
        pix: soma("pix"),
        cartao: soma("cartao"),
        dinheiro: soma("dinheiro"),
        ...custos(l),
      };
    };
    const mesasComQr = mesas.filter((m) => m.tem_qrcode).length;
    const mesasSemQr = mesas.length - mesasComQr;
    return {
      comQr: calc(comQr, mesasComQr),
      semQr: calc(semQr, mesasSemQr),
      total: calc(pagos, mesas.length),
    };
  };

  const hoje = new Date().toDateString();
  const doDia = pedidos.filter((p) => new Date(p.criado_em).toDateString() === hoje);
  const limite = Date.now() - dias * 86400000;
  const doPeriodo =
    dias === 1 ? doDia : pedidos.filter((p) => new Date(p.criado_em).getTime() >= limite);
  const nomePeriodo = dias === 1 ? "hoje" : `em ${dias} dias`;

  const rDia = resumo(doDia);
  const rPeriodo = resumo(doPeriodo);

  const noPeriodo = (iso: string) =>
    dias === 1 ? new Date(iso).toDateString() === hoje : new Date(iso).getTime() >= limite;
  const porGarcom = garcons
    .map((g) => ({
      nome: g.nome,
      vendas: doPeriodo
        .filter((p) => p.pago && p.garcom_id === g.id)
        .reduce((s, p) => s + p.total - p.gorjeta, 0),
      servico: historico.servicos
        .filter((x) => x.garcom_id === g.id && noPeriodo(x.criado_em))
        .reduce((s, x) => s + x.valor, 0),
      caixinha: doPeriodo
        .filter((p) => p.pago && p.garcom_id === g.id)
        .reduce((s, p) => s + p.gorjeta, 0),
    }))
    .sort((a, b) => b.vendas - a.vendas);
  void servicoPorGarcom;

  const caixinhas = garcons.map((g) => ({
    nome: g.nome,
    total: doPeriodo
      .filter((p) => p.pago && p.garcom_id === g.id)
      .reduce((s, p) => s + p.gorjeta, 0),
  }));

  function exportarCsv() {
    const ordenados = [...doPeriodo].sort((a, b) => {
      if (a.pago !== b.pago) return a.pago ? -1 : 1;
      return a.criado_em.localeCompare(b.criado_em);
    });
    const linhas = [
      [
        "Pedido",
        "Data",
        "Mesa",
        "QR Code",
        "Origem",
        "Garçom",
        "Status",
        "Forma de pagamento",
        "Conta no faturamento",
        "Consumo",
        "Caixinha",
        "Total",
      ],
      ...ordenados.map((p) => {
        const mesa = mesas.find((m) => m.id === p.mesa_id);
        return [
          p.id,
          new Date(p.criado_em).toLocaleString("pt-BR"),
          String(mesa?.numero ?? ""),
          mesa?.tem_qrcode ? "sim" : "nao",
          p.origem,
          garcons.find((g) => g.id === p.garcom_id)?.nome ?? "",
          p.status,
          p.forma_pagamento === "cartao" ? "cartao" : "pix",
          p.pago ? "sim" : "nao",
          (p.total - p.gorjeta).toFixed(2),
          p.gorjeta.toFixed(2),
          p.total.toFixed(2),
        ];
      }),
    ];
    const csv = linhas.map((l) => l.map((c) => `"${c}"`).join(";")).join("\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `boramar-resultados-${dias}dias.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const servicoHoje = historico.servicos
    .filter((x) => new Date(x.criado_em).toDateString() === hoje)
    .reduce((s, x) => s + x.valor, 0);
  const caixinhaHoje = doDia.filter((p) => p.pago).reduce((s, p) => s + p.gorjeta, 0);

  // lucro por item no período (só itens com custo cadastrado)
  const porItem = new Map<string, { nome: string; qtd: number; receita: number; custo: number }>();
  for (const p of doPeriodo.filter((x) => x.pago))
    for (const i of p.itens) {
      if (i.custo == null) continue;
      const chave = i.produto_id || i.nome_produto;
      const nome =
        produtos.find((x) => x.id === i.produto_id)?.nome ?? i.nome_produto.split(" (")[0] ?? "";
      const a = porItem.get(chave) ?? { nome, qtd: 0, receita: 0, custo: 0 };
      a.qtd += i.quantidade;
      a.receita += i.preco * i.quantidade;
      a.custo += i.custo * i.quantidade;
      porItem.set(chave, a);
    }
  const rankingLucro = [...porItem.values()]
    .map((x) => ({ ...x, lucro: x.receita - x.custo }))
    .sort((a, b) => b.lucro - a.lucro);
  const temCusto = produtos.some((x) => x.custo != null);

  const lucro = rPeriodo.total.receitaComCusto - rPeriodo.total.custo;
  const temLucro = temCusto && rPeriodo.total.receitaComCusto > 0;
  const fracaoCusto = temLucro
    ? Math.min(100, Math.round((rPeriodo.total.custo / rPeriodo.total.receitaComCusto) * 100))
    : 0;
  void caixinhas;

  return (
    <div className="grid gap-[18px]">
      <h1 className="text-[30px] leading-tight">Resultados</h1>
      <Segmentos
        valor={visao}
        aoMudar={setVisao}
        opcoes={[
          ["vendas", "Vendas"],
          ["piloto", "Indicadores do piloto"],
        ]}
      />
      {visao === "piloto" ? (
        <IndicadoresPilotoTela />
      ) : (
        <>
          <div className="-mt-1.5">
            <Segmentos
              valor={String(dias)}
              aoMudar={(v) => setDias(Number(v))}
              opcoes={[
                ["1", "Hoje"],
                ["7", "7 dias"],
                ["30", "30 dias"],
                ["90", "90 dias"],
              ]}
            />
          </div>
          {historico.carregando && <p className="text-muted-foreground">Carregando…</p>}
          {historico.erro && (
            <p className="text-destructive">
              Não deu para carregar. Confira a internet e abra a aba de novo.
            </p>
          )}

          <section className="card-praia p-[18px]">
            {temLucro ? (
              <>
                <p className="text-sm text-muted-foreground">Lucro {nomePeriodo}</p>
                <p className="font-display text-[40px] font-semibold leading-tight tracking-tight">
                  {formatarReal(lucro)}
                </p>
                <div
                  className="mb-2.5 mt-3.5 flex h-3 overflow-hidden rounded-full bg-primary"
                  role="img"
                  aria-label={`Custo é ${fracaoCusto}% das vendas`}
                >
                  <div className="bg-accent" style={{ width: `${fracaoCusto}%` }} />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden />
                    Custo <strong>{formatarReal(rPeriodo.total.custo)}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
                    Vendas <strong>{formatarReal(rPeriodo.total.receitaComCusto)}</strong>
                  </span>
                </div>
                {rPeriodo.total.unidadesSemCusto > 0 && (
                  <p className="mt-2 text-[13px] text-muted-foreground">
                    {rPeriodo.total.unidadesSemCusto} unidade(s) vendida(s) sem custo cadastrado
                    ficaram de fora do lucro. Total vendido {nomePeriodo}:{" "}
                    {formatarReal(rPeriodo.total.faturamento)}.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Vendas {nomePeriodo}</p>
                <p className="font-display text-[40px] font-semibold leading-tight tracking-tight">
                  {formatarReal(rPeriodo.total.faturamento)}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {temCusto
                    ? "O custo vale para as vendas feitas depois de cadastrado. As próximas já entram no lucro."
                    : "Cadastre o custo dos itens (Mais › Cardápio, campo “Custo R$”) para ver o lucro aqui."}
                </p>
              </>
            )}
          </section>

          <section className="grid gap-2">
            <h2 className="text-lg">Por garçom</h2>
            <div className="card-praia overflow-x-auto px-4 py-1 tabular-nums">
              <table className="w-full min-w-[300px] text-left">
                <thead>
                  <tr className="border-b border-border text-[13px] text-muted-foreground">
                    <th className="py-2.5 font-normal">
                      <span className="sr-only">Garçom</span>
                    </th>
                    <th className="py-2.5 text-right font-normal">Vendas</th>
                    {barraca.servico_percentual > 0 && (
                      <th className="py-2.5 text-right font-normal">Serviço</th>
                    )}
                    <th className="py-2.5 text-right font-normal">Caixinha</th>
                  </tr>
                </thead>
                <tbody>
                  {porGarcom.map((g) => (
                    <tr key={g.nome} className="border-b border-border last:border-0">
                      <td className="py-3 font-semibold">{g.nome}</td>
                      <td className="py-3 text-right">{numeroBr(g.vendas)}</td>
                      {barraca.servico_percentual > 0 && (
                        <td className="py-3 text-right">{numeroBr(g.servico)}</td>
                      )}
                      <td className="py-3 text-right">{numeroBr(g.caixinha)}</td>
                    </tr>
                  ))}
                  {porGarcom.length === 0 && (
                    <tr>
                      <td className="py-3 text-muted-foreground" colSpan={4}>
                        Cadastre a equipe em Mais › Equipe.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-[13px] text-muted-foreground">
              Valores em R$. Vendas sem caixinha; só pedidos pagos.
            </p>
          </section>

          <section>
            <h2 className="text-lg">Fechamento de hoje</h2>
            <p className="text-sm text-muted-foreground">Confira cada valor antes de ir embora.</p>
            <Quadro>
              <Linha rotulo="Pix" dica="confira no app do banco" valor={rDia.total.pix} />
              <Linha rotulo="Cartão" dica="confira na maquininha" valor={rDia.total.cartao} />
              <Linha rotulo="Dinheiro" dica="confira no caixa" valor={rDia.total.dinheiro} />
              <Linha rotulo="Total vendido" valor={rDia.total.faturamento} forte />
            </Quadro>
            {(servicoHoje > 0 || caixinhaHoje > 0 || aReceber > 0) && (
              <Quadro>
                {servicoHoje > 0 && (
                  <Linha
                    rotulo="Serviço dos garçons"
                    dica="não entra no total"
                    valor={servicoHoje}
                  />
                )}
                {caixinhaHoje > 0 && (
                  <Linha
                    rotulo="Caixinha dos garçons"
                    dica="não entra no total"
                    valor={caixinhaHoje}
                  />
                )}
                {aReceber > 0 && (
                  <Linha rotulo="A receber" dica="contas ainda abertas" valor={aReceber} />
                )}
              </Quadro>
            )}
          </section>

          {temLucro && rankingLucro.length > 0 && (
            <section>
              <h2 className="text-lg">O que mais deixou lucro {nomePeriodo}</h2>
              <Quadro>
                {rankingLucro.slice(0, 10).map((x) => (
                  <Linha
                    key={x.nome}
                    rotulo={x.nome}
                    dica={`${x.qtd} vendido(s) · margem ${x.receita > 0 ? Math.round((x.lucro / x.receita) * 100) : 0}%`}
                    valor={x.lucro}
                  />
                ))}
              </Quadro>
              <p className="mt-2 text-[13px] text-muted-foreground">
                Estimativa: usa o custo cadastrado do item na hora da venda. Acréscimos de escolhas
                (ex.: vodka) entram só no preço.
              </p>
            </section>
          )}

          <Bloco
            titulo={dias === 1 ? "Mais números de hoje" : `Mais números · ${dias} dias`}
            r={rPeriodo}
          />

          <button
            onClick={exportarCsv}
            className="btn-base h-[52px] w-full bg-espuma text-mar-texto"
          >
            <IconeBaixar width={18} height={18} />
            Baixar planilha do período (CSV)
          </button>
        </>
      )}
    </div>
  );
}

const numeroBr = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Caixa leve para listas de valores. */
function Quadro({ children }: { children: ReactNode }) {
  return <div className="card-praia mt-3 px-4 py-1">{children}</div>;
}

/** Uma linha "rótulo ........ valor", com dica opcional em cinza. */
function Linha({
  rotulo,
  dica,
  valor,
  forte,
}: {
  rotulo: string;
  dica?: string | undefined;
  valor: number;
  forte?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/60 py-3 last:border-0">
      <span className={forte ? "font-semibold" : ""}>
        {rotulo}
        {dica && <span className="block text-sm text-muted-foreground">{dica}</span>}
      </span>
      <span
        className={`whitespace-nowrap tabular-nums ${forte ? "text-xl font-bold" : "font-semibold"}`}
      >
        {formatarReal(valor)}
      </span>
    </div>
  );
}

function Bloco({
  titulo,
  r,
}: {
  titulo: string;
  r: { comQr: ResumoGrupo; semQr: ResumoGrupo; total: ResumoGrupo };
}) {
  const Cartao = ({
    rotulo,
    v,
    porMesa,
  }: {
    rotulo: string;
    v: ResumoGrupo;
    porMesa?: boolean;
  }) => (
    <div className="card-praia p-4">
      <p className="font-semibold">{rotulo}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <Dado nome="Pedidos" valor={String(v.pedidos)} />
        <Dado nome="Faturamento" valor={formatarReal(v.faturamento)} />
        <Dado nome="Média por pedido" valor={formatarReal(v.ticket)} />
        {porMesa && (
          <>
            <Dado nome="Mesas que pediram" valor={`${v.mesasQuePediram} de ${v.mesas}`} />
            <Dado nome="Média por mesa" valor={formatarReal(v.porMesa)} />
          </>
        )}
      </dl>
    </div>
  );
  return (
    <section className="grid gap-3">
      <h2 className="text-lg">{titulo}</h2>
      <Cartao rotulo="Total da barraca" v={r.total} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Cartao rotulo="Mesas com QR Code" v={r.comQr} porMesa />
        <Cartao rotulo="Mesas sem QR Code" v={r.semQr} porMesa />
      </div>
    </section>
  );
}

function Dado({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{nome}</dt>
      <dd className="font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

/** Botões de "como recebeu": cada forma com cor e ícone próprios, para não confundir. */
const FORMAS_RECEBIMENTO = [
  ["pix", "Pix", "bg-pix-claro text-pix-texto"],
  ["cartao", "Cartão", "bg-cartao-claro text-cartao-texto"],
  ["dinheiro", "Dinheiro", "bg-sol-claro text-sol-texto"],
] as const;

const IconeForma = ({ forma }: { forma: string }) =>
  forma === "pix" ? (
    <IconePix width={18} height={18} />
  ) : forma === "cartao" ? (
    <IconeCartao width={18} height={18} />
  ) : (
    <IconeDinheiro width={18} height={18} />
  );

function LancarPedido({ aoFechar }: { aoFechar: () => void }) {
  const { mesas, garcons, produtos } = useDados();
  const [mesaId, setMesaId] = useState(mesas[0]?.id ?? "");
  const [garcomId, setGarcomId] = useState(garcons[0]?.id ?? "");
  const [forma, setForma] = useState<"pix" | "cartao" | "final">("final");
  const carrinho = useCarrinho(produtos);
  const [enviando, setEnviando] = useState(false);

  const linhas = carrinho.linhas;
  const total = carrinho.total;

  return (
    <Folha
      titulo="Lançar pedido"
      aoFechar={aoFechar}
      alta
      rodape={
        <div className="flex items-center gap-3">
          <span className="flex-1 pl-1.5 font-display text-[22px] font-semibold">
            {formatarReal(total)}
          </span>
          <button
            disabled={linhas.length === 0 || enviando}
            onClick={async () => {
              setEnviando(true);
              const r = await criarPedido({
                mesa_id: mesaId,
                garcom_id: garcomId || null,
                origem: "garcom",
                gorjeta: 0,
                forma_pagamento: forma,
                linhas: carrinho.linhas.map((l) => ({
                  produto: l.produto,
                  quantidade: l.quantidade,
                  escolhas: l.escolhas,
                  obs: l.obs,
                })),
              });
              setEnviando(false);
              const aviso = avisoDoPedido(r);
              if (aviso) {
                window.alert(aviso);
                return;
              }
              aoFechar();
            }}
            className="btn-base sombra-sol h-14 bg-accent px-6 text-accent-foreground"
          >
            {enviando ? "Enviando…" : "Registrar pedido"}
          </button>
        </div>
      }
    >
      <div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-muted-foreground">
            Mesa
            <select
              value={mesaId}
              onChange={(e) => setMesaId(e.target.value)}
              className="mt-1 h-12 w-full rounded-full bg-card px-4 text-base font-semibold text-foreground shadow-[0_1px_2px_rgba(18,59,82,.08)]"
            >
              {[...mesas]
                .sort((a, b) => a.numero - b.numero)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    Mesa {m.numero}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-muted-foreground">
            Garçom
            <select
              value={garcomId}
              onChange={(e) => setGarcomId(e.target.value)}
              className="mt-1 h-12 w-full rounded-full bg-card px-4 text-base font-semibold text-foreground shadow-[0_1px_2px_rgba(18,59,82,.08)]"
            >
              {garcons.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-4 text-sm font-semibold text-muted-foreground">Pagamento</p>
        <div className="mt-1">
          <Segmentos
            valor={forma}
            aoMudar={setForma}
            opcoes={[
              ["final", "Na conta"],
              ["pix", "Pix agora"],
              ["cartao", "Cartão"],
            ]}
          />
        </div>

        <ItensParaLancar produtos={produtos} carrinho={carrinho} />
      </div>
    </Folha>
  );
}

const PERGUNTAS: Array<[string, string]> = [
  [
    "Não escuto o som dos pedidos",
    "O celular só libera o som depois de um toque. Abra a Cozinha (barra de baixo) e toque em 'Ativar som', ou em qualquer lugar da tela. Deixe a tela da Cozinha aberta e o volume do aparelho no alto. Se trocar de aparelho ou recarregar a página, toque em 'Ativar som' de novo.",
  ],
  [
    "O cliente disse que pagou e não apareceu no Caixa",
    "O pedido só aparece no Caixa depois que o cliente termina o pedido no celular dele. Peça para ele conferir se apertou o botão de enviar. Se o sinal estava fraco, o pedido fica guardado no celular e entra sozinho quando a internet voltar. Confira o comprovante do Pix antes de confirmar.",
  ],
  [
    "Como confirmo o pagamento",
    "Na aba Caixa, veja o pedido da mesa, confira o valor no seu aplicativo do banco e toque em 'Confirmar pagamento'. Só depois disso o pedido aparece na Cozinha. Se o cliente desistiu, toque em 'Cancelar'.",
  ],
  [
    "Como marco que um item acabou",
    "Em Mais › Cardápio, toque na chave 'Tem' do item: ela muda para 'Acabou'. Quem abrir o cardápio a partir daí já vê o item como 'acabou'; quem já estava com o cardápio aberto recebe um aviso se tentar pedir. Quando chegar mais, é só ligar de novo.",
  ],
  [
    "Esqueci o PIN",
    "O PIN fica com o responsável pelo cadastro da barraca, na área de administração. Fale com a gente pelo WhatsApp aqui embaixo que reenviamos ou trocamos o PIN.",
  ],
  [
    "O celular está sem sinal",
    "Os pedidos feitos pelos clientes ficam guardados no aparelho deles e são enviados sozinhos quando a internet voltar, sem repetir pedido. No painel, quando o sinal voltar, a tela se atualiza sozinha. Se demorar, feche e abra a página de novo.",
  ],
  [
    "Como imprimo os QR Codes de novo",
    "Vá na aba Mesas e toque em 'Gerar QR Codes'. Abre uma página pronta para impressão, com quatro mesas por folha. Use a opção de imprimir do navegador.",
  ],
  [
    "Como adiciono um garçom",
    "Em Mais › Equipe, escreva o nome e a chave Pix do garçom e toque em adicionar. Ele passa a aparecer para o cliente escolher na hora da caixinha. Para tirar alguém, toque em remover.",
  ],
];

function AbaAjuda({ whatsapp, slug }: { whatsapp: string; slug: string }) {
  const [aberta, setAberta] = useState<number | null>(null);

  return (
    <section>
      <p className="text-sm text-muted-foreground">Toque na pergunta para ver a resposta.</p>

      <div className="mt-4 grid gap-3">
        {PERGUNTAS.map(([pergunta, resposta], i) => (
          <article key={pergunta} className="card-praia p-4">
            <button
              onClick={() => {
                if (aberta !== i)
                  registrarUso(slug, "ajuda_painel", { detalhe: pergunta.slice(0, 120) });
                setAberta(aberta === i ? null : i);
              }}
              aria-expanded={aberta === i}
              className="flex min-h-11 w-full items-center justify-between gap-3 text-left font-display text-lg font-semibold"
            >
              {pergunta}
              <span className="text-mar-texto" aria-hidden>
                {aberta === i ? <IconeMenosAjuda /> : <IconeMais />}
              </span>
            </button>
            {aberta === i && <p className="mt-2 leading-relaxed">{resposta}</p>}
          </article>
        ))}
      </div>

      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          onClick={() => registrarUso(slug, "ajuda_painel", { detalhe: "whatsapp" })}
          className="btn-base mt-6 h-[52px] w-full bg-pix-claro text-pix-texto"
        >
          Não resolveu? Fala com a gente
        </a>
      )}
    </section>
  );
}

function QrPix({ codigo }: { codigo: string }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (!codigo) return;
    let ativo = true;
    void QRCode.toDataURL(codigo, { width: 280, margin: 1 }).then((url) => {
      if (ativo) setQr(url);
    });
    return () => {
      ativo = false;
    };
  }, [codigo]);
  return qr ? (
    <img src={qr} alt="QR Code do Pix" className="mx-auto h-56 w-56 rounded-xl" />
  ) : (
    <div className="mx-auto h-56 w-56 animate-pulse rounded-xl bg-sand" />
  );
}

/** Fechar a conta da mesa e/ou cobrar o serviço do garçom, pelo celular da barraca. */
function FecharMesa({ mesaId, aoFechar }: { mesaId: string; aoFechar: () => void }) {
  const { barraca, mesas, garcons, pedidos, liberacoes, servicos } = useDados();
  const mesa = mesas.find((m) => m.id === mesaId);
  const r = resumoDaMesa(pedidos, liberacoes, servicos, mesaId, barraca.servico_percentual);
  const [mostrarQrConta, setMostrarQrConta] = useState(false);
  // garçom que atendeu a turma (se algum pedido disse); senão, ninguém marcado
  const doGrupo = gruposDaMesa(pedidos, liberacoes, mesaId).atual.pedidos;
  const [garcomId, setGarcomId] = useState(
    [...doGrupo].reverse().find((p) => p.garcom_id)?.garcom_id ?? "",
  );
  const garcom = garcons.find((g) => g.id === garcomId);
  const [mostrarQrServico, setMostrarQrServico] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const itens = new Map<string, number>();
  for (const p of r.contaPedidos)
    for (const i of p.itens)
      itens.set(i.nome_produto, (itens.get(i.nome_produto) ?? 0) + i.quantidade);

  const fazer = async (acao: () => Promise<unknown>) => {
    setSalvando(true);
    await acao();
    setSalvando(false);
  };

  return (
    <Folha
      titulo={`Mesa ${mesa?.numero ?? "?"}`}
      subtitulo="Receber a conta e o serviço"
      aoFechar={aoFechar}
    >
      <div>
        {r.emAberto > 0 && (
          <section className="card-praia p-4">
            <h3 className="text-2xl">Conta: {formatarReal(r.emAberto)}</h3>
            <p className="mt-1">{[...itens].map(([nome, q]) => `${q}× ${nome}`).join(", ")}</p>
            {r.fechamentoSolicitado && (
              <p className="mt-2 flex items-center gap-1.5 font-semibold text-pix-texto">
                <IconePix width={18} height={18} />O cliente avisou que pagou no Pix. Confere no
                banco.
              </p>
            )}
            <button
              onClick={() => setMostrarQrConta((v) => !v)}
              className="mt-2 h-11 font-semibold text-mar-texto"
            >
              {mostrarQrConta ? "Esconder QR do Pix" : "Mostrar QR do Pix pro cliente"}
            </button>
            {mostrarQrConta && (
              <div className="mt-3">
                <QrPix
                  codigo={gerarCodigoPix({
                    chave: barraca.chave_pix,
                    nome: barraca.nome,
                    cidade: barraca.cidade,
                    valor: r.emAberto,
                  })}
                />
              </div>
            )}
            <p className="mt-3 text-sm font-semibold">Fechar conta com</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {FORMAS_RECEBIMENTO.map(([forma, rotulo, cor]) => (
                <button
                  key={forma}
                  disabled={salvando}
                  onClick={() => void fazer(() => fecharConta(mesaId, forma))}
                  className={`btn-base h-[52px] px-2 ${cor}`}
                >
                  <IconeForma forma={forma} />
                  {rotulo}
                </button>
              ))}
            </div>
          </section>
        )}

        {r.servicoPendente > 0 && (
          <section className="card-praia mt-4 p-4">
            <h3 className="text-2xl">Serviço: {formatarReal(r.servicoPendente)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {barraca.servico_percentual}% de {formatarReal(r.consumo)} · opcional para o cliente
            </p>
            <p className="mt-3 font-semibold">Quem atendeu?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[...garcons, { id: "equipe", nome: "Equipe", chave_pix: "" }].map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGarcomId(g.id)}
                  aria-pressed={garcomId === g.id}
                  className={`flex h-12 items-center gap-1.5 rounded-full px-4 ${
                    garcomId === g.id
                      ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                      : "bg-background"
                  }`}
                >
                  {garcomId === g.id && <IconeOk width={18} height={18} />}
                  {g.nome}
                </button>
              ))}
            </div>
            {garcom?.chave_pix && (
              <>
                <button
                  onClick={() => setMostrarQrServico((v) => !v)}
                  className="mt-2 h-11 font-semibold text-mar-texto"
                >
                  {mostrarQrServico ? "Esconder QR" : `Mostrar QR do Pix de ${garcom.nome}`}
                </button>
                {mostrarQrServico && (
                  <div className="mt-3">
                    <QrPix
                      codigo={gerarCodigoPix({
                        chave: garcom.chave_pix,
                        nome: garcom.nome,
                        cidade: barraca.cidade,
                        valor: r.servicoPendente,
                      })}
                    />
                  </div>
                )}
              </>
            )}
            <p className="mt-3 text-sm font-semibold">
              {garcomId
                ? "Recebeu o serviço? Toca em como foi:"
                : "Primeiro, toca em quem atendeu."}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {FORMAS_RECEBIMENTO.map(([forma, rotulo, cor]) => (
                <button
                  key={forma}
                  disabled={salvando || !garcomId}
                  onClick={() =>
                    void fazer(() =>
                      registrarServico(
                        mesaId,
                        garcomId === "equipe" ? null : garcomId,
                        r.servicoPendente,
                        forma,
                      ),
                    )
                  }
                  className={`btn-base h-[52px] px-2 ${cor} disabled:opacity-40`}
                >
                  <IconeForma forma={forma} />
                  {rotulo}
                </button>
              ))}
            </div>
          </section>
        )}

        {r.emAberto === 0 && r.servicoPendente === 0 && (
          <p className="card-praia p-4 text-lg font-semibold">Tudo pago por aqui.</p>
        )}
      </div>
    </Folha>
  );
}
