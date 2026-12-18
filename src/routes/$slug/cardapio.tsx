import { createFileRoute, Link } from "@tanstack/react-router";
import { NomeBoraMar, SimboloBoraMar } from "@/components/Icones";
import { formatarReal, useCardapio } from "@/lib/store";
import { ehAluguel } from "@/lib/regras";
import { categoriasDe } from "@/lib/types";

// Cardápio impresso (A4): itens, preços e as regras da casa. É o mesmo cardápio
// do QR Code, para quem prefere ler no papel.
export const Route = createFileRoute("/$slug/cardapio")({
  head: () => ({
    meta: [
      { title: "Cardápio para imprimir — BóraMar" },
      {
        name: "description",
        content: "Cardápio da barraca pronto para imprimir em A4, com preços e regras da casa.",
      },
    ],
  }),
  component: CardapioImpresso,
});

function CardapioImpresso() {
  const { slug } = Route.useParams();
  const { pronto, existe, barraca, produtos } = useCardapio(slug);
  if (!pronto) return <p className="p-6 text-xl font-semibold">Preparando o cardápio…</p>;
  if (!existe) return <p className="p-6 text-xl font-semibold">Barraca não encontrada.</p>;

  const regras = barraca.regras;
  const categorias = categoriasDe(produtos).filter((c) => produtos.some((p) => p.categoria === c));
  // aluguel por último, em destaque
  const ordem = [...categorias.filter((c) => !ehAluguel(c)), ...categorias.filter(ehAluguel)];
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Recife" });

  return (
    <div className="min-h-screen bg-white p-4 text-[#17407a] print:p-0">
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print {
          body { background: white !important; }
          .sem-impressao { display: none !important; }
        }
        .colunas { columns: 2; column-gap: 10mm; }
        .colunas section { break-inside: avoid; }
        @media (max-width: 640px) { .colunas { columns: 1; } }
      `}</style>

      <div className="sem-impressao mx-auto mb-5 flex max-w-3xl flex-wrap items-center gap-3">
        <h1 className="flex-1 text-[26px] leading-tight">Cardápio para imprimir</h1>
        <button
          onClick={() => window.print()}
          className="btn-base sombra-sol bg-accent text-accent-foreground"
        >
          Imprimir
        </button>
        <Link to="/$slug/painel" params={{ slug }} className="btn-base bg-espuma text-mar-texto">
          Voltar ao painel
        </Link>
      </div>

      <article className="mx-auto max-w-3xl">
        <header className="flex items-center gap-3 border-b-2 border-[#17407a] pb-3">
          <div className="flex-1">
            <p className="font-display text-[28px] font-bold leading-tight">{barraca.nome}</p>
            {barraca.cidade && <p className="text-sm">{barraca.cidade}</p>}
          </div>
          <div className="flex items-center gap-1.5">
            <SimboloBoraMar tamanho={26} />
            <NomeBoraMar className="text-lg" />
          </div>
        </header>

        <div className="colunas mt-4">
          {ordem.map((c) => (
            <section key={c} className="mb-4">
              <h2 className="border-b border-[#eadfcb] pb-1 font-display text-lg font-bold">
                {c}
                {ehAluguel(c) && (
                  <span className="text-sm font-normal"> · cobrado só se o cliente pedir</span>
                )}
              </h2>
              <ul className="mt-1">
                {produtos
                  .filter((p) => p.categoria === c)
                  .map((p) => (
                    <li key={p.id} className="flex items-baseline gap-2 py-0.5 text-[14px]">
                      <span>
                        {p.nome}
                        {p.vegano ? " (vegano)" : p.vegetariano ? " (vegetariano)" : ""}
                      </span>
                      <span className="flex-1 border-b border-dotted border-[#c9bfae]" />
                      <span className="font-semibold">
                        {p.opcoes.some((g) => g.itens.length > 0) ? "a partir de " : ""}
                        {formatarReal(p.preco)}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-2 rounded-2xl border-2 border-[#17407a] p-3 text-[14px] [break-inside:avoid]">
          <p className="font-display text-base font-bold">Preço combinado</p>
          <ul className="mt-1 grid gap-0.5">
            <li>
              {regras.consumo_minimo > 0
                ? `Consumo mínimo por mesa: ${formatarReal(regras.consumo_minimo)}.`
                : "Não cobramos consumo mínimo."}
            </li>
            <li>
              {barraca.servico_percentual > 0
                ? `Serviço do garçom: ${barraca.servico_percentual}% sugerido, opcional.`
                : "Não cobramos taxa de serviço. Caixinha é opcional."}
            </li>
            <li>Pedir pelo QR Code da mesa não custa nada a mais.</li>
            {regras.aviso && <li>{regras.aviso}</li>}
            <li>Formas de pagamento: Pix, cartão e dinheiro.</li>
            {regras.contato_procon && <li>Procon: {regras.contato_procon}</li>}
          </ul>
          <p className="mt-2 text-[12px]">
            Valores em reais. Cardápio atualizado em {hoje}; é o mesmo do QR Code da mesa.
          </p>
        </section>
      </article>
    </div>
  );
}
