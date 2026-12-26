import { date, doublePrecision, inet, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const solicitudesOrigen = pgTable('solicitudes_origen', {
  folio: uuid().defaultRandom().primaryKey(),
  vendedor: varchar({ length: 150 }).notNull(),
  correo: varchar({ length: 254 }).notNull(),
  instagram: varchar({ length: 30 }),
  hortalizas: varchar({ length: 500 }).notNull(),
  predio: varchar({ length: 150 }).notNull(),
  comuna: varchar({ length: 100 }).notNull(),
  region: varchar({ length: 100 }).notNull(),
  estado: varchar({ length: 30 }).default('pendiente').notNull(),
  recibidaEn: timestamp('recibida_en', { withTimezone: true }).defaultNow().notNull(),
});

export const empresasHorticolas = pgTable('empresas_horticolas', {
  id: text().primaryKey(),
  vendedor: text().notNull(),
  razonSocial: text('razon_social'),
  predio: text(),
  sector: text(),
  comuna: text(),
  region: text(),
  regionesDeclaradas: text('regiones_declaradas'),
  operacion: text(),
  hortalizas: text().notNull(),
  fuenteAgua: text('fuente_agua').notNull(),
  cuenca: text(),
  profundidadPozo: text('profundidad_pozo'),
  analisisAgua: text('analisis_agua'),
  analisisSuelo: text('analisis_suelo'),
  analisisHortalizas: text('analisis_hortalizas'),
  correo: text(),
  instagram: text(),
  clicsInstagram: integer('clics_instagram').default(0).notNull(),
  observaciones: text(),
});

export const medicionesAgua = pgTable('mediciones_agua', {
  id: uuid().defaultRandom().primaryKey(),
  tramo: varchar({ length: 50 }).notNull(),
  fecha: varchar({ length: 10 }).notNull(),
  matriz: varchar({ length: 20 }).default('agua').notNull(),
  metal: varchar({ length: 30 }).notNull(),
  valor: doublePrecision().notNull(),
  fuente: varchar({ length: 500 }).notNull(),
  puntoMuestreo: varchar('punto_muestreo', { length: 200 }),
  observaciones: text(),
  registradaEn: timestamp('registrada_en', { withTimezone: true }).defaultNow().notNull(),
});

export const denuncias = pgTable('denuncias', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  empresa: varchar({ length: 150 }).notNull(),
  producto: varchar({ length: 150 }).notNull(),
  supermercado: varchar({ length: 150 }).notNull(),
  sucursal: varchar({ length: 150 }),
  comentario: varchar({ length: 1500 }).notNull(),
  publicadaEn: timestamp('publicada_en', { withTimezone: true }).defaultNow().notNull(),
});

export const cuposDenuncias = pgTable('cupos_denuncias', {
  ip: inet().primaryKey(),
  dia: date().notNull(),
  cantidad: integer().notNull(),
});
