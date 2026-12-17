-- Avaliação dentro do app: nota de 1 a 5 e comentário opcional.
-- O cliente avalia depois de enviar o pedido; a equipe avalia o dia no painel.
-- Só acrescenta uma tabela; não apaga nem altera dados existentes.
CREATE TABLE IF NOT EXISTS public.avaliacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barraca_id uuid NOT NULL REFERENCES public.barracas(id) ON DELETE CASCADE,
  -- "cliente" (quem pediu pelo QR Code) ou "equipe" (dono, caixa, cozinha)
  quem text NOT NULL CHECK (quem IN ('cliente', 'equipe')),
  nota smallint NOT NULL CHECK (nota BETWEEN 1 AND 5),
  comentario text NOT NULL DEFAULT '' CHECK (length(comentario) <= 300),
  -- número aleatório da visita (não identifica a pessoa)
  sessao text NOT NULL DEFAULT '' CHECK (length(sessao) <= 40),
  mesa_id uuid REFERENCES public.mesas(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_avaliacoes_barraca_data
  ON public.avaliacoes (barraca_id, criado_em DESC);

-- Como as outras tabelas: o navegador não lê nem grava direto; tudo passa pelo servidor.
ALTER TABLE public.avaliacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.avaliacoes FROM anon, authenticated;
GRANT ALL ON public.avaliacoes TO service_role;
