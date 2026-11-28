import { createFileRoute } from "@tanstack/react-router";
import { NomeBoraMar, SimboloBoraMar } from "@/components/Icones";
import { useCardapio } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BóraMar — pedidos na barraca de praia" },
      {
        name: "description",
        content: "Pedido na areia, sem fila e sem confusão. Fale com a gente no WhatsApp.",
      },
      { property: "og:title", content: "BóraMar — pedidos na barraca" },
      {
        property: "og:description",
        content: "Pedido na areia, sem fila e sem confusão.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { barraca } = useCardapio("exemplo");
  const numero = (barraca.whatsapp_suporte || "").replace(/\D/g, "");
  const passos: Array<[string, string]> = [
    ["Lê o QR da mesa", "O cliente abre o cardápio no celular, sem baixar nada."],
    ["Pede e paga no Pix", "O dinheiro cai direto na conta da barraca, sem taxa por pedido."],
    ["A cozinha recebe", "Com aviso sonoro. O garçom leva até o guarda-sol."],
  ];

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-14">
        <div className="flex flex-col items-center text-center">
          <SimboloBoraMar tamanho={96} />
          <h1 className="sr-only">BóraMar</h1>
          <NomeBoraMar className="mt-2 text-5xl" />
          <p className="mt-4 max-w-sm font-display text-[26px] font-semibold leading-snug">
            Pedido na areia, sem fila e sem confusão
          </p>
          <p className="mt-2 max-w-md text-muted-foreground">
            Cardápio por QR Code, Pix direto pra barraca e painel da cozinha em tempo real, pra
            barraca de praia.
          </p>
        </div>

        <ol className="mt-10 grid gap-2.5 sm:grid-cols-3">
          {passos.map(([titulo, texto], i) => (
            <li key={titulo} className="card-praia flex gap-3 p-4 sm:flex-col">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-espuma font-display text-lg font-semibold text-mar-texto">
                {i + 1}
              </span>
              <span>
                <span className="block font-display text-lg font-semibold">{titulo}</span>
                <span className="text-sm text-muted-foreground">{texto}</span>
              </span>
            </li>
          ))}
        </ol>

        {numero && (
          <div className="mt-8 flex justify-center">
            <a
              href={`https://wa.me/${numero}`}
              target="_blank"
              rel="noreferrer"
              className="btn-base sombra-sol h-14 bg-accent px-7 text-accent-foreground"
            >
              Falar no WhatsApp
            </a>
          </div>
        )}
        <p className="mt-10 text-center text-sm text-muted-foreground">Feito em Recife.</p>
      </main>
    </div>
  );
}
