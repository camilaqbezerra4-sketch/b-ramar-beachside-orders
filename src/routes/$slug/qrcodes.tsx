import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { NomeBoraMar, SimboloBoraMar } from "@/components/Icones";
import { useCardapio } from "@/lib/store";

export const Route = createFileRoute("/$slug/qrcodes")({
  head: () => ({
    meta: [
      { title: "QR Codes das mesas — BóraMar" },
      {
        name: "description",
        content: "Página pronta para imprimir em A4 com quatro plaquinhas de QR Code por folha.",
      },
      { property: "og:title", content: "QR Codes das mesas — BóraMar" },
      {
        property: "og:description",
        content: "Imprima as plaquinhas de QR Code das mesas da barraca.",
      },
    ],
  }),
  component: QrCodesPage,
});

function QrCodesPage() {
  const { slug } = Route.useParams();
  const { pronto, barraca, mesas } = useCardapio(slug);
  const comQr = [...mesas].filter((m) => m.tem_qrcode).sort((a, b) => a.numero - b.numero);
  const [imagens, setImagens] = useState<Record<string, string>>({});
  const chaves = comQr.map((m) => m.id).join(",");

  useEffect(() => {
    if (typeof window === "undefined") return;
    let ativo = true;
    Promise.all(
      comQr.map(async (m) => {
        const url = `${window.location.origin}/${slug}/mesa/${m.numero}`;
        return [
          m.id,
          await QRCode.toDataURL(url, { width: 600, margin: 1, color: { dark: "#17407A" } }),
        ] as const;
      }),
    ).then((pares) => {
      if (ativo) setImagens(Object.fromEntries(pares));
    });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaves, slug]);

  if (!pronto) {
    return <p className="p-6 text-xl font-semibold">Preparando os QR Codes…</p>;
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <style>{`
        @page { size: A4; margin: 10mm; }
        @media print {
          .sem-impressao { display: none !important; }
          .folha-qr { break-inside: avoid; }
        }
      `}</style>

      <div className="sem-impressao mx-auto mb-5 flex max-w-3xl flex-wrap items-center gap-3">
        <h1 className="flex-1 text-[30px] leading-tight">QR Codes das mesas</h1>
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

      {comQr.length === 0 ? (
        <p className="mx-auto max-w-3xl text-lg font-semibold">
          Nenhuma mesa está marcada como “Com QR Code”.
        </p>
      ) : (
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4">
          {comQr.map((m) => (
            <div
              key={m.id}
              className="folha-qr flex flex-col items-center gap-2 rounded-3xl border border-border bg-card p-4 text-center"
              style={{ height: "128mm" }}
            >
              <div className="flex items-center gap-1.5">
                <SimboloBoraMar tamanho={28} />
                <NomeBoraMar className="text-xl" />
              </div>
              <p className="font-display text-lg font-semibold">{barraca.nome}</p>
              {imagens[m.id] ? (
                <img
                  src={imagens[m.id]}
                  alt={`QR Code da mesa ${m.numero}`}
                  className="h-auto w-full max-w-[70mm]"
                />
              ) : (
                <div className="h-40 w-40 animate-pulse rounded-xl bg-sand" />
              )}
              <p className="font-display text-5xl font-bold">Mesa {m.numero}</p>
              <p className="text-base text-muted-foreground">
                Aponte a câmera, peça e pague no Pix
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
