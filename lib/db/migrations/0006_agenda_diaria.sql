CREATE TABLE "agenda_lembrete" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "agenda_lembrete_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" integer NOT NULL,
	"stop_id" text NOT NULL,
	"linhas" jsonb NOT NULL,
	"horario" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agenda_lembrete" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notificacao_lembrete" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "notificacao_lembrete_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"agenda_id" integer NOT NULL,
	"rodada_id" text NOT NULL,
	"dia_servico" text NOT NULL,
	"servico" text NOT NULL,
	"antecedencia_min" integer NOT NULL,
	"referencia_id" text NOT NULL,
	"chegada_prevista" timestamp with time zone NOT NULL,
	"fonte" text NOT NULL,
	"disparado_em" timestamp with time zone NOT NULL,
	"lido_em" timestamp with time zone,
	CONSTRAINT "notificacao_etapa_unica" UNIQUE("agenda_id","rodada_id","dia_servico","servico","antecedencia_min")
);
--> statement-breakpoint
ALTER TABLE "notificacao_lembrete" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agenda_lembrete" ADD CONSTRAINT "agenda_lembrete_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_lembrete" ADD CONSTRAINT "agenda_lembrete_stop_id_gtfs_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."gtfs_ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacao_lembrete" ADD CONSTRAINT "notificacao_lembrete_agenda_id_agenda_lembrete_id_fk" FOREIGN KEY ("agenda_id") REFERENCES "public"."agenda_lembrete"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agenda_usuario_idx" ON "agenda_lembrete" USING btree ("usuario_id");