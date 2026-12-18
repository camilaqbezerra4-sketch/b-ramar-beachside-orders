-- Preço Claro: regras da casa mostradas ao cliente antes do pedido e no cardápio impresso.
-- { "consumo_minimo": 0, "aviso": "", "contato_procon": "" }
-- Só acrescenta uma coluna; não apaga nem altera dados existentes.
ALTER TABLE public.barracas
  ADD COLUMN IF NOT EXISTS regras jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.barracas DROP CONSTRAINT IF EXISTS barracas_regras_objeto;
ALTER TABLE public.barracas ADD CONSTRAINT barracas_regras_objeto
  CHECK (jsonb_typeof(regras) = 'object');
