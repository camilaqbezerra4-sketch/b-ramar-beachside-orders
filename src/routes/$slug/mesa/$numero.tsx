import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { AppHeader } from "@/components/AppHeader";
import { SuporteWhatsApp } from "@/components/SuporteWhatsApp";
import { Folha } from "@/components/Folha";
import { Avaliacao } from "@/components/Avaliacao";
import {
  IconeCartao,
  IconeCopiar,
  IconeFechar,
  IconeMais,
  IconeMenos,
  IconeOk,
  IconePix,
  IconeRelogio,
} from "@/components/Icones";
import {
  assinarFila,
  avisarQuePagouConta,
  avisarQuePagouPedido,
  avisarQuePagouServico,
  avisoDoPedido,
  criarPedido,
  formatarReal,
  motivoDoErro,
  diaLocal,
  enviarAvaliacao,
  jaRespondeu,
  marcarRespondido,
  novoPedidoNaVisita,
  pedidosPendentes,
  pixServicoDoGarcom,
  registrarUso,
  useCardapio,
  useSituacaoMesa,
  useSituacaoPedido,
} from "@/lib/store";
import { gerarCodigoPix } from "@/lib/pix";
import { categoriasDe, type Produto } from "@/lib/types";
import {
  BuscaCardapio,
  CampoObs,
  combinaBusca,
  JanelaEscolhas,
  NomeComObs,
  SelosVeg,
  useCarrinho,
} from "@/components/Escolhas";
import { normalizarBusca, temEscolhaPossivel } from "@/lib/opcoes";
import {
  IdiomaDaTela,
  nomeCategoria,
  useIdioma,
  useIdiomaDaTela,
  useT,
  type Tradutor,
} from "@/lib/idioma";
import { DicaItem, PixDeFora, PrecoCombinado, SeletorIdioma } from "@/components/PrecoClaro";

const ABA_VEG = "Vegetariano / Vegano";

export const Route = createFileRoute("/$slug/mesa/$numero")({
  head: () => ({
    meta: [
      { title: "Cardápio da Mesa — BóraMar" },
      {
        name: "description",
        content: "Peça bebidas e porções direto da sua mesa e pague no Pix, sem taxa nenhuma.",
      },
      { property: "og:title", content: "Cardápio da Mesa — BóraMar" },
      {
        property: "og:description",
        content: "Peça da sua espreguiçadeira e pague no Pix.",
      },
    ],
  }),
  component: ClientePage,
});

/** Folha aberta por cima do cardápio. */
type FolhaAberta = null | "pedido" | "pix" | "conta" | "servico";
type Forma = "pix" | "cartao" | "final";

/** Pedido que o cliente acompanha no topo do cardápio. */
interface Acompanhado {
  id: string;
  forma: Forma;
  pendente: boolean;
}

/** Recado curto no topo (depois de fechar a conta ou deixar o serviço). */
interface Recado {
  titulo: string;
  texto: string;
}

function ClientePage() {
  const idioma = useIdioma();
  return (
    <IdiomaDaTela.Provider value={idioma}>
      <div lang={idioma}>
        <ClienteConteudo />
      </div>
    </IdiomaDaTela.Provider>
  );
}

function ClienteConteudo() {
  const t = useT();
  const idioma = useIdiomaDaTela();
  const { slug, numero } = Route.useParams();
  const dados = useCardapio(slug);
  const { barraca, produtos, garcons } = dados;
  // sem "plano B": mesa que não existe não recebe pedido de outra mesa
  const mesa = dados.mesas.find((m) => m.numero === Number(numero));
  const servicoLigado = barraca.servico_percentual > 0;

  const temVeg = produtos.some((p) => p.vegetariano || p.vegano);
  const categorias = useMemo(
    () => [...categoriasDe(produtos), ...(temVeg ? [ABA_VEG] : [])],
    [produtos, temVeg],
  );
  const [folha, setFolha] = useState<FolhaAberta>(null);
  const [abaEscolhida, setAba] = useState<string>("");
  const aba = abaEscolhida || categorias[0] || "";
  const carrinho = useCarrinho(produtos);
  const [escolhendo, setEscolhendo] = useState<Produto | null>(null);
  const [busca, setBusca] = useState("");
  const termo = normalizarBusca(busca);
  const [caixinha, setCaixinha] = useState(0);
  const [outroValor, setOutroValor] = useState("");
  const [garcomId, setGarcomId] = useState<string>("");
  const [forma, setForma] = useState<Forma>("pix");
  const [enviando, setEnviando] = useState(false);
  const [erroGarcom, setErroGarcom] = useState(false);
  const [aviso, setAviso] = useState("");
  // pedido do Pix em aberto (criado, esperando o "Pronto, paguei")
  const [pixAberto, setPixAberto] = useState<{
    id: string;
    total: number;
    pendente: boolean;
  } | null>(null);
  const [acompanhado, setAcompanhado] = useState<Acompanhado | null>(null);
  const [recado, setRecado] = useState<Recado | null>(null);
  // avaliação: aparece depois do primeiro pedido enviado, uma vez por dia neste aparelho
  const chaveAvaliacao = `boramar:avaliou:${slug}:${diaLocal()}`;
  const [pediuAvaliacao, setPediuAvaliacao] = useState(false);
  const [versaoMesa, setVersaoMesa] = useState(0);

  const idSeguido = pixAberto?.id ?? acompanhado?.id ?? "";
  const situacao = useSituacaoPedido(idSeguido, !!idSeguido);
  const mesaInfo = useSituacaoMesa(slug, mesa?.id, versaoMesa);
  const atualizarMesa = () => setVersaoMesa((v) => v + 1);

  // atualiza a conta da mesa quando o pedido acompanhado muda de etapa
  const statusSeguido = situacao?.status;
  useEffect(() => {
    if (statusSeguido) setVersaoMesa((v) => v + 1);
  }, [statusSeguido]);

  // acompanha a fila de reenvio para tirar o aviso "Enviando…" quando entrar
  const [, forcar] = useState(0);
  useEffect(() => assinarFila(() => forcar((n) => n + 1)), []);
  const naFila = pedidosPendentes() > 0;

  const linhas = carrinho.linhas;
  const consumo = carrinho.total;
  const caixinhaUsada = servicoLigado ? 0 : caixinha;
  const totalPedido = consumo + caixinhaUsada;

  const comEscolhas = (p: Produto) => p.opcoes.some((g) => g.itens.length > 0);
  const podePedir = (p: Produto) => p.disponivel && temEscolhaPossivel(p.opcoes);
  /** item com escolhas abre a folha; sem escolhas entra direto */
  const pedirMais = (p: Produto) => (comEscolhas(p) ? setEscolhendo(p) : carrinho.adicionar(p));

  // indicadores do piloto: abriu o cardápio, pôs o primeiro item, abriu o pedido
  const mesaId = mesa?.id;
  useEffect(() => {
    if (mesaId) registrarUso(slug, "abriu", { mesaId });
  }, [slug, mesaId]);
  const temItens = carrinho.quantidadeTotal > 0;
  useEffect(() => {
    if (temItens && mesaId) registrarUso(slug, "adicionou", { mesaId });
  }, [temItens, slug, mesaId]);
  useEffect(() => {
    if (folha === "pedido" && mesaId) registrarUso(slug, "abriu_pedido", { mesaId });
  }, [folha, slug, mesaId]);

  // sem itens, a folha do pedido não tem o que mostrar
  useEffect(() => {
    if (folha === "pedido" && linhas.length === 0) setFolha(null);
  }, [folha, linhas.length]);

  function limparPedido() {
    carrinho.limpar();
    setCaixinha(0);
    setOutroValor("");
    setAviso("");
  }

  async function enviar() {
    if (!mesa) return;
    if (caixinhaUsada > 0 && !garcomId) {
      setErroGarcom(true);
      return;
    }
    setErroGarcom(false);
    setAviso("");
    setEnviando(true);
    const r = await criarPedido({
      slug,
      mesa_id: mesa.id,
      garcom_id: garcomId || null,
      origem: "cliente",
      gorjeta: caixinhaUsada,
      forma_pagamento: forma,
      linhas: linhas.map((l) => ({
        produto: l.produto,
        quantidade: l.quantidade,
        escolhas: l.escolhas,
        obs: l.obs,
      })),
    });
    setEnviando(false);
    const motivo = motivoDoErro(r);
    if (motivo) registrarUso(slug, "erro", { mesaId: mesa.id, detalhe: motivo });
    const problema = idioma === "pt" ? avisoDoPedido(r) : avisoTraduzido(r, t);
    if (problema) {
      setAviso(problema);
      if (!r.pendente && "resultado" in r && !r.resultado.ok) {
        if (r.resultado.motivo === "garcom") setErroGarcom(true);
        // algo acabou: busca o cardápio atualizado (itens que acabaram saem do carrinho)
        if (r.resultado.motivo === "indisponivel" || r.resultado.motivo === "escolha")
          dados.recarregar();
      }
      return;
    }
    registrarUso(slug, "enviou", { mesaId: mesa.id, detalhe: forma });
    if (!jaRespondeu(chaveAvaliacao)) {
      marcarRespondido(chaveAvaliacao);
      setPediuAvaliacao(true);
    }
    novoPedidoNaVisita();
    const total =
      !r.pendente && "resultado" in r && r.resultado.ok ? r.resultado.total : totalPedido;
    setRecado(null);
    if (forma === "pix") {
      setPixAberto({ id: r.id, total, pendente: r.pendente });
      setFolha("pix");
      return;
    }
    // cartão ou conta: o pedido já foi; volta ao cardápio acompanhando
    setAcompanhado({ id: r.id, forma, pendente: r.pendente });
    limparPedido();
    atualizarMesa();
    setFolha(null);
  }

  function pagouPix() {
    if (!pixAberto) return;
    if (!pixAberto.pendente) void avisarQuePagouPedido(pixAberto.id);
    setAcompanhado({ id: pixAberto.id, forma: "pix", pendente: pixAberto.pendente });
    setPixAberto(null);
    limparPedido();
    atualizarMesa();
    setFolha(null);
  }

  if (!dados.pronto) {
    return (
      <div className="min-h-screen">
        <AppHeader subtitulo={t("Carregando")} />
        <p className="mx-auto max-w-3xl px-4 pt-8 text-xl font-semibold">
          {t("Carregando o cardápio…")}
        </p>
      </div>
    );
  }

  if (dados.erro) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="mx-auto max-w-3xl px-4 pt-8">
          <p className="text-xl font-semibold">{t("O cardápio não abriu. Confere a internet?")}</p>
          <button
            onClick={() => dados.recarregar()}
            className="btn-base mt-4 bg-espuma text-mar-texto"
          >
            {t("Tentar de novo")}
          </button>
        </main>
      </div>
    );
  }

  if (!dados.existe || !barraca.ativa) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <p className="mx-auto max-w-3xl px-4 pt-8 text-xl font-semibold">
          {t("Esta barraca não está recebendo pedidos agora.")}
        </p>
      </div>
    );
  }

  if (!mesa) {
    return (
      <div className="min-h-screen">
        <AppHeader titulo={barraca.nome} />
        <main className="mx-auto max-w-3xl px-4 pt-8">
          <h1 className="text-2xl">{t("Não achamos a mesa {n} aqui.", { n: numero })}</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {t("Chama o garçom que ele anota seu pedido.")}
          </p>
        </main>
        <SuporteWhatsApp numero={barraca.whatsapp_suporte} />
      </div>
    );
  }

  const emAberto = mesaInfo?.emAberto ?? 0;
  const servicoPendente = mesaInfo?.servico.pendente ?? 0;
  const visiveis = produtos.filter((p) =>
    termo
      ? combinaBusca(p, termo)
      : aba === ABA_VEG
        ? p.vegetariano || p.vegano
        : p.categoria === aba,
  );
  // os que acabaram vão para o fim da lista
  const ordenados = [...visiveis.filter(podePedir), ...visiveis.filter((p) => !podePedir(p))];

  // pílula flutuante embaixo: pedido, conta ou serviço
  const pilula =
    !folha && !escolhendo
      ? linhas.length > 0
        ? "pedido"
        : emAberto > 0
          ? "conta"
          : servicoPendente > 0
            ? "servico"
            : null
      : null;

  return (
    <div className="min-h-screen pb-32">
      <AppHeader
        titulo={barraca.nome}
        linha2={barraca.cidade ? `${barraca.cidade}` : undefined}
        subtitulo={t("Mesa {n}", { n: mesa.numero })}
      />

      <main className="mx-auto max-w-3xl">
        <div className="flex justify-end px-4 pt-3">
          <SeletorIdioma />
        </div>
        {acompanhado && (
          <Acompanhamento
            situacao={situacao}
            acompanhado={acompanhado}
            naFila={naFila && acompanhado.pendente}
            aoFechar={() => setAcompanhado(null)}
          />
        )}
        {barraca.regras.ativo && !acompanhado && (
          <PrecoCombinado
            regras={barraca.regras}
            servicoPercentual={barraca.servico_percentual}
            produtos={produtos}
          />
        )}
        {acompanhado && pediuAvaliacao && (
          <div className="mx-4 mt-3">
            <Avaliacao
              pergunta={t("Como foi pedir pelo celular?")}
              dicaComentario={t("Quer contar algo? O que achou fácil ou difícil (opcional)")}
              aoEnviar={(nota, comentario) =>
                enviarAvaliacao(slug, "cliente", nota, comentario, mesa.id)
              }
              aoDispensar={() => {
                marcarRespondido(chaveAvaliacao);
                setPediuAvaliacao(false);
              }}
            />
          </div>
        )}
        {recado && (
          <div className="card-praia surge mx-4 mt-4 flex items-start gap-3 p-4">
            <div className="flex-1">
              <p className="font-display text-lg font-semibold">{recado.titulo}</p>
              <p className="text-sm text-muted-foreground">{recado.texto}</p>
            </div>
            <button
              onClick={() => setRecado(null)}
              aria-label={t("Fechar recado")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground"
            >
              <IconeFechar width={18} height={18} />
            </button>
          </div>
        )}

        <div className="px-4 pt-6">
          <h1 className="text-[30px] leading-tight">{t("O que vai ser hoje?")}</h1>
          <BuscaCardapio valor={busca} aoMudar={setBusca} />
        </div>

        {!termo && (
          <div
            className="sticky top-0 z-30 flex gap-1 overflow-x-auto bg-[rgba(255,251,244,.86)] px-3 py-3 backdrop-blur-md"
            role="tablist"
            aria-label={t("Categorias")}
          >
            {categorias.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={aba === c}
                onClick={() => setAba(c)}
                className={`h-12 shrink-0 rounded-full px-[18px] text-[17px] ${
                  aba === c
                    ? "bg-espuma font-semibold text-mar-texto"
                    : "text-muted-foreground hover:bg-card"
                }`}
              >
                {c === ABA_VEG ? t(ABA_VEG) : nomeCategoria(idioma, c)}
              </button>
            ))}
          </div>
        )}

        <ul className="grid gap-2.5 px-4 pt-1">
          {termo && (
            <li className="px-1 text-sm text-muted-foreground">
              {visiveis.length
                ? t(visiveis.length === 1 ? "{n} item encontrado" : "{n} itens encontrados", {
                    n: visiveis.length,
                  })
                : t("Nada com esse nome. Tenta outra palavra ou escolha uma categoria.")}
            </li>
          )}
          {!termo && aba === ABA_VEG && (
            <li className="px-1 text-sm text-muted-foreground">
              {t(
                "Itens que a barraca marcou como vegetarianos ou veganos. Na dúvida, pergunte ao garçom.",
              )}
            </li>
          )}
          {ordenados.map((p) =>
            podePedir(p) ? (
              <li key={p.id} className="card-praia flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[19px] font-semibold leading-tight">
                      {p.nome}
                    </span>
                    <SelosVeg produto={p} />
                  </div>
                  <DicaItem nome={p.nome} />
                  {p.descricao && (
                    <p className="mt-0.5 text-sm text-muted-foreground">{p.descricao}</p>
                  )}
                  <p className="mt-1 text-base">
                    {comEscolhas(p) ? t("a partir de ") : ""}
                    {formatarReal(p.preco)}
                  </p>
                  {comEscolhas(p) && carrinho.quantidadeDo(p.id) > 0 && (
                    <p className="mt-1 text-sm font-semibold text-mar-texto">
                      {t("{n} no pedido", { n: carrinho.quantidadeDo(p.id) })}
                    </p>
                  )}
                </div>
                {comEscolhas(p) ? (
                  <button
                    onClick={() => pedirMais(p)}
                    className="btn-base shrink-0 bg-sol-claro px-[18px] text-sol-texto"
                  >
                    {t("Escolher")}
                  </button>
                ) : carrinho.quantidadeDo(p.id) ? (
                  <div className="surge flex shrink-0 items-center rounded-full bg-sol-claro text-sol-texto">
                    <button
                      aria-label={t("Tirar um {nome}", { nome: p.nome })}
                      onClick={() => carrinho.tirarDoProduto(p.id)}
                      className="flex h-12 w-12 items-center justify-center"
                    >
                      <IconeMenos />
                    </button>
                    <span className="min-w-5 text-center font-display text-lg font-semibold text-foreground">
                      {carrinho.quantidadeDo(p.id)}
                    </span>
                    <button
                      aria-label={t("Mais um {nome}", { nome: p.nome })}
                      onClick={() => pedirMais(p)}
                      className="flex h-12 w-12 items-center justify-center"
                    >
                      <IconeMais />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => pedirMais(p)}
                    className="btn-base shrink-0 bg-sol-claro px-[18px] text-sol-texto"
                  >
                    {t("Adicionar")}
                  </button>
                )}
              </li>
            ) : (
              <li
                key={p.id}
                className="flex items-center gap-3 rounded-3xl border border-dashed border-tracejado px-4 py-3.5 text-muted-foreground"
              >
                <div className="flex-1">
                  <p className="font-display text-lg font-medium leading-tight">{p.nome}</p>
                  <p className="text-[15px]">{formatarReal(p.preco)}</p>
                </div>
                <span className="rounded-full bg-perigo-claro px-3 py-1 text-sm font-semibold text-destructive">
                  {t("acabou")}
                </span>
              </li>
            ),
          )}
        </ul>
      </main>

      {pilula === "pedido" && (
        <BotaoFlutuante
          aoTocar={() => setFolha("pedido")}
          numero={carrinho.quantidadeTotal}
          texto={t("Ver meu pedido")}
          valor={formatarReal(consumo)}
          cheio
        />
      )}
      {pilula === "conta" && (
        <BotaoFlutuante
          aoTocar={() => {
            atualizarMesa();
            setFolha("conta");
          }}
          texto={t("Fechar a conta")}
          valor={formatarReal(emAberto)}
        />
      )}
      {pilula === "servico" && (
        <BotaoFlutuante
          aoTocar={() => setFolha("servico")}
          texto={t("Deixar o serviço do garçom")}
          valor={formatarReal(servicoPendente)}
        />
      )}

      {escolhendo && (
        <JanelaEscolhas
          produto={escolhendo}
          aoFechar={() => setEscolhendo(null)}
          aoConfirmar={(e, obs) => {
            carrinho.adicionar(escolhendo, e, obs);
            setEscolhendo(null);
          }}
        />
      )}

      {folha === "pedido" && (
        <Folha
          titulo={t("Seu pedido")}
          aoFechar={() => setFolha(null)}
          alta
          rodape={
            <button
              onClick={() => void enviar()}
              disabled={enviando}
              className="btn-base sombra-sol h-[58px] w-full bg-accent text-accent-foreground"
            >
              {enviando
                ? t("Enviando…")
                : forma === "pix"
                  ? t("Bora pagar no Pix · {valor}", { valor: formatarReal(totalPedido) })
                  : forma === "cartao"
                    ? t("Pedir e chamar o garçom")
                    : t("Pedir e pôr na conta")}
            </button>
          }
        >
          <ul>
            {linhas.map((l) => (
              <li key={l.chave} className="flex items-center gap-3 border-b border-border py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[17px]">
                    {l.quantidade}× {l.nome}
                  </p>
                  <CampoObs obs={l.obs} aoMudar={(o) => carrinho.definirObs(l.chave, o)} />
                </div>
                <span className="font-semibold">{formatarReal(l.preco * l.quantidade)}</span>
                <button
                  aria-label={t("Tirar um {nome}", { nome: l.nome })}
                  onClick={() => carrinho.tirar(l.chave)}
                  className="flex h-12 w-12 items-center justify-center rounded-full text-muted-foreground hover:bg-card"
                >
                  <IconeMenos />
                </button>
              </li>
            ))}
          </ul>

          {!servicoLigado && (
            <div className="mt-5">
              <p className="font-display text-lg font-semibold">{t("Quer deixar uma caixinha?")}</p>
              <p className="text-sm text-muted-foreground">
                {t("É opcional, e vai direto pro garçom.")}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[0, 2, 5, 10].map((v) => {
                  const marcado = caixinha === v && outroValor === "";
                  return (
                    <button
                      key={v}
                      aria-pressed={marcado}
                      onClick={() => {
                        setCaixinha(v);
                        setOutroValor("");
                        if (v === 0) setErroGarcom(false);
                      }}
                      className={`flex h-12 items-center gap-1.5 rounded-full px-4 ${
                        marcado
                          ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                          : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
                      }`}
                    >
                      {v === 0 ? t("Agora não") : formatarReal(v)}
                    </button>
                  );
                })}
                <input
                  inputMode="decimal"
                  placeholder={t("Outro valor")}
                  aria-label={t("Outro valor de caixinha")}
                  value={outroValor}
                  onChange={(e) => {
                    setOutroValor(e.target.value);
                    const n = Number(e.target.value.replace(",", "."));
                    setCaixinha(Number.isFinite(n) && n > 0 ? n : 0);
                  }}
                  className="h-12 w-32 rounded-full bg-card px-4 shadow-[0_1px_2px_rgba(18,59,82,.08)] outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
                />
              </div>
              {caixinha > 0 && (
                <EscolherGarcom
                  garcons={garcons}
                  escolhido={garcomId}
                  aoEscolher={(id) => {
                    setGarcomId(id);
                    setErroGarcom(false);
                  }}
                  erro={erroGarcom}
                />
              )}
            </div>
          )}

          <div className="flex items-baseline justify-between pt-4">
            <span className="font-display text-lg font-semibold">{t("Total")}</span>
            <span className="font-display text-[30px] font-semibold leading-none">
              {formatarReal(totalPedido)}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Sem taxa de aplicativo.")}
            {servicoLigado ? t(" O serviço do garçom fica pro final, sem pressa.") : ""}
          </p>
          {barraca.regras.ativo && barraca.regras.consumo_minimo > 0 && (
            <p className="mt-1 text-sm font-semibold text-mar-texto">
              {t("Consumo mínimo combinado: {valor} por mesa.", {
                valor: formatarReal(barraca.regras.consumo_minimo),
              })}
            </p>
          )}

          <p className="mb-2 mt-[22px] font-display text-lg font-semibold">
            {t("Como prefere pagar?")}
          </p>
          <div
            className="card-praia px-3.5 py-1"
            role="radiogroup"
            aria-label={t("Forma de pagamento")}
          >
            <OpcaoPagamento
              marcada={forma === "pix"}
              aoTocar={() => setForma("pix")}
              icone={<IconePix />}
              cor="bg-pix-claro text-pix-texto"
              titulo={t("Pix agora")}
              texto={t("Vai direto pra barraca")}
            />
            <OpcaoPagamento
              marcada={forma === "cartao"}
              aoTocar={() => setForma("cartao")}
              icone={<IconeCartao />}
              cor="bg-cartao-claro text-cartao-texto"
              titulo={t("Cartão com o garçom")}
              texto={t("Ele leva a maquininha até você")}
              ultima={!barraca.permite_pagar_final}
            />
            {barraca.permite_pagar_final && (
              <OpcaoPagamento
                marcada={forma === "final"}
                aoTocar={() => setForma("final")}
                icone={<IconeRelogio />}
                cor="bg-sol-claro text-sol-texto"
                titulo={t("Pôr na conta")}
                texto={t("Paga tudo no final")}
                ultima
              />
            )}
          </div>

          {aviso && (
            <p className="surge mt-4 rounded-2xl bg-perigo-claro p-3 font-semibold text-destructive">
              {aviso}
            </p>
          )}
        </Folha>
      )}

      {folha === "pix" && pixAberto && (
        <Folha
          titulo={t("Bora pagar no Pix")}
          subtitulo={
            <>
              {t("Mesa {n}", { n: mesa.numero })} ·{" "}
              <strong className="text-foreground">{formatarReal(pixAberto.total)}</strong>
            </>
          }
          rotuloFechar={t("Voltar ao pedido")}
          aoFechar={() => {
            setPixAberto(null);
            setFolha("pedido");
          }}
          alta
        >
          {naFila && pixAberto.pendente && <Calma />}
          {situacao && (situacao.status === "expirado" || situacao.status === "cancelado") && (
            <p className="mb-3 rounded-2xl bg-perigo-claro p-3 font-semibold text-destructive">
              {t("Esse pedido expirou. Sem problema, é só montar de novo.")}
            </p>
          )}
          <CaixaPix
            codigo={gerarCodigoPix({
              chave: barraca.chave_pix,
              nome: barraca.nome,
              cidade: barraca.cidade,
              valor: pixAberto.total,
              txid: pixAberto.id,
            })}
            valor={pixAberto.total}
            legenda={t("Pix para {nome}", { nome: barraca.nome })}
          />
          <PixDeFora />
          <button
            onClick={pagouPix}
            className="btn-base sombra-pix mt-4 h-[58px] w-full bg-success text-success-foreground"
          >
            <IconeOk width={22} height={22} />
            {t("Pronto, paguei")}
          </button>
          <Rachar valor={pixAberto.total} />
        </Folha>
      )}

      {folha === "conta" && (
        <Folha
          titulo={t("Sua conta")}
          subtitulo={t("Mesa {n}", { n: mesa.numero })}
          aoFechar={() => setFolha(null)}
          alta
        >
          {mesaInfo && mesaInfo.emAberto > 0 ? (
            <>
              <ul>
                {mesaInfo.itensEmAberto.map((i) => (
                  <li key={i.nome} className="border-b border-border py-2.5 text-[17px]">
                    {i.quantidade}× <NomeComObs nome={i.nome} />
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline justify-between pt-3.5">
                <span className="font-display text-lg font-semibold">{t("Total")}</span>
                <span className="font-display text-[30px] font-semibold leading-none">
                  {formatarReal(mesaInfo.emAberto)}
                </span>
              </div>
              {mesaInfo.fechamentoSolicitado ? (
                <p className="card-praia mt-4 p-4 font-semibold">
                  {t("A barraca já está conferindo seu Pix.")}
                </p>
              ) : (
                <>
                  <CaixaPix
                    codigo={gerarCodigoPix({
                      chave: barraca.chave_pix,
                      nome: barraca.nome,
                      cidade: barraca.cidade,
                      valor: mesaInfo.emAberto,
                    })}
                    valor={mesaInfo.emAberto}
                    legenda={t("Pix para {nome}", { nome: barraca.nome })}
                  />
                  <PixDeFora />
                  <button
                    onClick={async () => {
                      try {
                        await avisarQuePagouConta(slug, mesa.id);
                      } catch {
                        // sem sinal: a equipe confere pelo painel
                      }
                      atualizarMesa();
                      if (servicoLigado && mesaInfo.servico.pendente > 0) setFolha("servico");
                      else {
                        setFolha(null);
                        setRecado({
                          titulo: t("Valeu, até a próxima!"),
                          texto: t("A barraca vai conferir o Pix. Aproveita o resto do dia."),
                        });
                      }
                    }}
                    className="btn-base sombra-pix mt-4 h-[58px] w-full bg-success text-success-foreground"
                  >
                    <IconeOk width={22} height={22} />
                    {t("Pronto, paguei")}
                  </button>
                  <Rachar valor={mesaInfo.emAberto} />
                  <p className="mt-2 text-center text-sm text-muted-foreground">
                    {t("Prefere cartão ou dinheiro? É só chamar o garçom.")}
                  </p>
                </>
              )}
            </>
          ) : (
            <p className="card-praia p-4 font-semibold">
              {t("Nada em aberto por aqui. Tudo certo!")}
            </p>
          )}
        </Folha>
      )}

      {folha === "servico" && mesaInfo && (
        <ServicoDoGarcom
          slug={slug}
          mesaId={mesa.id}
          garcons={garcons}
          percentual={mesaInfo.servico.percentual}
          sugerido={mesaInfo.servico.pendente}
          aoFechar={() => setFolha(null)}
          aoTerminar={(nome) => {
            atualizarMesa();
            setFolha(null);
            setRecado({
              titulo: t("{nome} agradece!", { nome }),
              texto: t("Valeu pela preferência. Aproveita o resto do dia."),
            });
          }}
        />
      )}

      <SuporteWhatsApp
        numero={barraca.whatsapp_suporte}
        alto={!!pilula}
        aoTocar={() => registrarUso(slug, "ajuda", { mesaId: mesa.id, detalhe: "whatsapp" })}
      />
    </div>
  );
}

/** Pílula flutuante embaixo: "Ver meu pedido", "Fechar a conta"… */
function BotaoFlutuante({
  aoTocar,
  numero,
  texto,
  valor,
  cheio = false,
}: {
  aoTocar: () => void;
  numero?: number;
  texto: string;
  valor: string;
  cheio?: boolean;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-3xl px-4">
        <button
          onClick={aoTocar}
          className={`sobe flex h-[60px] w-full items-center gap-3 rounded-full pl-2 pr-[22px] text-foreground active:scale-[.98] ${
            cheio
              ? "bg-accent shadow-[0_10px_28px_rgba(255,138,61,.38)]"
              : "bg-card shadow-[0_10px_30px_rgba(18,59,82,.14)]"
          } ${numero === undefined ? "pl-[22px]" : ""}`}
        >
          {numero !== undefined && (
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-card font-display text-lg font-semibold">
              {numero}
            </span>
          )}
          <span className="flex-1 text-left text-[17px] font-semibold">{texto}</span>
          <span className="font-display text-lg font-semibold">{valor}</span>
        </button>
      </div>
    </div>
  );
}

/** Linha de forma de pagamento (lista de seleção com ícone e explicação). */
function OpcaoPagamento({
  marcada,
  aoTocar,
  icone,
  cor,
  titulo,
  texto,
  ultima = false,
}: {
  marcada: boolean;
  aoTocar: () => void;
  icone: React.ReactNode;
  cor: string;
  titulo: string;
  texto: string;
  ultima?: boolean;
}) {
  return (
    <button
      role="radio"
      aria-checked={marcada}
      onClick={aoTocar}
      className={`flex min-h-16 w-full items-center gap-3 text-left ${ultima ? "" : "border-b border-border"}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
        {icone}
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="text-sm text-muted-foreground">{texto}</span>
      </span>
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full ${
          marcada ? "bg-primary text-primary-foreground" : "ring-2 ring-inset ring-muted-foreground"
        }`}
      >
        {marcada && <IconeOk width={16} height={16} />}
      </span>
    </button>
  );
}

/** Acompanhamento do pedido no topo: Enviado → Em preparo → A caminho. */
function Acompanhamento({
  situacao,
  acompanhado,
  naFila,
  aoFechar,
}: {
  situacao: { status: string } | null;
  acompanhado: Acompanhado;
  naFila: boolean;
  aoFechar: () => void;
}) {
  const t = useT();
  const status = situacao?.status ?? "novo";
  // chegou na mesa: o acompanhamento sai sozinho
  useEffect(() => {
    if (status !== "entregue") return;
    const t = setTimeout(aoFechar, 6000);
    return () => clearTimeout(t);
  }, [status, aoFechar]);

  const encerrado = status === "expirado" || status === "cancelado";
  const [titulo, texto] = encerrado
    ? acompanhado.forma === "final"
      ? [t("Não deu pra abrir a conta"), t("Chama o garçom que ele resolve rapidinho.")]
      : [t("Esse pedido expirou"), t("O pagamento não chegou a tempo. É só montar de novo.")]
    : status === "novo"
      ? acompanhado.forma === "pix"
        ? [t("Pedido enviado!"), t("Assim que a barraca vir o Pix, já começa o preparo.")]
        : acompanhado.forma === "cartao"
          ? [t("Pedido enviado!"), t("Já já o garçom chega com a maquininha.")]
          : [t("Anotado!"), t("A barraca confirma sua mesa e já manda pra cozinha.")]
      : status === "pago"
        ? [t("Pedido na fila"), t("A cozinha já recebeu. Relaxa aí.")]
        : status === "em_preparo"
          ? [t("Tá saindo!"), t("A cozinha está preparando seu pedido.")]
          : status === "pronto"
            ? [t("Ficou pronto"), t("O garçom já leva até a sua mesa.")]
            : [t("Chegou!"), t("Bom proveito. Se quiser mais alguma coisa, é só pedir.")];
  const passo = { novo: 1, pago: 1, em_preparo: 2, pronto: 3, entregue: 3 }[status] ?? 1;

  return (
    <section
      className="card-praia surge mx-4 mt-4 p-4 shadow-[0_8px_24px_rgba(18,59,82,.08)]"
      aria-live="polite"
    >
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <p className="font-display text-lg font-semibold">{titulo}</p>
          <p className="text-sm text-muted-foreground">{texto}</p>
        </div>
        <button
          onClick={aoFechar}
          aria-label={t("Fechar acompanhamento")}
          className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground"
        >
          <IconeFechar width={18} height={18} />
        </button>
      </div>
      {!encerrado && (
        <ol className="mt-3 flex gap-1.5">
          {["Enviado", "Em preparo", "A caminho"].map((l, i) => (
            <li key={l} className="flex-1">
              <div
                className={`h-1.5 rounded-full ${i < passo ? "bg-success" : "bg-border"}`}
                aria-hidden
              />
              <p
                className={`mt-1.5 text-[13px] ${i < passo ? "font-semibold" : "text-muted-foreground"}`}
              >
                {t(l)}
              </p>
            </li>
          ))}
        </ol>
      )}
      {naFila && <Calma />}
    </section>
  );
}

function Calma() {
  const t = useT();
  return (
    <p className="mt-3 rounded-2xl bg-sol-claro p-3 text-sm font-semibold text-sol-texto">
      {t(
        "A internet deu uma oscilada, mas seu pedido está guardado e vai sozinho assim que o sinal voltar.",
      )}
    </p>
  );
}

function EscolherGarcom({
  garcons,
  escolhido,
  aoEscolher,
  erro,
}: {
  garcons: Array<{ id: string; nome: string }>;
  escolhido: string;
  aoEscolher: (id: string) => void;
  erro?: boolean;
}) {
  const t = useT();
  return (
    <div className="mt-4">
      <p className="font-display text-lg font-semibold">{t("Quem te atendeu?")}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {garcons.map((g) => {
          const marcado = escolhido === g.id;
          return (
            <button
              key={g.id}
              aria-pressed={marcado}
              onClick={() => aoEscolher(marcado ? "" : g.id)}
              className={`flex h-12 items-center gap-1.5 rounded-full px-4 ${
                marcado
                  ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                  : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
              }`}
            >
              {marcado && <IconeOk width={18} height={18} />}
              {g.nome}
            </button>
          );
        })}
      </div>
      {erro && (
        <p className="mt-2 font-semibold text-destructive">
          {t("Toca no nome de quem te atendeu, assim o valor vai certinho pra pessoa.")}
        </p>
      )}
    </div>
  );
}

/** QR Code + "copiar código". */
function CaixaPix({ codigo, valor, legenda }: { codigo: string; valor: number; legenda: string }) {
  const t = useT();
  const [qr, setQr] = useState("");
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!codigo) return;
    let ativo = true;
    void QRCode.toDataURL(codigo, { width: 320, margin: 1, color: { dark: "#17407A" } }).then(
      (url) => {
        if (ativo) setQr(url);
      },
    );
    return () => {
      ativo = false;
    };
  }, [codigo]);
  return (
    <div className="card-praia mt-2 flex flex-col items-center gap-3 p-[18px]">
      {qr ? (
        <img
          src={qr}
          alt={t("QR Code do Pix, {valor}", { valor: formatarReal(valor) })}
          className="h-[190px] w-[190px] rounded-[14px]"
        />
      ) : (
        <div className="h-[190px] w-[190px] animate-pulse rounded-[14px] bg-muted" />
      )}
      <p className="text-center text-sm text-muted-foreground">
        {t("Abre o app do banco e lê o QR, ou copia o código. O valor já vem certinho.")}
      </p>
      <button
        onClick={() => {
          void navigator.clipboard?.writeText(codigo);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2500);
        }}
        className="btn-base bg-espuma px-5 text-mar-texto"
      >
        {copiado ? <IconeOk width={18} height={18} /> : <IconeCopiar width={18} height={18} />}
        {copiado ? t("Código copiado") : t("Copiar código Pix")}
      </button>
      <p className="text-center text-[13px] text-muted-foreground">{legenda}</p>
    </div>
  );
}

/** "Vai rachar?": conta de cabeça, o Pix continua um só. */
function Rachar({ valor }: { valor: number }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [pessoas, setPessoas] = useState(2);
  const porPessoa = Math.ceil((valor * 100) / pessoas) / 100;
  return (
    <div className="mt-1">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="h-12 w-full font-semibold text-mar-texto"
      >
        {t("Vai rachar?")}
      </button>
      {aberto && (
        <div className="card-praia surge p-4">
          <p className="font-semibold">{t("Dividir por quantos?")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                aria-pressed={pessoas === n}
                onClick={() => setPessoas(n)}
                className={`h-12 min-w-12 rounded-full px-4 font-display text-lg font-semibold ${
                  pessoas === n
                    ? "bg-espuma text-mar-texto ring-2 ring-inset ring-primary"
                    : "bg-background"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-3 font-display text-2xl font-semibold">
            {t("{valor} cada", { valor: formatarReal(porPessoa) })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("É só uma conta de cabeça: o Pix continua um só, de {valor}.", {
              valor: formatarReal(valor),
            })}
          </p>
        </div>
      )}
    </div>
  );
}

/** Serviço do garçom na saída: valor sugerido, quem atendeu e Pix direto pra ele. */
function ServicoDoGarcom({
  slug,
  mesaId,
  garcons,
  percentual,
  sugerido,
  aoFechar,
  aoTerminar,
}: {
  slug: string;
  mesaId: string;
  garcons: Array<{ id: string; nome: string }>;
  percentual: number;
  sugerido: number;
  aoFechar: () => void;
  aoTerminar: (nomeDoGarcom: string) => void;
}) {
  const t = useT();
  const [valor, setValor] = useState(sugerido);
  const [outro, setOutro] = useState("");
  const [garcomId, setGarcomId] = useState(garcons.length === 1 ? garcons[0]!.id : "");
  const [pix, setPix] = useState<{ nome: string; codigo: string } | null | "sem_chave">(null);
  const [buscando, setBuscando] = useState(false);
  const nome = garcons.find((g) => g.id === garcomId)?.nome ?? t("O garçom");

  return (
    <Folha
      titulo={t("Serviço do garçom")}
      subtitulo={t("É opcional, e faz diferença pra quem te atendeu.")}
      aoFechar={aoFechar}
      rotuloFechar={t("Agora não")}
      alta
      rodape={
        !pix ? (
          <button
            disabled={!garcomId || !(valor > 0) || buscando}
            onClick={async () => {
              setBuscando(true);
              try {
                const r = await pixServicoDoGarcom(slug, garcomId, valor);
                setPix(r ?? "sem_chave");
              } catch {
                setPix("sem_chave");
              } finally {
                setBuscando(false);
              }
            }}
            className="btn-base sombra-sol h-[58px] w-full bg-accent text-accent-foreground"
          >
            {buscando
              ? t("Um instante…")
              : t("Deixar {valor} no Pix", { valor: formatarReal(valor) })}
          </button>
        ) : undefined
      }
    >
      {!pix && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              aria-pressed={valor === sugerido && outro === ""}
              onClick={() => {
                setValor(sugerido);
                setOutro("");
              }}
              className={`flex h-12 items-center gap-1.5 rounded-full px-4 ${
                valor === sugerido && outro === ""
                  ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                  : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
              }`}
            >
              {formatarReal(sugerido)} ({percentual}%)
            </button>
            <input
              inputMode="decimal"
              placeholder={t("Outro valor")}
              aria-label={t("Outro valor de serviço")}
              value={outro}
              onChange={(e) => {
                setOutro(e.target.value);
                const n = Number(e.target.value.replace(",", "."));
                setValor(Number.isFinite(n) && n > 0 ? n : 0);
              }}
              className="h-12 w-32 rounded-full bg-card px-4 shadow-[0_1px_2px_rgba(18,59,82,.08)] outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
            />
          </div>
          <EscolherGarcom garcons={garcons} escolhido={garcomId} aoEscolher={setGarcomId} />
        </>
      )}

      {pix === "sem_chave" && (
        <p className="card-praia p-4 font-semibold">
          {t(
            "Esse garçom ainda não tem Pix por aqui. Pode deixar direto com ele, no dinheiro ou no cartão.",
          )}
        </p>
      )}

      {pix && pix !== "sem_chave" && (
        <>
          <CaixaPix
            codigo={pix.codigo}
            valor={valor}
            legenda={t("Pix para {nome}", { nome: pix.nome })}
          />
          <button
            onClick={async () => {
              try {
                await avisarQuePagouServico(slug, mesaId, garcomId, valor);
              } catch {
                // sem sinal: segue mesmo assim
              }
              aoTerminar(nome);
            }}
            className="btn-base sombra-pix mt-4 h-[58px] w-full bg-success text-success-foreground"
          >
            <IconeOk width={22} height={22} />
            {t("Pronto, paguei")}
          </button>
        </>
      )}
    </Folha>
  );
}

/** Aviso de pedido que não entrou, no idioma do visitante. */
function avisoTraduzido(r: Parameters<typeof avisoDoPedido>[0], t: Tradutor): string | null {
  if (r.pendente) return null;
  if ("erro" in r) return t("Não deu para registrar o pedido. Tenta de novo ou chama o garçom.");
  const res = r.resultado;
  if (res.ok) return null;
  switch (res.motivo) {
    case "escolha":
      return t("Falta uma escolha em algum item. Confere e tenta de novo.");
    case "indisponivel":
      return t("Estes itens acabaram ou saíram do cardápio: {itens}.", {
        itens: res.itens.join(", "),
      });
    case "garcom":
      return t("Escolha quem atendeu para registrar a caixinha.");
    case "mesa":
      return t("Essa mesa não existe nesta barraca.");
    case "limite":
      return t("Sua conta já está em {valor}. Que tal acertar antes do próximo pedido?", {
        valor: formatarReal(res.emAberto),
      });
    case "final_desligado":
      return t("Aqui o pagamento é feito na hora. Escolha Pix ou cartão.");
    case "barraca":
      return t("Esta barraca não está recebendo pedidos agora.");
    default:
      return t("Pedido inválido. Confira os itens e tente de novo.");
  }
}
