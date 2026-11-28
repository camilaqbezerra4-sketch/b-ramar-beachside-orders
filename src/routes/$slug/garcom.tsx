import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { TelaPin } from "@/components/PortaoPin";
import { ItensParaLancar, useCarrinho } from "@/components/Escolhas";
import {
  atualizarStatus,
  avisoDoPedido,
  confirmarPagamento,
  criarPedido,
  formatarReal,
  useDados,
} from "@/lib/store";

export const Route = createFileRoute("/$slug/garcom")({
  component: GarcomPage,
  head: () => ({
    meta: [
      { title: "Tela do Garçom · BóraMar" },
      {
        name: "description",
        content: "Lance pedidos, receba no cartão e entregue os pratos prontos.",
      },
      { property: "og:title", content: "Tela do Garçom · BóraMar" },
      {
        property: "og:description",
        content: "Lançamento de pedidos e entregas na palma da mão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function GarcomPage() {
  const { slug } = Route.useParams();
  const dados = useDados(slug);
  const { barraca, mesas, garcons, produtos, pedidos } = dados;
  const [lancando, setLancando] = useState(false);

  const nomeMesa = (id: string) => mesas.find((m) => m.id === id)?.numero ?? "?";

  const noCartao = pedidos.filter(
    (p) => !p.pago && p.status === "novo" && p.forma_pagamento === "cartao",
  );
  const prontos = pedidos.filter((p) => p.status === "pronto");

  if (!dados.pronto) {
    return (
      <div className="min-h-screen">
        <AppHeader subtitulo="Carregando" />
        <p className="mx-auto max-w-xl px-4 pt-8 text-xl font-semibold">Carregando…</p>
      </div>
    );
  }

  if (!dados.existe) {
    return (
      <div className="min-h-screen">
        <AppHeader subtitulo="Barraca" />
        <p className="mx-auto max-w-xl px-4 pt-8 text-xl font-semibold">
          Não encontramos esta barraca.
        </p>
      </div>
    );
  }

  if (!dados.liberado) {
    return <TelaPin slug={slug} titulo="Tela do Garçom" subtitulo="Garçom" />;
  }

  if (lancando) {
    return (
      <div className="min-h-screen">
        <AppHeader titulo={barraca.nome} subtitulo="Garçom" />
        <main className="mx-auto max-w-xl px-4 pt-5">
          <LancarPedidoGarcom aoFechar={() => setLancando(false)} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader titulo={barraca.nome} subtitulo="Garçom" />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-5">
        <button
          onClick={() => setLancando(true)}
          className="btn-base sombra-sol w-full bg-accent text-accent-foreground"
        >
          Lançar pedido
        </button>

        <h2 className="mt-6 text-2xl font-bold">Cobrar no cartão</h2>
        <div className="mt-3 grid gap-3">
          {noCartao.map((p) => (
            <div key={p.id} className="card-praia flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold">Mesa {nomeMesa(p.mesa_id)}</p>
                <p className="text-lg font-semibold">{formatarReal(p.total)}</p>
              </div>
              <button
                onClick={() => void confirmarPagamento(p.id)}
                className="btn-base bg-success text-success-foreground"
              >
                Recebi
              </button>
            </div>
          ))}
          {noCartao.length === 0 && (
            <p className="text-lg text-muted-foreground">Nada para cobrar agora.</p>
          )}
        </div>

        <h2 className="mt-6 text-2xl font-bold">Prontos pra entregar</h2>
        <div className="mt-3 grid gap-3">
          {prontos.map((p) => (
            <div key={p.id} className="card-praia flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold">Mesa {nomeMesa(p.mesa_id)}</p>
                <p className="text-base text-muted-foreground">
                  {p.itens.map((i) => `${i.quantidade}× ${i.nome_produto}`).join(", ")}
                </p>
              </div>
              <button
                onClick={() => void atualizarStatus(p.id, "entregue")}
                className="btn-base bg-espuma text-mar-texto"
              >
                Levou? Toque aqui
              </button>
            </div>
          ))}
          {prontos.length === 0 && (
            <p className="text-lg text-muted-foreground">Nenhum prato pronto agora.</p>
          )}
        </div>
      </main>
    </div>
  );

  function LancarPedidoGarcom({ aoFechar }: { aoFechar: () => void }) {
    const [mesaId, setMesaId] = useState(mesas[0]?.id ?? "");
    const [garcomId, setGarcomId] = useState(garcons[0]?.id ?? "");
    const [forma, setForma] = useState<"pix" | "cartao" | "final">("final");
    const carrinho = useCarrinho(produtos);
    const [enviando, setEnviando] = useState(false);

    const linhas = carrinho.linhas;
    const total = carrinho.total;

    const campo =
      "w-full rounded-xl border border-border bg-background px-3 py-3 text-lg font-semibold";

    return (
      <>
        <h1 className="text-[30px] leading-tight">Lançar pedido</h1>
        <div className="mt-4 grid gap-3">
          <select
            value={mesaId}
            onChange={(e) => setMesaId(e.target.value)}
            aria-label="Mesa"
            className={campo}
          >
            {[...mesas]
              .sort((a, b) => a.numero - b.numero)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  Mesa {m.numero}
                </option>
              ))}
          </select>
          <select
            value={garcomId}
            onChange={(e) => setGarcomId(e.target.value)}
            aria-label="Garçom"
            className={campo}
          >
            {garcons.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            {(["final", "pix", "cartao"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setForma(f)}
                aria-pressed={forma === f}
                className={`btn-base flex-1 border ${
                  forma === f
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card"
                }`}
              >
                {f === "final" ? "Na conta" : f === "pix" ? "Pix" : "Cartão"}
              </button>
            ))}
          </div>
        </div>

        <ItensParaLancar produtos={produtos} carrinho={carrinho} />

        <div className="sticky bottom-0 mt-6 grid gap-2 bg-background py-3">
          <p className="text-2xl font-bold">Total {formatarReal(total)}</p>
          <button
            disabled={enviando || linhas.length === 0 || !mesaId}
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
            className="btn-base bg-espuma text-mar-texto disabled:opacity-50"
          >
            {enviando ? "Enviando…" : "Enviar pedido"}
          </button>
          <button
            onClick={aoFechar}
            className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
          >
            Cancelar
          </button>
        </div>
      </>
    );
  }
}
