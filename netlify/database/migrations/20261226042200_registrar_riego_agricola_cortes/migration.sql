UPDATE empresas_horticolas
SET fuente_agua = 'Río Putaendo, cuenca del Aconcagua (campo familiar en Lo Vicuña, Putaendo, según @agricolacortes)',
    cuenca = 'Aconcagua'
WHERE id = 'agricolacortes'
   OR lower(ltrim(btrim(instagram), '@')) = 'agricolacortes';
