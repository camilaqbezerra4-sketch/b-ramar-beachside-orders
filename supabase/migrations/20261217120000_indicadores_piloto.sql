-- Indicadores do piloto: hora de cada etapa do pedido e registro de uso do cardápio.
-- Só acrescenta colunas, uma tabela e um gatilho; não apaga nem altera dados existentes.

-- ===================== 1. Hora de cada etapa do pedido =====================
-- liberado_em:  entrou na cozinha (pagamento confirmado ou conta aberta)
-- preparo_em:   a cozinha tocou "Começar a preparar"
-- pronto_em:    a cozinha tocou "Ficou pronto"
-- entregue_em:  o garçom levou pra mesa
-- encerrado_em: cancelado ou expirado
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS liberado_em timestamptz,
  ADD COLUMN IF NOT EXISTS preparo_em timestamptz,
  ADD COLUMN IF NOT EXISTS pronto_em timestamptz,
  ADD COLUMN IF NOT EXISTS entregue_em timestamptz,
  ADD COLUMN IF NOT EXISTS encerrado_em timestamptz;

CREATE OR REPLACE FUNCTION public.pedidos_hora_das_etapas()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('pago', 'em_preparo', 'pronto', 'entregue') AND NEW.liberado_em IS NULL THEN
    NEW.liberado_em := now();
  END IF;
  IF NEW.status IN ('em_preparo', 'pronto', 'entregue') AND NEW.preparo_em IS NULL THEN
    NEW.preparo_em := now();
  END IF;
  IF NEW.status IN ('pronto', 'entregue') AND NEW.pronto_em IS NULL THEN
    NEW.pronto_em := now();
  END IF;
  IF NEW.status = 'entregue' AND NEW.entregue_em IS NULL THEN
    NEW.entregue_em := now();
  END IF;
  IF NEW.status IN ('cancelado', 'expirado') AND NEW.encerrado_em IS NULL THEN
    NEW.encerrado_em := now();
  END IF;
  -- "Desfazer" na cozinha: voltou uma etapa, a hora das etapas seguintes sai
  IF NEW.status = 'pago' THEN
    NEW.preparo_em := NULL;
    NEW.pronto_em := NULL;
    NEW.entregue_em := NULL;
  ELSIF NEW.status = 'em_preparo' THEN
    NEW.pronto_em := NULL;
    NEW.entregue_em := NULL;
  ELSIF NEW.status = 'pronto' THEN
    NEW.entregue_em := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS t_pedidos_hora_das_etapas ON public.pedidos;
CREATE TRIGGER t_pedidos_hora_das_etapas
  BEFORE INSERT OR UPDATE OF status ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.pedidos_hora_das_etapas();

CREATE INDEX IF NOT EXISTS idx_pedidos_barraca_criado_etapas
  ON public.pedidos (barraca_id, criado_em DESC);

-- ===================== 2. Uso do cardápio =====================
-- Uma linha por acontecimento: abriu o cardápio, pôs o primeiro item, abriu o
-- pedido, enviou, deu erro ao enviar, pediu ajuda. "sessao" é um número
-- aleatório de cada visita (não identifica a pessoa).
CREATE TABLE IF NOT EXISTS public.eventos_uso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barraca_id uuid NOT NULL REFERENCES public.barracas(id) ON DELETE CASCADE,
  sessao text NOT NULL CHECK (length(sessao) BETWEEN 8 AND 40),
  tipo text NOT NULL CHECK (
    tipo IN ('abriu', 'adicionou', 'abriu_pedido', 'enviou', 'erro', 'ajuda', 'ajuda_painel')
  ),
  mesa_id uuid REFERENCES public.mesas(id) ON DELETE SET NULL,
  detalhe text NOT NULL DEFAULT '' CHECK (length(detalhe) <= 120),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_eventos_uso_barraca_data
  ON public.eventos_uso (barraca_id, criado_em DESC);

-- Como as outras tabelas: o navegador não lê nem grava direto; tudo passa pelo servidor.
ALTER TABLE public.eventos_uso ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.eventos_uso FROM anon, authenticated;
GRANT ALL ON public.eventos_uso TO service_role;
