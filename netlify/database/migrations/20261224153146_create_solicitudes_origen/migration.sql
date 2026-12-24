CREATE TABLE "solicitudes_origen" (
	"folio" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"vendedor" varchar(150) NOT NULL,
	"correo" varchar(254) NOT NULL,
	"hortalizas" varchar(500) NOT NULL,
	"predio" varchar(150) NOT NULL,
	"comuna" varchar(100) NOT NULL,
	"region" varchar(100) NOT NULL,
	"estado" varchar(30) DEFAULT 'pendiente' NOT NULL,
	"recibida_en" timestamp with time zone DEFAULT now() NOT NULL
);
