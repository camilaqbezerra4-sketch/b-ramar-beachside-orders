import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { NomeBoraMar, SimboloBoraMar } from "@/components/Icones";

/**
 * Topo leve, sem faixa colorida: símbolo, nome da barraca (ou da marca) e uma
 * pílula branca à direita (ex.: "Mesa 15").
 */
export function AppHeader({
  subtitulo,
  titulo,
  linha2,
  acao,
}: {
  /** pílula à direita */
  subtitulo?: string | undefined;
  titulo?: string | undefined;
  /** linha menor embaixo do título (ex.: "Recife") */
  linha2?: string | undefined;
  acao?: ReactNode;
}) {
  return (
    <header className="relative z-40">
      <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-4 pt-4">
        {titulo ? (
          <>
            <SimboloBoraMar />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[17px] font-semibold leading-tight">
                {titulo}
              </p>
              {linha2 && <p className="truncate text-[13px] text-muted-foreground">{linha2}</p>}
            </div>
          </>
        ) : (
          <Link to="/" className="flex flex-1 items-center gap-2" aria-label="BóraMar, início">
            <SimboloBoraMar />
            <NomeBoraMar className="text-[22px]" />
          </Link>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {subtitulo ? (
            <span className="rounded-full bg-card px-3.5 py-2 text-sm font-semibold shadow-[0_1px_2px_rgba(18,59,82,.08)]">
              {subtitulo}
            </span>
          ) : null}
          {acao}
        </div>
      </div>
    </header>
  );
}
