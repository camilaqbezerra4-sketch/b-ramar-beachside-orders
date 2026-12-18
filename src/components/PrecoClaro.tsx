// Preço Claro (cliente) e modo turista: cartão "preço combinado" no topo do
// cardápio, seletor de idioma e guia de Pix para carteiras de fora.
import { useState } from "react";
import { formatarReal } from "@/lib/store";
import { definirIdioma, dica, IDIOMAS, useIdiomaDaTela, useT, type Idioma } from "@/lib/idioma";
import { ehAluguel, type Regras } from "@/lib/regras";
import type { Produto } from "@/lib/types";
import { IconeOk } from "@/components/Icones";

/** Cartão no topo do cardápio: o que é cobrado, combinado antes do pedido. */
export function PrecoCombinado({
  regras,
  servicoPercentual,
  produtos,
}: {
  regras: Regras;
  servicoPercentual: number;
  produtos: Produto[];
}) {
  const t = useT();
  const idioma = useIdiomaDaTela();
  const [aberto, setAberto] = useState(false);
  const aluguel = produtos.filter((p) => ehAluguel(p.categoria));
  const selos = [
    regras.consumo_minimo > 0
      ? t("Consumo mínimo: {valor}", { valor: formatarReal(regras.consumo_minimo) })
      : t("Sem consumo mínimo"),
    servicoPercentual > 0
      ? t("Serviço {n}% opcional", { n: servicoPercentual })
      : t("Sem taxa de serviço"),
    t("Sem taxa de app"),
  ];
  return (
    <section className="card-praia mx-4 mt-3 p-4" aria-label={t("Preço combinado")}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pix-claro text-pix-texto">
          <IconeOk width={20} height={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-tight">{t("Preço combinado")}</p>
          <p className="text-sm text-muted-foreground">
            {t("Vale o preço do cardápio. Nada entra na conta sem você pedir.")}
          </p>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {selos.map((s) => (
          <li
            key={s}
            className="rounded-full bg-espuma px-3 py-1 text-[13px] font-semibold text-mar-texto"
          >
            {s}
          </li>
        ))}
      </ul>
      <button
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="mt-2 h-11 text-[15px] font-semibold text-mar-texto"
      >
        {aberto ? t("Ver menos") : t("Ver as regras")}
      </button>
      {aberto && (
        <div className="surge grid gap-2 text-[15px]">
          <p>
            {regras.consumo_minimo > 0
              ? t("Consumo mínimo por mesa: {valor}.", {
                  valor: formatarReal(regras.consumo_minimo),
                })
              : t("Aqui não tem consumo mínimo.")}
          </p>
          <p>
            {servicoPercentual > 0
              ? t("Serviço do garçom: {n}% sugerido no final. É opcional.", {
                  n: servicoPercentual,
                })
              : t("Sem taxa de serviço. Caixinha, só se você quiser.")}
          </p>
          <p>{t("Pedir pelo celular não custa nada a mais.")}</p>
          {aluguel.length > 0 && (
            <div>
              <p>{t("Cobrado só se você pedir:")}</p>
              <ul className="mt-1 grid gap-0.5">
                {aluguel.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span>
                      {p.nome}
                      {dica(idioma, p.nome) && (
                        <span className="text-muted-foreground"> · {dica(idioma, p.nome)}</span>
                      )}
                    </span>
                    <span className="font-semibold">{formatarReal(p.preco)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {regras.aviso && (
            <p>
              <strong>{t("Aviso da casa:")}</strong> {regras.aviso}
            </p>
          )}
          <p>{t("Sua conta fica aqui no celular o tempo todo, item por item.")}</p>
          {regras.contato_procon && (
            <p className="text-sm text-muted-foreground">
              {t(
                "Dúvida ou problema com a conta? Fale com a barraca. Se precisar, Procon: {contato}.",
                { contato: regras.contato_procon },
              )}
            </p>
          )}
          {idioma !== "pt" && (
            <p className="text-sm text-muted-foreground">{t("Valores em reais (R$).")}</p>
          )}
        </div>
      )}
    </section>
  );
}

/** Pílula "PT · ES · EN" no topo da página do cliente. */
export function SeletorIdioma({ aoTrocar }: { aoTrocar?: (i: Idioma) => void }) {
  const idioma = useIdiomaDaTela();
  const t = useT();
  return (
    <div
      role="radiogroup"
      aria-label={t("Idioma")}
      className="flex rounded-full bg-card p-0.5 shadow-[0_1px_2px_rgba(18,59,82,.08)]"
    >
      {IDIOMAS.map((i) => (
        <button
          key={i.id}
          role="radio"
          aria-checked={idioma === i.id}
          aria-label={i.nome}
          lang={i.id}
          onClick={() => {
            definirIdioma(i.id);
            aoTrocar?.(i.id);
          }}
          className={`h-9 min-w-9 rounded-full px-2 text-[13px] font-semibold ${
            idioma === i.id ? "bg-espuma text-mar-texto" : "text-muted-foreground"
          }`}
        >
          {i.sigla}
        </button>
      ))}
    </div>
  );
}

/** Guia curto para quem paga o Pix com carteira de fora (só no modo turista). */
export function PixDeFora() {
  const t = useT();
  const idioma = useIdiomaDaTela();
  const [aberto, setAberto] = useState(false);
  if (idioma === "pt") return null;
  return (
    <div className="mt-3 rounded-2xl bg-sol-claro p-3 text-sol-texto">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="w-full text-left font-semibold"
      >
        {t("Vem de fora do Brasil?")}
      </button>
      {aberto && (
        <div className="surge mt-1.5 grid gap-1.5 text-sm">
          <p>
            {t(
              "Algumas carteiras digitais de fora conseguem pagar o QR do Pix, como Mercado Pago, Belo, Lemon e Ualá (Argentina) e carteiras ligadas ao Alipay+. Abra a sua, escolha pagar com QR ou Pix e leia este código. O valor na sua moeda aparece na carteira antes de confirmar.",
            )}
          </p>
          <p>
            {t(
              "Se a sua carteira não ler o código, chama o garçom: dá pra pagar no cartão ou em dinheiro.",
            )}
          </p>
        </div>
      )}
    </div>
  );
}

/** Pista do que é o item, embaixo do nome (só no modo turista). */
export function DicaItem({ nome }: { nome: string }) {
  const idioma = useIdiomaDaTela();
  const d = dica(idioma, nome);
  if (!d) return null;
  return <p className="mt-0.5 text-sm italic text-muted-foreground">{d}</p>;
}
