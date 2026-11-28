import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { entrarComPin } from "@/lib/store";

// O PIN é conferido no servidor. Se estiver certo, o servidor guarda um
// cookie assinado e este aparelho fica liberado por 30 dias.
export function TelaPin({
  slug,
  titulo,
  subtitulo,
}: {
  slug: string;
  titulo: string;
  subtitulo: string;
}) {
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState(false);
  const [conferindo, setConferindo] = useState(false);

  return (
    <div className="min-h-screen">
      <AppHeader subtitulo={subtitulo} />
      <main className="mx-auto max-w-md px-4 pt-10">
        <h1 className="text-[30px] leading-tight">{titulo}</h1>
        <p className="mt-2 text-muted-foreground">
          Digite o PIN da barraca. Este aparelho fica lembrado por 30 dias.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valor || conferindo) return;
            setConferindo(true);
            try {
              const ok = await entrarComPin(slug, valor);
              if (!ok) setErro(true);
            } catch {
              setErro(true);
            } finally {
              setConferindo(false);
            }
          }}
          className="mt-5 grid gap-3"
        >
          <input
            autoFocus
            inputMode="numeric"
            maxLength={6}
            value={valor}
            onChange={(e) => {
              setValor(e.target.value.replace(/\D/g, ""));
              setErro(false);
            }}
            aria-label="PIN da barraca"
            placeholder="••••"
            className="h-16 w-full rounded-full bg-card px-4 text-center font-display text-3xl font-semibold tracking-[0.3em] shadow-[0_1px_2px_rgba(18,59,82,.08)] outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
          />
          {erro && (
            <p className="rounded-2xl bg-perigo-claro p-3 font-semibold text-destructive">
              PIN incorreto ou sem internet. Tente de novo.
            </p>
          )}
          <button
            disabled={conferindo}
            className="btn-base sombra-sol h-14 bg-accent text-accent-foreground"
          >
            {conferindo ? "Conferindo…" : "Entrar"}
          </button>
          <Link to="/" className="btn-base text-mar-texto">
            Voltar ao início
          </Link>
        </form>
      </main>
    </div>
  );
}
