ALTER TYPE "public"."evento_status" ADD VALUE 'encerrado_sem_aviso';--> statement-breakpoint
ALTER TYPE "public"."evento_tipo" ADD VALUE 'sem_gps_validacoes';--> statement-breakpoint
ALTER TYPE "public"."evento_tipo" ADD VALUE 'sem_tracado_validacoes';--> statement-breakpoint
CREATE TABLE "cartao_demo" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" integer NOT NULL,
	"consentido_em" timestamp with time zone,
	"preferencia_linha" text DEFAULT '483' NOT NULL,
	"preferencia_ponto" text DEFAULT '2020O00082C0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consumo_ia" (
	"dia" text PRIMARY KEY NOT NULL,
	"investigacoes" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "falha_sintetica" (
	"id" text PRIMARY KEY NOT NULL,
	"id_veiculo" text NOT NULL,
	"tipo" text NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"fim" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "validacao_sintetica" (
	"id" text PRIMARY KEY NOT NULL,
	"id_veiculo" text NOT NULL,
	"servico" text NOT NULL,
	"stop_id" text NOT NULL,
	"cartao" text NOT NULL,
	"ocorrido_em" timestamp with time zone NOT NULL,
	"disponivel_em" timestamp with time zone NOT NULL,
	"origem" text DEFAULT 'sintetica' NOT NULL,
	"semente" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "passagem" DROP CONSTRAINT "passagem_unica";--> statement-breakpoint
ALTER TABLE "decisao" ADD COLUMN "publicar" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "evento" ADD COLUMN "rodada_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "evento" ADD COLUMN "origem" text DEFAULT 'real' NOT NULL;--> statement-breakpoint
ALTER TABLE "evento" ADD COLUMN "elegivel_ia" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "evento" ADD COLUMN "resolvido_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "status" text DEFAULT 'em_andamento' NOT NULL;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "erro" text;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "as_of" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "investigacao" ADD COLUMN "consumo" jsonb;--> statement-breakpoint
ALTER TABLE "passagem" ADD COLUMN "sequencia" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "passagem" ADD COLUMN "rodada_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "passagem" ADD COLUMN "disponivel_em" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "relogio" ADD COLUMN "rodada_id" text DEFAULT 'inicial' NOT NULL;--> statement-breakpoint
ALTER TABLE "relogio" ADD COLUMN "cenario" text DEFAULT 'real' NOT NULL;--> statement-breakpoint
ALTER TABLE "relogio" ADD COLUMN "processado_ate" timestamp with time zone DEFAULT '2026-11-21T13:00:00Z'::timestamptz NOT NULL;--> statement-breakpoint
ALTER TABLE "relogio" ADD COLUMN "estado" jsonb;--> statement-breakpoint
ALTER TABLE "cartao_demo" ADD CONSTRAINT "cartao_demo_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "validacao_disponivel_idx" ON "validacao_sintetica" USING btree ("disponivel_em");--> statement-breakpoint
CREATE INDEX "validacao_veiculo_idx" ON "validacao_sintetica" USING btree ("id_veiculo","disponivel_em");--> statement-breakpoint
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_evento_id_unique" UNIQUE("evento_id");--> statement-breakpoint
ALTER TABLE "passagem" ADD CONSTRAINT "passagem_unica" UNIQUE("rodada_id","id_veiculo","shape_id","volta","sequencia");