// Avaliação de 1 a 5 com comentário opcional. A nota vai na hora do toque;
// o comentário, se a pessoa quiser escrever, atualiza a mesma avaliação.
import { useRef, useState } from "react";
import { IconeFechar } from "@/components/Icones";
import { useT } from "@/lib/idioma";

const ROTULOS = ["Muito difícil", "Difícil", "Mais ou menos", "Fácil", "Muito fácil"];

export function Avaliacao({
  pergunta,
  dicaComentario,
  aoEnviar,
  aoDispensar,
}: {
  pergunta: string;
  dicaComentario: string;
  aoEnviar: (nota: number, comentario: string) => Promise<unknown> | void;
  aoDispensar: () => void;
}) {
  const t = useT();
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [fim, setFim] = useState(false);
  // um envio de cada vez: a nota e o comentário viram a mesma avaliação no servidor
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const enviar = (n: number, c: string) =>
    (fila.current = fila.current.then(() => aoEnviar(n, c)).catch(() => undefined));

  if (fim)
    return (
      <section className="card-praia surge p-4" aria-live="polite">
        <p className="font-display text-lg font-semibold">{t("Valeu pela resposta!")}</p>
        <p className="text-sm text-muted-foreground">{t("Isso ajuda a deixar tudo mais fácil.")}</p>
      </section>
    );

  return (
    <section className="card-praia surge p-4" aria-label={pergunta}>
      <div className="flex items-start gap-2">
        <p className="flex-1 font-display text-lg font-semibold leading-snug">{pergunta}</p>
        <button
          onClick={aoDispensar}
          aria-label={t("Agora não")}
          className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground"
        >
          <IconeFechar width={18} height={18} />
        </button>
      </div>
      <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label={t("Nota de 1 a 5")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            role="radio"
            aria-checked={nota === n}
            aria-label={`${n}: ${t(ROTULOS[n - 1] ?? "")}`}
            onClick={() => {
              setNota(n);
              void enviar(n, comentario);
            }}
            className={`flex h-12 flex-1 items-center justify-center rounded-full font-display text-lg font-semibold ${
              nota === n
                ? "bg-espuma text-mar-texto ring-2 ring-inset ring-primary"
                : "bg-background"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-muted-foreground">
        <span>{t("Muito difícil")}</span>
        <span>{t("Muito fácil")}</span>
      </div>
      {nota > 0 && (
        <div className="surge mt-3 grid gap-2">
          <textarea
            value={comentario}
            onChange={(e) => setComentario(e.target.value.slice(0, 300))}
            placeholder={dicaComentario}
            aria-label={t("Comentário (opcional)")}
            rows={2}
            className="w-full rounded-2xl bg-background px-4 py-3 text-base outline-none focus:ring-2 focus:ring-inset focus:ring-primary"
          />
          <button
            onClick={async () => {
              if (comentario.trim()) await enviar(nota, comentario.trim());
              setFim(true);
            }}
            className="btn-base bg-espuma text-mar-texto"
          >
            {comentario.trim() ? t("Enviar comentário") : t("Pronto")}
          </button>
        </div>
      )}
    </section>
  );
}
