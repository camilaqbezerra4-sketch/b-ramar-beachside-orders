// Painel › Mais › Preço Claro: regras que o cliente vê antes de pedir e que
// saem no cardápio impresso.
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { formatarReal, salvarRegras } from "@/lib/store";
import { CATEGORIA_ALUGUEL, ehAluguel, type Regras } from "@/lib/regras";
import type { Produto } from "@/lib/types";

export function RegrasDaCasa({
  slug,
  regras,
  servicoPercentual,
  produtos,
}: {
  slug: string;
  regras: Regras;
  servicoPercentual: number;
  produtos: Produto[];
}) {
  const [rascunho, setRascunho] = useState(regras);
  const [minimo, setMinimo] = useState(regras.consumo_minimo ? String(regras.consumo_minimo) : "");
  const [estado, setEstado] = useState<"" | "salvando" | "salvo" | "erro">("");
  // quando o servidor devolve as regras salvas, o formulário acompanha
  const chave = JSON.stringify(regras);
  useEffect(() => {
    setRascunho(regras);
    setMinimo(regras.consumo_minimo ? String(regras.consumo_minimo) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const aluguel = produtos.filter((p) => ehAluguel(p.categoria));
  const mudou =
    JSON.stringify({ ...rascunho, consumo_minimo: numero(minimo) }) !== chave ||
    rascunho.ativo !== regras.ativo;

  async function salvar(proximo: Regras) {
    setEstado("salvando");
    setEstado((await salvarRegras(proximo)) ? "salvo" : "erro");
  }

  return (
    <div className="grid gap-4">
      <div className="card-praia grid gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="text-lg font-bold">Preço combinado no cardápio</p>
            <p className="text-sm text-muted-foreground">
              Um cartão no topo do cardápio mostra ao cliente, antes de pedir, o que é cobrado:
              consumo mínimo, serviço e aluguel. Ajuda a evitar discussão na hora da conta.
            </p>
          </div>
          <button
            role="switch"
            aria-checked={rascunho.ativo}
            aria-label="Mostrar o preço combinado para o cliente"
            onClick={() => {
              const proximo = {
                ...rascunho,
                consumo_minimo: numero(minimo),
                ativo: !rascunho.ativo,
              };
              setRascunho(proximo);
              void salvar(proximo);
            }}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
              rascunho.ativo ? "bg-success" : "bg-tracejado"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-card shadow transition-[left] ${
                rascunho.ativo ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
        <p className="text-sm font-semibold">
          {rascunho.ativo
            ? "Ligado: o cliente já vê o cartão."
            : "Desligado: o cliente não vê o cartão."}
        </p>
      </div>

      <div className="card-praia grid gap-3 p-4">
        <label className="grid gap-1">
          <span className="font-bold">Consumo mínimo por mesa</span>
          <span className="text-sm text-muted-foreground">
            Deixe vazio se não cobra. Se cobrar, o valor aparece para o cliente antes de pedir.
          </span>
          <input
            inputMode="decimal"
            value={minimo}
            onChange={(e) => setMinimo(e.target.value)}
            placeholder="Não cobra"
            className="rounded-xl border border-border bg-background px-3 py-3 text-lg font-semibold"
          />
        </label>
        <div className="grid gap-1">
          <span className="font-bold">Serviço do garçom</span>
          <span className="text-sm text-muted-foreground">
            {servicoPercentual > 0
              ? `${servicoPercentual}% sugerido no final, opcional para o cliente.`
              : "Não cobra serviço; o cliente pode deixar caixinha se quiser."}{" "}
            (Para mudar, fale com o suporte do BóraMar.)
          </span>
        </div>
        <label className="grid gap-1">
          <span className="font-bold">Aviso da casa (opcional)</span>
          <span className="text-sm text-muted-foreground">
            Uma frase curta, ex.: “Cooler próprio: taxa de R$ 20”.
          </span>
          <textarea
            value={rascunho.aviso}
            onChange={(e) => setRascunho({ ...rascunho, aviso: e.target.value.slice(0, 200) })}
            rows={2}
            className="rounded-xl border border-border bg-background px-3 py-3 text-base"
          />
        </label>
        <label className="grid gap-1">
          <span className="font-bold">Contato do Procon (opcional)</span>
          <span className="text-sm text-muted-foreground">
            Telefone ou site do Procon da sua cidade. Confira no site oficial antes de colocar.
          </span>
          <input
            value={rascunho.contato_procon}
            onChange={(e) =>
              setRascunho({ ...rascunho, contato_procon: e.target.value.slice(0, 60) })
            }
            className="rounded-xl border border-border bg-background px-3 py-3 text-base"
          />
        </label>
        <button
          disabled={!mudou || estado === "salvando"}
          onClick={() => void salvar({ ...rascunho, consumo_minimo: numero(minimo) })}
          className="btn-base bg-accent text-accent-foreground disabled:opacity-50"
        >
          {estado === "salvando" ? "Salvando…" : "Salvar regras"}
        </button>
        {estado === "salvo" && !mudou && (
          <p className="text-sm font-semibold text-success">Regras salvas.</p>
        )}
        {estado === "erro" && (
          <p className="text-sm font-semibold text-destructive">
            Não deu para salvar. Confere a internet e tenta de novo.
          </p>
        )}
      </div>

      <div className="card-praia grid gap-2 p-4">
        <p className="font-bold">Cadeira, guarda-sol, cooler</p>
        {aluguel.length ? (
          <ul className="grid gap-0.5 text-[15px]">
            {aluguel.map((p) => (
              <li key={p.id} className="flex justify-between">
                <span>{p.nome}</span>
                <span className="font-semibold">{formatarReal(p.preco)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Se cobra pelo uso, cadastre cada item no Cardápio, na categoria “{CATEGORIA_ALUGUEL}”.
            Eles aparecem no cartão do cliente como “cobrado só se você pedir”.
          </p>
        )}
      </div>

      <div className="card-praia grid gap-2 p-4">
        <p className="font-bold">Cardápio impresso</p>
        <p className="text-sm text-muted-foreground">
          Uma folha A4 com os itens, preços e estas regras, para deixar na barraca junto com o QR
          Code.
        </p>
        <Link to="/$slug/cardapio" params={{ slug }} className="btn-base bg-espuma text-mar-texto">
          Abrir cardápio para imprimir
        </Link>
      </div>
    </div>
  );
}

function numero(v: string) {
  const n = Number(v.replace(/\s|R\$/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}
