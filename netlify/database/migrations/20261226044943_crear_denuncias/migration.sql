CREATE TABLE "denuncias" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "denuncias_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"empresa" varchar(150) NOT NULL,
	"producto" varchar(150) NOT NULL,
	"supermercado" varchar(150) NOT NULL,
	"sucursal" varchar(150),
	"comentario" varchar(1500) NOT NULL,
	"publicada_en" timestamp with time zone DEFAULT now() NOT NULL
);
