CREATE TABLE "geocache" (
	"chave" text PRIMARY KEY NOT NULL,
	"resultado" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gtfs_calendario" (
	"id" text PRIMARY KEY NOT NULL,
	"dados" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gtfs_padrao" (
	"id" text PRIMARY KEY NOT NULL,
	"dados" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gtfs_ponto" (
	"stop_id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"lat" real NOT NULL,
	"lon" real NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proposta_lembrete" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" integer NOT NULL,
	"rodada_id" text NOT NULL,
	"stop_id" text NOT NULL,
	"servico" text NOT NULL,
	"antecedencia_min" integer NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"confirmado_em" timestamp with time zone,
	"lembrete_id" integer
);
--> statement-breakpoint
ALTER TABLE "lembrete" DROP CONSTRAINT "lembrete_stop_id_ponto_stop_id_fk";
--> statement-breakpoint
ALTER TABLE "lembrete" DROP CONSTRAINT "lembrete_servico_linha_servico_fk";
--> statement-breakpoint
ALTER TABLE "consumo_ia" ADD COLUMN "chamadas" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "consumo_ia" ADD COLUMN "tokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "contexto" jsonb;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "dossie" jsonb;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "cursor" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "lembrete" ADD COLUMN "rodada_id" text;--> statement-breakpoint
ALTER TABLE "mensagem" ADD COLUMN "stop_id" text;--> statement-breakpoint
ALTER TABLE "mensagem" ADD COLUMN "rodada_id" text;--> statement-breakpoint
ALTER TABLE "proposta_lembrete" ADD CONSTRAINT "proposta_lembrete_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposta_lembrete" ADD CONSTRAINT "proposta_lembrete_stop_id_gtfs_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."gtfs_ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposta_lembrete" ADD CONSTRAINT "proposta_lembrete_lembrete_id_lembrete_id_fk" FOREIGN KEY ("lembrete_id") REFERENCES "public"."lembrete"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO gtfs_ponto SELECT stop_id, nome, lat, lon FROM ponto ON CONFLICT DO NOTHING;
--> statement-breakpoint
ALTER TABLE "lembrete" ADD CONSTRAINT "lembrete_stop_id_gtfs_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."gtfs_ponto"("stop_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE geocache ENABLE ROW LEVEL SECURITY;
ALTER TABLE gtfs_ponto ENABLE ROW LEVEL SECURITY;
ALTER TABLE gtfs_padrao ENABLE ROW LEVEL SECURITY;
ALTER TABLE gtfs_calendario ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposta_lembrete ENABLE ROW LEVEL SECURITY;
