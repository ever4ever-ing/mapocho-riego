INSERT INTO empresas_horticolas (
  id, vendedor, razon_social, sector, comuna, region, regiones_declaradas,
  operacion, hortalizas, fuente_agua, cuenca, correo, instagram, observaciones
) VALUES
  (
    'pro-verde', 'Pro Verde', NULL, NULL, NULL, NULL,
    'Coquimbo, Valparaíso, La Araucanía y Los Lagos',
    'Quilapilún, Huertos Familiares, Til Til',
    'Hortalizas de hoja y productos preelaborados',
    'Pozos profundos', NULL, NULL, NULL,
    'Pendiente identificar las comunas de los predios y analizar cada pozo y predio. El correo asociado contacto@ptoazul.cl está por confirmar.'
  ),
  (
    'pura-hoja', 'Pura Hoja', 'Hidropónicos La Cruz', 'La Cruz', 'La Cruz', 'Valparaíso',
    NULL, NULL,
    'Lechugas hidropónicas: Roble Verde, Lollo Bionda, Lollo Rosa, Española y Trio',
    'Pozos profundos, según los antecedentes recopilados', NULL, NULL, NULL,
    'Pendiente analizar el agua utilizada en hidroponía.'
  ),
  (
    'frutos-del-maipo', 'Frutos del Maipo', 'Agrícola Frutos del Maipo Ltda.',
    NULL, NULL, NULL, 'Maule, Ñuble y Biobío', 'Linares, Región del Maule',
    'Espárragos, habas, arvejas, porotos verdes, choclo, zanahoria, brócoli, coliflor, cebolla, zapallo, betarraga y papas',
    'Ríos y cuencas de cada zona', NULL, 'casamatriz@frutosdelmaipo.cl', NULL,
    'Trabaja con agricultores proveedores. Pendiente identificar las captaciones de agua.'
  ),
  (
    'hortinorte', 'Hortinorte', NULL, 'Pan de Azúcar', 'Coquimbo', 'Coquimbo',
    NULL, NULL, 'Lechuga, apio, brócoli, coliflor y repollo',
    'Río Elqui y pozos profundos', 'Elqui (captación superficial)', 'hda@hortinorte.cl', '@hortinorte',
    'También comercializa chirimoya, limón y papaya. Pendiente evaluar ambas fuentes de agua.'
  )
ON CONFLICT (id) DO NOTHING;
