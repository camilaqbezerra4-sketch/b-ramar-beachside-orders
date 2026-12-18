import { useT } from "@/lib/idioma";

/** Botão redondo e discreto de WhatsApp. Sobe quando há uma barra flutuante embaixo. */
export function SuporteWhatsApp({
  numero,
  alto = false,
  aoTocar,
}: {
  numero: string;
  alto?: boolean;
  /** avisa o indicador de "pedidos de ajuda" */
  aoTocar?: () => void;
}) {
  const t = useT();
  const so = numero.replace(/\D/g, "");
  if (!so) return null;
  return (
    <a
      href={`https://wa.me/${so}`}
      target="_blank"
      rel="noreferrer"
      aria-label={t("Falar com o suporte no WhatsApp")}
      onClick={aoTocar}
      className={`fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-card text-foreground shadow-[0_4px_16px_rgba(18,59,82,.16)] transition-[bottom] duration-200 ${
        alto ? "bottom-[92px]" : "bottom-4"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15s-.77.97-.94 1.17c-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35Z" />
        <path d="M12.04 2C6.6 2 2.17 6.43 2.17 11.87c0 1.74.46 3.44 1.32 4.94L2 22l5.33-1.4a9.85 9.85 0 0 0 4.71 1.2h.01c5.44 0 9.87-4.43 9.87-9.87 0-2.64-1.03-5.12-2.89-6.99A9.82 9.82 0 0 0 12.04 2Zm0 17.98h-.01a8.2 8.2 0 0 1-4.17-1.14l-.3-.18-3.16.83.84-3.08-.2-.32a8.16 8.16 0 0 1-1.25-4.36c0-4.52 3.68-8.2 8.21-8.2 2.19 0 4.25.86 5.8 2.41a8.15 8.15 0 0 1 2.4 5.8c0 4.52-3.68 8.24-8.16 8.24Z" />
      </svg>
    </a>
  );
}
