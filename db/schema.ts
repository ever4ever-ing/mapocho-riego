import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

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
