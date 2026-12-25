UPDATE empresas_horticolas AS empresa
SET instagram = perfil.instagram
FROM (VALUES
  ('pro-verde', '@proverdecl'),
  ('pura-hoja', '@purahoja'),
  ('frutos-del-maipo', '@frutosdelmaipo')
) AS perfil(id, instagram)
WHERE empresa.id = perfil.id AND NULLIF(btrim(empresa.instagram), '') IS NULL;
--> statement-breakpoint
INSERT INTO empresas_horticolas (id, vendedor, hortalizas, fuente_agua, instagram)
SELECT perfil.id, perfil.vendedor, 'Hortalizas por confirmar', 'Sin antecedentes confirmados', perfil.instagram
FROM (VALUES
  ('fresh-cut', 'Fresh Cut', '@fresh_cut'),
  ('freshbeauty-cl', 'Fresh Beauty', '@freshbeauty.cl'),
  ('zaquialimentos', 'Zaqui Alimentos', '@zaquialimentos'),
  ('santiagonaturalfood', 'Santiago Natural Food', '@santiagonaturalfood'),
  ('canastaviva', 'Canasta Viva', '@canastaviva'),
  ('granel-olivoynuez', 'Granel Olivo y Nuez', '@granel_olivoynuez'),
  ('serfrut-cl', 'Serfrut', '@serfrut.cl'),
  ('la-freshcolina', 'La Fresh Colina', '@la_freshcolina'),
  ('thetrulyfood', 'The Truly Food', '@thetrulyfood'),
  ('gazpacho-express', 'Gazpacho Express', '@gazpacho.express'),
  ('agricolacortes', 'Agrícola Cortés', '@agricolacortes'),
  ('tocabri', 'Tocabri', '@tocabri'),
  ('huerto-lasraices', 'Huerto Las Raíces', '@huerto_lasraices'),
  ('verde-vertical-cl', 'Verde Vertical', '@verde_vertical_cl')
) AS perfil(id, vendedor, instagram)
WHERE NOT EXISTS (
  SELECT 1 FROM empresas_horticolas AS empresa
  WHERE lower(ltrim(btrim(empresa.instagram), '@')) = ltrim(perfil.instagram, '@')
)
ON CONFLICT (id) DO NOTHING;
