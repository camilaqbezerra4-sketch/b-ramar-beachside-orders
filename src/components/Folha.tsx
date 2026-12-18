// Folha que sobe por cima da tela (escolhas, pedido, Pix, mesa). Fechar devolve
// ao mesmo ponto da tela de baixo.
import { useEffect, type ReactNode } from "react";
import { IconeFechar } from "@/components/Icones";
import { useT } from "@/lib/idioma";

export function Folha({
  titulo,
  subtitulo,
  aoFechar,
  rodape,
  children,
  rotuloFechar,
  alta = false,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  aoFechar: () => void;
  /** barra fixa embaixo da folha (preço + botão) */
  rodape?: ReactNode;
  children: ReactNode;
  rotuloFechar?: string;
  /** ocupa até 92% da altura (pedido, Pix); padrão 90% */
  alta?: boolean;
}) {
  const t = useT();
  // Esc fecha; a tela de baixo não rola enquanto a folha está aberta
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, [aoFechar]);

  return (
    <div className="fixed inset-0 z-[60]">
      <div
        onClick={aoFechar}
        className="aparece absolute inset-0 bg-[rgba(18,59,82,.28)]"
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`sobe absolute inset-x-0 bottom-0 mx-auto flex max-w-3xl flex-col rounded-t-[32px] bg-background ${
          alta ? "max-h-[92%]" : "max-h-[90%]"
        }`}
      >
        <div
          className="mx-auto mt-2.5 h-[5px] w-11 shrink-0 rounded-full bg-tracejado"
          aria-hidden
        />
        <div className="flex shrink-0 items-start gap-3 px-5 pb-2 pt-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[26px] leading-tight">{titulo}</h2>
            {subtitulo && <div className="mt-1 text-[15px] text-muted-foreground">{subtitulo}</div>}
          </div>
          <button
            onClick={aoFechar}
            aria-label={rotuloFechar ?? t("Fechar")}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card shadow-[0_1px_2px_rgba(18,59,82,.08)]"
          >
            <IconeFechar />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5 pt-2">{children}</div>
        {rodape && (
          <div className="shrink-0 bg-card px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(18,59,82,.06)]">
            {rodape}
          </div>
        )}
      </div>
    </div>
  );
}
