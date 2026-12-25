CREATE TABLE "mediciones_agua" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tramo" varchar(50) NOT NULL,
	"fecha" varchar(10) NOT NULL,
	"matriz" varchar(20) DEFAULT 'agua' NOT NULL,
	"metal" varchar(30) NOT NULL,
	"valor" double precision NOT NULL,
	"fuente" varchar(500) NOT NULL,
	"punto_muestreo" varchar(200),
	"observaciones" text,
	"registrada_en" timestamptz DEFAULT now() NOT NULL
);
