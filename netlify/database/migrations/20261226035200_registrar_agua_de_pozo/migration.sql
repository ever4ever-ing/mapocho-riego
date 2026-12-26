UPDATE empresas_horticolas
SET fuente_agua = 'Agua de pozo'
WHERE id = 'huerto-lasraices'
   OR lower(ltrim(btrim(instagram), '@')) = 'huerto_lasraices';
