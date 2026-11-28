// Ícones de traço do BóraMar v2 (24×24, traço 2). Herdam a cor do texto.
import type { ReactNode, SVGProps } from "react";

function Icone({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...p}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;
export const IconeBusca = (p: P) => (
  <Icone {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4 4" />
  </Icone>
);
export const IconeMais = (p: P) => (
  <Icone {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icone>
);
export const IconeMenos = (p: P) => (
  <Icone {...p}>
    <path d="M5 12h14" />
  </Icone>
);
export const IconeOk = (p: P) => (
  <Icone {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icone>
);
export const IconeFechar = (p: P) => (
  <Icone {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icone>
);
export const IconePix = (p: P) => (
  <Icone {...p}>
    <path d="M12 3l9 9-9 9-9-9zM8 12l4-4 4 4-4 4z" />
  </Icone>
);
export const IconeCartao = (p: P) => (
  <Icone {...p}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <path d="M3 10.5h18" />
  </Icone>
);
export const IconeDinheiro = (p: P) => (
  <Icone {...p}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </Icone>
);
export const IconeTrocar = (p: P) => (
  <Icone {...p}>
    <path d="M4 8h15l-3-3M20 16H5l3 3" />
  </Icone>
);
export const IconeQr = (p: P) => (
  <Icone {...p}>
    <rect x="4" y="4" width="6" height="6" />
    <rect x="14" y="4" width="6" height="6" />
    <rect x="4" y="14" width="6" height="6" />
    <path d="M14 14h3v3h-3zM20 17v3h-3" />
  </Icone>
);
export const IconeSom = (p: P) => (
  <Icone {...p}>
    <path d="M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 010 6" />
  </Icone>
);
export const IconeRelogio = (p: P) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </Icone>
);
export const IconeBaixar = (p: P) => (
  <Icone {...p}>
    <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
  </Icone>
);
export const IconeFolha = (p: P) => (
  <Icone {...p}>
    <path d="M5 19c0-8 5-13 14-13 0 9-5 14-13 13zM5 19l7-7" />
  </Icone>
);
export const IconeCopiar = (p: P) => (
  <Icone {...p}>
    <rect x="8" y="8" width="11" height="11" rx="2" />
    <path d="M5 15V6a1 1 0 011-1h9" />
  </Icone>
);
export const IconePanela = (p: P) => (
  <Icone {...p}>
    <path d="M5 10h14v6a3 3 0 01-3 3H8a3 3 0 01-3-3zM3 10h18M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2" />
  </Icone>
);
export const IconeGuardaSol = (p: P) => (
  <Icone {...p}>
    <path d="M3 12a9 9 0 0118 0zM12 12v8M9 20h6" />
  </Icone>
);
export const IconeGrafico = (p: P) => (
  <Icone {...p}>
    <path d="M5 20v-7M12 20V5M19 20v-10" />
  </Icone>
);
export const IconeMenu = (p: P) => (
  <Icone {...p}>
    <path d="M5 7h14M5 12h14M5 17h14" />
  </Icone>
);
export const IconeConversa = (p: P) => (
  <Icone {...p}>
    <path d="M4 20l1.5-4.5A8 8 0 1 1 9 19z" />
  </Icone>
);

/** Símbolo da marca: sol e onda. As ondas herdam a cor do texto (padrão: azul-mar). */
export function SimboloBoraMar({ tamanho = 32, className = "text-primary" }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={tamanho}
      height={tamanho}
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      <circle cx="32" cy="21" r="13" fill="#FF8A3D" />
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 44q6.5-8 13 0t13 0t13 0t13 0" />
        <path d="M14 57q6-7 12 0t12 0t12 0" />
      </g>
    </svg>
  );
}

/** Nome da marca: "Bóra" azul escuro + "Mar" laranja (só para o nome, nunca para texto). */
export function NomeBoraMar({ className = "text-2xl" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-tight text-foreground ${className}`}>
      Bóra<span className="text-accent">Mar</span>
    </span>
  );
}
