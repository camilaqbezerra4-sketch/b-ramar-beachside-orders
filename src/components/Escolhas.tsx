import { useMemo, useState } from "react";
import { formatarReal } from "@/lib/store";
import {
  aplicarEscolhas,
  escolhasIniciais,
  limparObs,
  MAX_OBS,
  normalizarBusca,
  separarObs,
  temEscolhaPossivel,
  type Escolhas,
} from "@/lib/opcoes";
import type { Produto } from "@/lib/types";
import { Folha } from "@/components/Folha";
import { useT } from "@/lib/idioma";
import {
  IconeBusca,
  IconeFechar,
  IconeFolha,
  IconeMais,
  IconeMenos,
  IconeOk,
} from "@/components/Icones";

/** Uma linha do carrinho: o mesmo produto com escolhas diferentes vira linhas diferentes. */
export interface LinhaCarrinho {
  chave: string;
  produto: Produto;
  escolhas: Escolhas;
  quantidade: number;
  /** preço de uma unidade, já com as escolhas */
  preco: number;
  /** nome com as escolhas, ex.: "Caipirinha (Vodka · Maracujá + Morango)" */
  nome: string;
  /** observação do cliente, ex.: "pouco açúcar" */
  obs: string;
}

const chaveDe = (produtoId: string, escolhas: Escolhas, obs = "") =>
  obs +
  "|" +
  produtoId +
  "|" +
  Object.keys(escolhas)
    .sort()
    .map((g) => `${g}:${[...(escolhas[g] ?? [])].sort().join(",")}`)
    .join(";");

/** Carrinho com escolhas por item. */
export function useCarrinho(produtos: Produto[]) {
  const [itens, setItens] = useState<
    Array<{ chave: string; produtoId: string; escolhas: Escolhas; quantidade: number; obs: string }>
  >([]);

  const linhas = useMemo<LinhaCarrinho[]>(() => {
    const saida: LinhaCarrinho[] = [];
    for (const i of itens) {
      const produto = produtos.find((p) => p.id === i.produtoId);
      if (!produto || !produto.disponivel || i.quantidade <= 0) continue;
      const r = aplicarEscolhas(produto, i.escolhas);
      if (!r.ok) continue; // uma escolha acabou: some do carrinho
      saida.push({
        chave: i.chave,
        produto,
        escolhas: i.escolhas,
        quantidade: i.quantidade,
        preco: r.precoUnitario,
        nome: r.nome,
        obs: i.obs,
      });
    }
    return saida;
  }, [itens, produtos]);

  return {
    linhas,
    total: linhas.reduce((s, l) => s + l.preco * l.quantidade, 0),
    quantidadeTotal: linhas.reduce((s, l) => s + l.quantidade, 0),
    quantidadeDo: (produtoId: string) =>
      itens.filter((i) => i.produtoId === produtoId).reduce((s, i) => s + i.quantidade, 0),
    adicionar(produto: Produto, escolhas: Escolhas = {}, obsBruta = "") {
      const obs = limparObs(obsBruta);
      const chave = chaveDe(produto.id, escolhas, obs);
      setItens((atual) =>
        atual.some((i) => i.chave === chave)
          ? atual.map((i) => (i.chave === chave ? { ...i, quantidade: i.quantidade + 1 } : i))
          : [...atual, { chave, produtoId: produto.id, escolhas, quantidade: 1, obs }],
      );
    },
    /** muda a observação de uma linha (junta com outra linha igual, se houver) */
    definirObs(chave: string, obsBruta: string) {
      const obs = limparObs(obsBruta);
      setItens((atual) => {
        const linha = atual.find((i) => i.chave === chave);
        if (!linha || linha.obs === obs) return atual;
        const nova = chaveDe(linha.produtoId, linha.escolhas, obs);
        const resto = atual.filter((i) => i.chave !== chave);
        const igual = resto.find((i) => i.chave === nova);
        if (igual)
          return resto.map((i) =>
            i.chave === nova ? { ...i, quantidade: i.quantidade + linha.quantidade } : i,
          );
        return atual.map((i) => (i.chave === chave ? { ...i, chave: nova, obs } : i));
      });
    },
    /** tira uma unidade da linha */
    tirar(chave: string) {
      setItens((atual) =>
        atual
          .map((i) => (i.chave === chave ? { ...i, quantidade: i.quantidade - 1 } : i))
          .filter((i) => i.quantidade > 0),
      );
    },
    /** tira uma unidade da última linha desse produto */
    tirarDoProduto(produtoId: string) {
      setItens((atual) => {
        const ultima = [...atual].reverse().find((i) => i.produtoId === produtoId);
        if (!ultima) return atual;
        return atual
          .map((i) => (i.chave === ultima.chave ? { ...i, quantidade: i.quantidade - 1 } : i))
          .filter((i) => i.quantidade > 0);
      });
    },
    limpar() {
      setItens([]);
    },
  };
}

/** Folha para escolher bebida, frutas etc. antes de pôr o item no pedido. */
export function JanelaEscolhas({
  produto,
  aoConfirmar,
  aoFechar,
}: {
  produto: Produto;
  aoConfirmar: (escolhas: Escolhas, obs: string) => void;
  aoFechar: () => void;
}) {
  const t = useT();
  const [escolhas, setEscolhas] = useState<Escolhas>(() => escolhasIniciais(produto.opcoes));
  const [obs, setObs] = useState("");
  const resultado = aplicarEscolhas(produto, escolhas);

  function tocar(grupoId: string, itemId: string, max: number) {
    setEscolhas((e) => {
      const atuais = e[grupoId] ?? [];
      if (atuais.includes(itemId)) return { ...e, [grupoId]: atuais.filter((x) => x !== itemId) };
      if (max === 1) return { ...e, [grupoId]: [itemId] };
      // no limite, a mais antiga sai e a nova entra
      if (atuais.length >= max) return { ...e, [grupoId]: [...atuais.slice(1), itemId] };
      return { ...e, [grupoId]: [...atuais, itemId] };
    });
  }

  return (
    <Folha
      titulo={produto.nome}
      subtitulo={produto.descricao || undefined}
      aoFechar={aoFechar}
      rodape={
        <div className="flex items-center gap-3.5">
          <div className="min-w-0 flex-1 pl-1.5">
            <p className="truncate text-sm text-muted-foreground">
              {resultado.ok ? resultado.detalhe || produto.nome : resultado.erro}
            </p>
            <p className="font-display text-[22px] font-semibold leading-tight">
              {formatarReal(resultado.ok ? resultado.precoUnitario : produto.preco)}
            </p>
          </div>
          {resultado.ok ? (
            <button
              onClick={() => aoConfirmar(escolhas, obs)}
              className="btn-base sombra-sol h-14 bg-accent px-6 text-accent-foreground"
            >
              {t("Pôr no pedido")}
            </button>
          ) : (
            <span className="flex h-14 items-center rounded-full border border-dashed border-tracejado px-5 text-muted-foreground">
              {t("Pôr no pedido")}
            </span>
          )}
        </div>
      }
    >
      <div className="grid gap-[22px]">
        {produto.opcoes.map((g) => {
          if (g.itens.length === 0) return null;
          const marcados = escolhas[g.id] ?? [];
          const acabaram = g.itens.filter((i) => !i.disponivel);
          // lista curta: o que acabou aparece como pílula tracejada; lista longa: numa linha só
          const acabouEmLinha = g.itens.length > 5;
          return (
            <section key={g.id}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h3 className="text-lg">{g.nome}</h3>
                <span className="text-sm text-muted-foreground">
                  {g.max === 1
                    ? g.min
                      ? t("escolha uma")
                      : t("opcional")
                    : t("até {n}", { n: g.max }) +
                      (g.precoMistura > 0
                        ? t(" · misturar + {valor}", { valor: formatarReal(g.precoMistura) })
                        : t(" · misturar sai pelo mesmo preço"))}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {g.itens.map((i) => {
                  if (!i.disponivel) {
                    if (acabouEmLinha) return null;
                    return (
                      <span
                        key={i.id}
                        className="flex h-12 items-center gap-1.5 rounded-full border border-dashed border-tracejado px-4 text-muted-foreground"
                      >
                        {i.nome}
                        <span className="text-sm font-semibold text-destructive">
                          {t("acabou")}
                        </span>
                      </span>
                    );
                  }
                  const marcado = marcados.includes(i.id);
                  return (
                    <button
                      key={i.id}
                      onClick={() => tocar(g.id, i.id, g.max)}
                      aria-pressed={marcado}
                      className={`flex h-12 items-center gap-1.5 rounded-full px-4 ${
                        marcado
                          ? "bg-espuma font-semibold text-mar-texto ring-2 ring-inset ring-primary"
                          : "bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
                      }`}
                    >
                      {marcado && <IconeOk width={18} height={18} />}
                      {i.nome}
                      {i.apelido ? <span className="opacity-80">({i.apelido})</span> : null}
                      {i.preco > 0 ? <span>+ {formatarReal(i.preco)}</span> : null}
                    </button>
                  );
                })}
              </div>
              {acabouEmLinha && acabaram.length > 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  <span className="font-semibold text-destructive">{t("Acabou hoje:")}</span>{" "}
                  {acabaram.map((i) => i.nome.toLowerCase()).join(", ")}.
                </p>
              )}
            </section>
          );
        })}
        <label className="block">
          <span className="flex items-baseline gap-2">
            <span className="font-display text-lg font-semibold">{t("Observação")}</span>
            <span className="text-sm text-muted-foreground">{t("opcional")}</span>
          </span>
          <input
            value={obs}
            onChange={(e) => setObs(e.target.value.slice(0, MAX_OBS))}
            placeholder={t("Ex.: pouco açúcar")}
            className="mt-2.5 h-[52px] w-full rounded-[18px] bg-card px-4 text-base shadow-[0_1px_2px_rgba(18,59,82,.08)] outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
          />
        </label>
      </div>
    </Folha>
  );
}

/** Etiquetas de vegetariano / vegano. */
export function SelosVeg({ produto }: { produto: Produto }) {
  const t = useT();
  if (!produto.vegano && !produto.vegetariano) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-pix-claro px-2.5 py-0.5 align-middle text-[13px] font-semibold text-pix-texto">
      <IconeFolha width={13} height={13} />
      {produto.vegano ? t("vegano") : t("vegetariano")}
    </span>
  );
}

/** Lista de itens para a equipe lançar pedido (caixa e garçom), com escolhas. */
export function ItensParaLancar({
  produtos,
  carrinho,
}: {
  produtos: Produto[];
  carrinho: ReturnType<typeof useCarrinho>;
}) {
  const [escolhendo, setEscolhendo] = useState<Produto | null>(null);
  const [busca, setBusca] = useState("");
  const comEscolhas = (p: Produto) => p.opcoes.some((g) => g.itens.length > 0);
  const termo = normalizarBusca(busca);
  const visiveis = termo ? produtos.filter((p) => combinaBusca(p, termo)) : produtos;
  const categorias = [...new Set(visiveis.map((p) => p.categoria))];

  return (
    <>
      {carrinho.linhas.length > 0 && (
        <ul className="card-praia mt-5 divide-y divide-border p-3">
          {carrinho.linhas.map((l) => (
            <li key={l.chave} className="flex items-center gap-2 py-2 text-base">
              <span className="min-w-0 flex-1 font-semibold">
                {l.quantidade}× {l.nome}
                <CampoObs obs={l.obs} aoMudar={(o) => carrinho.definirObs(l.chave, o)} />
              </span>
              <span className="font-bold">{formatarReal(l.preco * l.quantidade)}</span>
              <button
                aria-label={`Tirar um ${l.nome}`}
                onClick={() => carrinho.tirar(l.chave)}
                className="btn-base h-11 w-11 px-0 text-muted-foreground"
              >
                <IconeMenos />
              </button>
            </li>
          ))}
        </ul>
      )}

      <BuscaCardapio valor={busca} aoMudar={setBusca} />

      {categorias.map((c) => {
        const daCategoria = visiveis.filter(
          (p) => p.categoria === c && p.disponivel && temEscolhaPossivel(p.opcoes),
        );
        if (!daCategoria.length) return null;
        return (
          <section key={c} className="mt-5">
            <h3 className="text-xl font-bold">{c}</h3>
            <div className="mt-2 grid gap-2">
              {daCategoria.map((p) => (
                <div key={p.id} className="card-praia flex items-center gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">
                      {p.nome}
                      <SelosVeg produto={p} />
                    </p>
                    <p className="text-base text-muted-foreground">
                      {comEscolhas(p) ? "a partir de " : ""}
                      {formatarReal(p.preco)}
                    </p>
                  </div>
                  <button
                    onClick={() => carrinho.tirarDoProduto(p.id)}
                    aria-label={`Tirar ${p.nome}`}
                    className="btn-base h-12 w-12 bg-sol-claro px-0 text-sol-texto"
                  >
                    <IconeMenos />
                  </button>
                  <span className="w-8 text-center text-lg font-bold">
                    {carrinho.quantidadeDo(p.id)}
                  </span>
                  <button
                    onClick={() => (comEscolhas(p) ? setEscolhendo(p) : carrinho.adicionar(p))}
                    aria-label={`Adicionar ${p.nome}`}
                    className="btn-base h-12 w-12 bg-sol-claro px-0 text-sol-texto"
                  >
                    <IconeMais />
                  </button>
                </div>
              ))}
            </div>
          </section>
        );
      })}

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
      {termo && categorias.length === 0 && (
        <p className="mt-4 text-lg font-semibold text-muted-foreground">
          Nada com “{busca.trim()}” no cardápio.
        </p>
      )}
    </>
  );
}

/** O produto combina com a busca (nome, categoria ou descrição; sem acento). */
export function combinaBusca(p: Produto, termo: string) {
  return normalizarBusca(`${p.nome} ${p.categoria} ${p.descricao}`).includes(termo);
}

/** Campo de busca do cardápio (pílula branca com lupa). */
export function BuscaCardapio({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const t = useT();
  return (
    <label className="mt-3.5 flex h-[52px] items-center gap-2.5 rounded-full bg-card pl-[18px] pr-1.5 text-muted-foreground shadow-[0_1px_2px_rgba(18,59,82,.06)] focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary">
      <IconeBusca className="shrink-0" />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={t("Buscar no cardápio")}
        aria-label={t("Buscar no cardápio")}
        className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none"
      />
      {valor && (
        <button
          onClick={() => aoMudar("")}
          aria-label={t("Limpar busca")}
          className="flex h-11 w-11 items-center justify-center rounded-full text-foreground"
        >
          <IconeFechar width={18} height={18} />
        </button>
      )}
    </label>
  );
}

/** Observação de uma linha do pedido: mostra, ou abre um campo para escrever. */
export function CampoObs({ obs, aoMudar }: { obs: string; aoMudar: (obs: string) => void }) {
  const t = useT();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(obs);
  if (editando)
    return (
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value.slice(0, MAX_OBS))}
        onBlur={() => {
          setEditando(false);
          aoMudar(texto);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        placeholder={t("Ex.: pouco açúcar, sem gelo")}
        aria-label={t("Observação")}
        className="mt-1 block w-full rounded-xl bg-card px-3 py-2 text-base ring-2 ring-inset ring-primary outline-none"
      />
    );
  return (
    <button
      onClick={() => {
        setTexto(obs);
        setEditando(true);
      }}
      className="mt-0.5 block text-left text-sm font-semibold text-mar-texto underline-offset-2 hover:underline"
    >
      {obs ? t("Obs: {obs} · mudar", { obs }) : t("+ observação")}
    </button>
  );
}

/** Nome de item do pedido com a observação destacada (cozinha, caixa, conta). */
export function NomeComObs({ nome }: { nome: string }) {
  const { nome: base, obs } = separarObs(nome);
  return (
    <>
      {base}
      {obs && (
        <span className="ml-1 rounded-lg bg-obs px-2 py-0.5 font-semibold text-foreground">
          Obs: {obs}
        </span>
      )}
    </>
  );
}
