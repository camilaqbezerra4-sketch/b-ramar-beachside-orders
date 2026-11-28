import { MODELO_RECIFE } from "@/lib/modelo-cardapio";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AbaCardapio, AbaEquipe } from "@/components/GestaoBarraca";
import { CampoChavePix } from "@/components/CampoChavePix";
import { analisarChavePix } from "@/lib/chave-pix";
import { useDados } from "@/lib/store";
import { normalizarSlug } from "@/lib/types";
import {
  atualizarBarraca,
  criarBarraca,
  entrarAdmin,
  listarBarracas,
  sairAdmin,
  salvarImportacao,
  type BarracaAdmin,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Administração — BóraMar" },
      {
        name: "description",
        content: "Cadastre e cuide das barracas atendidas pelo BóraMar.",
      },
      { property: "og:title", content: "Administração — BóraMar" },
      {
        property: "og:description",
        content: "Cadastro de barracas, cardápios, equipe e QR Codes.",
      },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [liberado, setLiberado] = useState<boolean | null>(null);
  const [barracas, setBarracas] = useState<BarracaAdmin[]>([]);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(false);
  const [selecionada, setSelecionada] = useState<BarracaAdmin | null>(null);

  const [erroCarga, setErroCarga] = useState("");

  async function recarregar() {
    try {
      const r = await listarBarracas();
      setErroCarga("");
      setLiberado(r.liberado);
      setBarracas(r.barracas);
    } catch (e) {
      console.error(e);
      setErroCarga(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void recarregar();
  }, []);

  if (liberado === null) {
    return (
      <div className="min-h-screen">
        <AppHeader subtitulo="Administração" />
        {erroCarga ? (
          <div className="mx-auto max-w-3xl px-4 pt-8">
            <p className="text-xl font-semibold">Não foi possível abrir a administração.</p>
            <p className="mt-2 text-muted-foreground">{erroCarga}</p>
          </div>
        ) : (
          <p className="mx-auto max-w-3xl px-4 pt-8 text-xl font-semibold">Carregando…</p>
        )}
      </div>
    );
  }

  if (!liberado) {
    return (
      <div className="min-h-screen">
        <AppHeader subtitulo="Administração" />
        <main className="mx-auto max-w-3xl px-4 pt-8">
          <h1 className="text-[30px] leading-tight">Área de administração</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await entrarAdmin({ data: { senha } });
              if (r.ok) {
                setSenha("");
                await recarregar();
              } else setErro(true);
            }}
            className="mt-5 grid gap-3"
          >
            <input
              autoFocus
              type="password"
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                setErro(false);
              }}
              aria-label="Senha da administração"
              placeholder="Senha"
              className="w-full rounded-2xl border border-border bg-card px-4 py-4 text-xl font-semibold"
            />
            {erro && <p className="text-lg font-semibold text-destructive">Senha incorreta.</p>}
            <button className="btn-base bg-espuma text-mar-texto">Entrar</button>
            <Link to="/" className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]">
              Voltar ao início
            </Link>
          </form>
        </main>
      </div>
    );
  }

  if (selecionada) {
    return (
      <GerenciarBarraca
        barraca={selecionada}
        aoVoltar={async () => {
          setSelecionada(null);
          await recarregar();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen pb-20">
      <AppHeader subtitulo="Administração" />
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="flex-1 text-[30px] leading-tight">Barracas</h1>
          <button
            onClick={async () => {
              await sairAdmin();
              setLiberado(false);
            }}
            className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
          >
            Sair
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          {barracas.map((b) => (
            <article key={b.id} className="card-praia p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl font-bold">{b.nome}</h2>
                <span className="text-base text-muted-foreground">
                  /{b.slug} · {b.mesas} mesas · {b.cidade}
                </span>
              </div>
              {!b.ativa && (
                <p className="mt-1 text-lg font-semibold text-destructive">Desativada</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => setSelecionada(b)}
                  className="btn-base bg-espuma text-mar-texto"
                >
                  Gerenciar
                </button>
                <Link
                  to="/$slug/qrcodes"
                  params={{ slug: b.slug }}
                  className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
                >
                  QR Codes
                </Link>
                <Link
                  to="/$slug/painel"
                  params={{ slug: b.slug }}
                  className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
                >
                  Abrir painel
                </Link>
                <button
                  onClick={async () => {
                    await atualizarBarraca({
                      data: { id: b.id, patch: { ativa: !b.ativa } },
                    });
                    await recarregar();
                  }}
                  className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
                >
                  {b.ativa ? "Desativar" : "Reativar"}
                </button>
              </div>
              <BlocoLinks barraca={b} />
            </article>
          ))}
        </div>

        <NovaBarraca aoCriar={recarregar} />

        <div className="mt-8">
          <Link to="/" className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]">
            Voltar ao início
          </Link>
        </div>
      </main>
    </div>
  );
}

function NovaBarraca({ aoCriar }: { aoCriar: () => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [slug, setSlug] = useState("");
  const [chavePix, setChavePix] = useState("");
  const [cidade, setCidade] = useState("Recife");
  const [whats, setWhats] = useState("");
  const [pin, setPin] = useState("");
  const [mesas, setMesas] = useState("10");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const campo =
    "w-full rounded-xl border border-border bg-background px-3 py-3 text-lg font-semibold";

  return (
    <section className="card-praia mt-8 grid gap-3 p-4">
      <h2 className="text-2xl font-bold">Criar barraca</h2>
      <input
        value={nome}
        onChange={(e) => {
          setNome(e.target.value);
          if (!slug) setSlug("");
        }}
        onBlur={() => {
          if (!slug) setSlug(normalizarSlug(nome));
        }}
        placeholder="Nome da barraca"
        aria-label="Nome da barraca"
        className={campo}
      />
      <input
        value={slug}
        onChange={(e) => setSlug(normalizarSlug(e.target.value))}
        placeholder="Endereço curto (ex.: barraca-do-ze)"
        aria-label="Endereço curto"
        className={campo}
      />
      <CampoChavePix valor={chavePix} aoMudar={setChavePix} />

      <input
        value={cidade}
        onChange={(e) => setCidade(e.target.value)}
        placeholder="Cidade"
        aria-label="Cidade"
        className={campo}
      />
      <input
        value={whats}
        onChange={(e) => setWhats(e.target.value)}
        placeholder="WhatsApp de suporte"
        aria-label="WhatsApp de suporte"
        className={campo}
      />
      <input
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        placeholder="PIN do painel (4 a 6 dígitos)"
        aria-label="PIN do painel"
        className={campo}
      />
      <input
        value={mesas}
        onChange={(e) => setMesas(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        placeholder="Quantidade de mesas"
        aria-label="Quantidade de mesas"
        className={campo}
      />
      {erro && <p className="text-lg font-semibold text-destructive">{erro}</p>}
      <button
        disabled={salvando}
        onClick={async () => {
          setErro("");
          if (!nome.trim() || !slug || pin.length < 4) {
            setErro("Preencha nome, endereço curto e um PIN de 4 a 6 dígitos.");
            return;
          }
          const chave = analisarChavePix(chavePix);
          if (!chave.ok) {
            setErro("Confira a chave Pix da barraca: o formato não foi reconhecido.");
            return;
          }
          setSalvando(true);
          const r = await criarBarraca({
            data: {
              nome: nome.trim(),
              slug,
              chave_pix: chave.valor,

              cidade: cidade.trim() || "Recife",
              whatsapp_suporte: whats.trim(),
              pin,
              mesas: Number(mesas) || 10,
            },
          });
          setSalvando(false);
          if (!r.ok) {
            setErro(r.erro);
            return;
          }
          setNome("");
          setSlug("");
          setChavePix("");
          setWhats("");
          setPin("");
          setMesas("10");
          await aoCriar();
        }}
        className="btn-base bg-accent text-accent-foreground"
      >
        {salvando ? "Criando…" : "Criar barraca"}
      </button>
    </section>
  );
}

type AbaAdmin = "dados" | "cardapio" | "equipe" | "importar";

function GerenciarBarraca({
  barraca,
  aoVoltar,
}: {
  barraca: BarracaAdmin;
  aoVoltar: () => Promise<void>;
}) {
  const dados = useDados(barraca.slug);
  const [aba, setAba] = useState<AbaAdmin>("dados");

  const abas: Array<[AbaAdmin, string]> = [
    ["dados", "Dados"],
    ["cardapio", "Cardápio"],
    ["equipe", "Equipe"],
    ["importar", "Importar cardápio"],
  ];

  return (
    <div className="min-h-screen pb-20">
      <AppHeader subtitulo="Administração" />
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="flex-1 text-[30px] leading-tight">{barraca.nome}</h1>
          <button
            onClick={() => void aoVoltar()}
            className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
          >
            Voltar às barracas
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {abas.map(([id, rotulo]) => (
            <button
              key={id}
              onClick={() => setAba(id)}
              className={`btn-base border ${
                aba === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {aba === "dados" && <EditarDados barraca={barraca} />}
          {aba === "cardapio" &&
            (dados.pronto ? (
              <AbaCardapio produtos={dados.produtos} />
            ) : (
              <p className="text-lg font-semibold">Carregando o cardápio…</p>
            ))}
          {aba === "equipe" &&
            (dados.pronto ? (
              <AbaEquipe />
            ) : (
              <p className="text-lg font-semibold">Carregando a equipe…</p>
            ))}
          {aba === "importar" && <ImportarCardapio barracaId={barraca.id} />}
        </div>
      </main>
    </div>
  );
}

function EditarDados({ barraca }: { barraca: BarracaAdmin }) {
  const [form, setForm] = useState(barraca);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState("");
  const campo =
    "w-full rounded-xl border border-border bg-background px-3 py-3 text-lg font-semibold";

  const linhas: Array<[keyof BarracaAdmin, string]> = [
    ["nome", "Nome"],
    ["slug", "Endereço curto"],
    ["cidade", "Cidade"],
    ["whatsapp_suporte", "WhatsApp de suporte"],
    ["pin", "PIN do painel"],
  ];

  const chave = analisarChavePix(form.chave_pix);

  return (
    <section className="card-praia grid gap-3 p-4">
      {linhas.map(([campoId, rotulo]) => (
        <label key={campoId} className="block text-lg font-semibold">
          {rotulo}
          <input
            value={String(form[campoId] ?? "")}
            onChange={(e) => {
              const valor = campoId === "slug" ? normalizarSlug(e.target.value) : e.target.value;
              setForm({ ...form, [campoId]: valor });
              setSalvo(false);
            }}
            className={`mt-1 ${campo}`}
          />
        </label>
      ))}
      <div className="text-lg font-semibold">
        Chave Pix
        <div className="mt-1">
          <CampoChavePix
            valor={form.chave_pix}
            aoMudar={(v) => {
              setForm({ ...form, chave_pix: v });
              setSalvo(false);
            }}
          />
        </div>
      </div>
      <div className="rounded-xl border border-border p-3">
        <p className="text-lg font-semibold">Serviço do garçom</p>
        <p className="text-base text-muted-foreground">
          Cobrado uma vez, no final, sobre o consumo. Vai direto pra chave Pix do garçom. Use 0 para
          não cobrar.
        </p>
        <label className="mt-2 flex items-center gap-2 text-lg font-semibold">
          <input
            inputMode="decimal"
            value={String(form.servico_percentual ?? 0)}
            onChange={(e) => {
              const n = Number(e.target.value.replace(",", "."));
              setForm({
                ...form,
                servico_percentual: Number.isFinite(n) ? Math.max(0, Math.min(30, n)) : 0,
              });
              setSalvo(false);
            }}
            className={`w-24 ${campo}`}
          />
          %
        </label>
      </div>
      <div className="rounded-xl border border-border p-3">
        <label className="flex items-center gap-3 text-lg font-semibold">
          <input
            type="checkbox"
            checked={form.permite_pagar_final}
            onChange={(e) => {
              setForm({ ...form, permite_pagar_final: e.target.checked });
              setSalvo(false);
            }}
            className="h-6 w-6"
          />
          Cliente pode pôr na conta e pagar no final
        </label>
        <label className="mt-3 block text-lg font-semibold">
          Limite da conta (opcional)
          <input
            inputMode="decimal"
            placeholder="Sem limite"
            value={form.limite_conta == null ? "" : String(form.limite_conta)}
            onChange={(e) => {
              const v = e.target.value.replace(",", ".").trim();
              const n = Number(v);
              setForm({ ...form, limite_conta: v === "" || !Number.isFinite(n) ? null : n });
              setSalvo(false);
            }}
            className={`mt-1 ${campo}`}
          />
        </label>
      </div>
      {erro && <p className="text-lg font-semibold text-destructive">{erro}</p>}
      <button
        disabled={!chave.ok}
        onClick={async () => {
          setErro("");
          if (!chave.ok) return;
          const r = await atualizarBarraca({
            data: {
              id: barraca.id,
              patch: {
                nome: form.nome,
                slug: form.slug,
                chave_pix: chave.valor,
                cidade: form.cidade,
                whatsapp_suporte: form.whatsapp_suporte,
                pin: form.pin,
                servico_percentual: form.servico_percentual,
                permite_pagar_final: form.permite_pagar_final,
                limite_conta: form.limite_conta,
              },
            },
          });
          if (r.ok) setSalvo(true);
          else setErro(r.erro);
        }}
        className="btn-base bg-espuma text-mar-texto disabled:opacity-50"
      >
        Salvar
      </button>

      {salvo && <p className="text-lg font-semibold">Dados salvos.</p>}
    </section>
  );
}

interface LinhaImportada {
  categoria: string;
  nome: string;
  preco: string;
  revisar: boolean;
}

function interpretar(texto: string): LinhaImportada[] {
  return texto
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((linha) => {
      const partes = (linha.includes("\t") ? linha.split("\t") : linha.split(";")).map((p) =>
        p.trim(),
      );
      const [categoria = "", nome = "", precoBruto = ""] = partes;
      const limpo = precoBruto.replace(/[^0-9,.-]/g, "").replace(",", ".");
      const valor = Number(limpo);
      const ok = limpo !== "" && Number.isFinite(valor) && valor >= 0;
      return {
        categoria: categoria || "Sem categoria",
        nome,
        preco: ok ? valor.toFixed(2) : precoBruto,
        revisar: !ok || !nome,
      };
    });
}

function ImportarCardapio({ barracaId }: { barracaId: string }) {
  const [texto, setTexto] = useState("");
  const [linhas, setLinhas] = useState<LinhaImportada[] | null>(null);
  const [mensagem, setMensagem] = useState("");

  const campo =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-lg font-semibold";

  function validar(l: LinhaImportada): LinhaImportada {
    const valor = Number(String(l.preco).replace(",", "."));
    return {
      ...l,
      revisar: !l.nome.trim() || !Number.isFinite(valor) || String(l.preco).trim() === "",
    };
  }

  if (!linhas) {
    return (
      <section className="card-praia grid gap-3 p-4">
        <h2 className="text-2xl font-bold">Importar cardápio</h2>
        <p className="text-base text-muted-foreground">
          Uma linha por item, no formato: categoria; nome do item; preço. Também aceita separação
          por tabulação (colado de uma planilha).
        </p>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={10}
          aria-label="Lista do cardápio"
          placeholder={"Bebidas; Água de coco; 8,00\nPorções; Isca de peixe; 65,00"}
          className={campo}
        />
        <button
          type="button"
          onClick={() => {
            if (texto.trim() && !window.confirm("Trocar o texto atual pelo modelo de Recife?"))
              return;
            setTexto(MODELO_RECIFE);
          }}
          className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
        >
          Usar modelo de barraca de Recife
        </button>
        <p className="text-sm text-muted-foreground">
          O modelo traz categorias e itens comuns com preços médios de referência. Apague o que a
          barraca não vende e ajuste os preços antes de salvar. Itens com “?” estão sem preço.
        </p>
        <button
          onClick={() => {
            const l = interpretar(texto);
            if (l.length) setLinhas(l);
          }}
          className="btn-base bg-accent text-accent-foreground"
        >
          Conferir antes de salvar
        </button>
      </section>
    );
  }

  const paraRevisar = linhas.filter((l) => l.revisar).length;

  return (
    <section className="grid gap-3">
      <h2 className="text-2xl font-bold">Conferir cardápio</h2>
      <p className="text-base text-muted-foreground">
        {linhas.length} item(ns) interpretado(s)
        {paraRevisar ? ` · ${paraRevisar} para revisar` : ""}. Nada é salvo sem a sua confirmação.
      </p>

      <div className="grid gap-3">
        {linhas.map((l, i) => (
          <div
            key={i}
            className={`card-praia grid gap-2 p-3 ${l.revisar ? "border-destructive" : ""}`}
          >
            <div className="flex flex-wrap gap-2">
              <input
                value={l.categoria}
                onChange={(e) =>
                  setLinhas((atual) =>
                    atual!.map((x, j) =>
                      j === i ? validar({ ...x, categoria: e.target.value }) : x,
                    ),
                  )
                }
                aria-label={`Categoria da linha ${i + 1}`}
                className={`${campo} w-40 flex-none`}
              />
              <input
                value={l.nome}
                onChange={(e) =>
                  setLinhas((atual) =>
                    atual!.map((x, j) => (j === i ? validar({ ...x, nome: e.target.value }) : x)),
                  )
                }
                aria-label={`Nome da linha ${i + 1}`}
                className={`${campo} min-w-0 flex-1`}
              />
              <input
                value={l.preco}
                onChange={(e) =>
                  setLinhas((atual) =>
                    atual!.map((x, j) => (j === i ? validar({ ...x, preco: e.target.value }) : x)),
                  )
                }
                aria-label={`Preço da linha ${i + 1}`}
                className={`${campo} w-28 flex-none`}
              />
              <button
                onClick={() => setLinhas((atual) => atual!.filter((_, j) => j !== i))}
                className="btn-base bg-perigo-claro text-destructive"
              >
                Tirar
              </button>
            </div>
            {l.revisar && (
              <p className="text-base font-semibold text-destructive">
                Revisar: nome ou preço não reconhecido.
              </p>
            )}
          </div>
        ))}
      </div>

      {mensagem && <p className="text-lg font-semibold">{mensagem}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          disabled={paraRevisar > 0 || linhas.length === 0}
          onClick={async () => {
            const r = await salvarImportacao({
              data: {
                barracaId,
                itens: linhas.map((l) => ({
                  nome: l.nome.trim(),
                  categoria: l.categoria.trim(),
                  preco: Number(String(l.preco).replace(",", ".")),
                })),
              },
            });
            if (r.ok) {
              setMensagem(`${r.total} item(ns) adicionados ao cardápio.`);
              setLinhas(null);
              setTexto("");
            } else setMensagem(r.erro);
          }}
          className="btn-base bg-success text-success-foreground"
        >
          Salvar no cardápio
        </button>
        <button
          onClick={() => setLinhas(null)}
          className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
        >
          Voltar e editar o texto
        </button>
      </div>
    </section>
  );
}

function BlocoLinks({ barraca }: { barraca: BarracaAdmin }) {
  const [copiado, setCopiado] = useState("");
  // Usa o endereço em que o app está publicado (Vercel, domínio próprio etc.).
  const DOMINIO = typeof window !== "undefined" ? window.location.origin : "";

  const links: Array<[string, string]> = [
    ["Painel da barraca", `${DOMINIO}/${barraca.slug}/painel`],
    ["Tela do garçom", `${DOMINIO}/${barraca.slug}/garcom`],
    ["Cardápio da Mesa 1", `${DOMINIO}/${barraca.slug}/mesa/1`],
    ["QR Codes das mesas", `${DOMINIO}/${barraca.slug}/qrcodes`],
  ];

  const whats = (barraca.whatsapp_suporte || "").replace(/\D/g, "");
  const mensagem = `Seu painel BóraMar: ${DOMINIO}/${barraca.slug}/painel. Tela do garçom: ${DOMINIO}/${barraca.slug}/garcom. PIN: ${barraca.pin}`;

  return (
    <section className="mt-4 rounded-2xl border border-border bg-background p-3">
      <h3 className="text-xl font-bold">Links</h3>
      <div className="mt-2 grid gap-3">
        {links.map(([rotulo, url]) => (
          <div key={url} className="grid gap-1">
            <p className="text-base font-semibold">{rotulo}</p>
            <p className="break-all text-base text-muted-foreground">{url}</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopiado(url);
                  } catch {
                    setCopiado("");
                  }
                }}
                className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
              >
                {copiado === url ? "Copiado!" : "Copiar"}
              </button>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="btn-base bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
              >
                Abrir em nova aba
              </a>
            </div>
          </div>
        ))}

        {whats && (
          <a
            href={`https://wa.me/${whats}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-base bg-success text-success-foreground"
          >
            Enviar painel por WhatsApp
          </a>
        )}
      </div>
    </section>
  );
}
