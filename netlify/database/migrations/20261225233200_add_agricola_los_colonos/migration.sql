INSERT INTO empresas_horticolas (id, vendedor, hortalizas, fuente_agua, instagram)
SELECT 'agricola-los-colonos', 'Agrícola Los Colonos', 'Hortalizas por confirmar',
       'Sin antecedentes confirmados', '@agricolaloscolonos'
WHERE NOT EXISTS (
  SELECT 1 FROM empresas_horticolas
  WHERE lower(ltrim(btrim(instagram), '@')) = 'agricolaloscolonos'
)
ON CONFLICT (id) DO UPDATE SET instagram = EXCLUDED.instagram
WHERE NULLIF(btrim(empresas_horticolas.instagram), '') IS NULL;
