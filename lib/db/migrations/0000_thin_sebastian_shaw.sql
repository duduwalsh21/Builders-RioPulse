CREATE TYPE "public"."aviso_status" AS ENUM('ativo', 'encerrado', 'expirado');--> statement-breakpoint
CREATE TYPE "public"."decisao_acao" AS ENUM('aceitou', 'ajustou', 'rejeitou');--> statement-breakpoint
CREATE TYPE "public"."evento_status" AS ENUM('novo', 'em_investigacao', 'aguardando_operador', 'publicado', 'rejeitado', 'expirado');--> statement-breakpoint
CREATE TYPE "public"."evento_tipo" AS ENUM('buraco', 'comboio', 'desvio');--> statement-breakpoint
CREATE TYPE "public"."lembrete_status" AS ENUM('ativo', 'disparado', 'cancelado');--> statement-breakpoint
CREATE TABLE "aviso" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "aviso_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"evento_id" integer NOT NULL,
	"texto" text NOT NULL,
	"servico" text NOT NULL,
	"valido_de" timestamp with time zone NOT NULL,
	"valido_ate" timestamp with time zone,
	"status" "aviso_status" DEFAULT 'ativo' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aviso_ponto" (
	"aviso_id" integer NOT NULL,
	"stop_id" text NOT NULL,
	CONSTRAINT "aviso_ponto_aviso_id_stop_id_pk" PRIMARY KEY("aviso_id","stop_id")
);
--> statement-breakpoint
CREATE TABLE "decisao" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "decisao_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"evento_id" integer NOT NULL,
	"acao" "decisao_acao" NOT NULL,
	"texto_final" text,
	"operador" text NOT NULL,
	"decidido_em_simulado" timestamp with time zone NOT NULL,
	"decidido_em_real" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "decisao_evento_id_unique" UNIQUE("evento_id")
);
--> statement-breakpoint
CREATE TABLE "evento" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "evento_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"chave" text NOT NULL,
	"tipo" "evento_tipo" NOT NULL,
	"servico" text,
	"shape_id" text,
	"stop_id" text,
	"id_veiculo" text,
	"detectado_em" timestamp with time zone NOT NULL,
	"evidencia" jsonb NOT NULL,
	"confianca_regra" real NOT NULL,
	"regra" text NOT NULL,
	"status" "evento_status" DEFAULT 'novo' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evento_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
CREATE TABLE "intervalo_tipico" (
	"stop_id" text NOT NULL,
	"shape_id" text NOT NULL,
	"faixa_15min" smallint NOT NULL,
	"mediana_s" integer NOT NULL,
	"amostras" integer NOT NULL,
	CONSTRAINT "intervalo_tipico_stop_id_shape_id_faixa_15min_pk" PRIMARY KEY("stop_id","shape_id","faixa_15min")
);
--> statement-breakpoint
CREATE TABLE "investigacao" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "investigacao_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"evento_id" integer NOT NULL,
	"modelo" text NOT NULL,
	"passos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"diagnostico" text,
	"confianca" real,
	"recomendacao" text,
	"texto_sugerido" text,
	"pontos_sugeridos" jsonb,
	"alternativa" text,
	"iniciada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"concluida_em" timestamp with time zone,
	"avaliado_em_simulado" timestamp with time zone,
	CONSTRAINT "investigacao_evento_id_unique" UNIQUE("evento_id")
);
--> statement-breakpoint
CREATE TABLE "lembrete" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "lembrete_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" integer NOT NULL,
	"stop_id" text NOT NULL,
	"servico" text NOT NULL,
	"antecedencia_min" integer NOT NULL,
	"status" "lembrete_status" DEFAULT 'ativo' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"disparado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "linha" (
	"servico" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"route_id" text
);
--> statement-breakpoint
CREATE TABLE "mensagem" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "mensagem_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" integer NOT NULL,
	"papel" text NOT NULL,
	"conteudo" text NOT NULL,
	"ferramentas" jsonb,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "passagem" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "passagem_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"id_veiculo" text NOT NULL,
	"stop_id" text NOT NULL,
	"shape_id" text NOT NULL,
	"volta" integer NOT NULL,
	"instante" timestamp with time zone NOT NULL,
	CONSTRAINT "passagem_unica" UNIQUE("id_veiculo","stop_id","shape_id","volta")
);
--> statement-breakpoint
CREATE TABLE "ponto" (
	"stop_id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ponto_trajeto" (
	"shape_id" text NOT NULL,
	"sequencia" integer NOT NULL,
	"stop_id" text NOT NULL,
	"distancia_m" double precision NOT NULL,
	CONSTRAINT "ponto_trajeto_shape_id_sequencia_pk" PRIMARY KEY("shape_id","sequencia")
);
--> statement-breakpoint
CREATE TABLE "registro_gps" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "registro_gps_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"id_veiculo" text NOT NULL,
	"servico" text,
	"shape_id" text,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"velocidade" real,
	"datetime" timestamp with time zone NOT NULL,
	"minuto_utc" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "relogio" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"inicio_real" timestamp with time zone NOT NULL,
	"inicio_simulado" timestamp with time zone NOT NULL,
	"velocidade" real DEFAULT 1 NOT NULL,
	"pausado" boolean DEFAULT true NOT NULL,
	CONSTRAINT "relogio_linha_unica" CHECK ("relogio"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "tempo_trecho" (
	"shape_id" text NOT NULL,
	"de_stop" text NOT NULL,
	"para_stop" text NOT NULL,
	"faixa_15min" smallint NOT NULL,
	"mediana_s" integer NOT NULL,
	"amostras" integer NOT NULL,
	CONSTRAINT "tempo_trecho_shape_id_de_stop_para_stop_faixa_15min_pk" PRIMARY KEY("shape_id","de_stop","para_stop","faixa_15min")
);
--> statement-breakpoint
CREATE TABLE "trajeto" (
	"shape_id" text PRIMARY KEY NOT NULL,
	"servico" text NOT NULL,
	"direction_id" smallint,
	"destino" text NOT NULL,
	"comprimento_m" double precision NOT NULL,
	"geometria" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "usuario_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "veiculo" (
	"id_veiculo" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_evento_id_evento_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_servico_linha_servico_fk" FOREIGN KEY ("servico") REFERENCES "public"."linha"("servico") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aviso_ponto" ADD CONSTRAINT "aviso_ponto_aviso_id_aviso_id_fk" FOREIGN KEY ("aviso_id") REFERENCES "public"."aviso"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aviso_ponto" ADD CONSTRAINT "aviso_ponto_stop_id_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisao" ADD CONSTRAINT "decisao_evento_id_evento_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evento" ADD CONSTRAINT "evento_servico_linha_servico_fk" FOREIGN KEY ("servico") REFERENCES "public"."linha"("servico") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evento" ADD CONSTRAINT "evento_shape_id_trajeto_shape_id_fk" FOREIGN KEY ("shape_id") REFERENCES "public"."trajeto"("shape_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evento" ADD CONSTRAINT "evento_stop_id_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evento" ADD CONSTRAINT "evento_id_veiculo_veiculo_id_veiculo_fk" FOREIGN KEY ("id_veiculo") REFERENCES "public"."veiculo"("id_veiculo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intervalo_tipico" ADD CONSTRAINT "intervalo_tipico_shape_id_trajeto_shape_id_fk" FOREIGN KEY ("shape_id") REFERENCES "public"."trajeto"("shape_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investigacao" ADD CONSTRAINT "investigacao_evento_id_evento_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembrete" ADD CONSTRAINT "lembrete_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembrete" ADD CONSTRAINT "lembrete_stop_id_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembrete" ADD CONSTRAINT "lembrete_servico_linha_servico_fk" FOREIGN KEY ("servico") REFERENCES "public"."linha"("servico") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagem" ADD CONSTRAINT "mensagem_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passagem" ADD CONSTRAINT "passagem_id_veiculo_veiculo_id_veiculo_fk" FOREIGN KEY ("id_veiculo") REFERENCES "public"."veiculo"("id_veiculo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passagem" ADD CONSTRAINT "passagem_stop_id_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passagem" ADD CONSTRAINT "passagem_shape_id_trajeto_shape_id_fk" FOREIGN KEY ("shape_id") REFERENCES "public"."trajeto"("shape_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ponto_trajeto" ADD CONSTRAINT "ponto_trajeto_shape_id_trajeto_shape_id_fk" FOREIGN KEY ("shape_id") REFERENCES "public"."trajeto"("shape_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ponto_trajeto" ADD CONSTRAINT "ponto_trajeto_stop_id_ponto_stop_id_fk" FOREIGN KEY ("stop_id") REFERENCES "public"."ponto"("stop_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registro_gps" ADD CONSTRAINT "registro_gps_id_veiculo_veiculo_id_veiculo_fk" FOREIGN KEY ("id_veiculo") REFERENCES "public"."veiculo"("id_veiculo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tempo_trecho" ADD CONSTRAINT "tempo_trecho_shape_id_trajeto_shape_id_fk" FOREIGN KEY ("shape_id") REFERENCES "public"."trajeto"("shape_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trajeto" ADD CONSTRAINT "trajeto_servico_linha_servico_fk" FOREIGN KEY ("servico") REFERENCES "public"."linha"("servico") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aviso_ponto_stop_idx" ON "aviso_ponto" USING btree ("stop_id");--> statement-breakpoint
CREATE INDEX "evento_status_idx" ON "evento" USING btree ("status","detectado_em");--> statement-breakpoint
CREATE INDEX "passagem_ponto_idx" ON "passagem" USING btree ("stop_id","shape_id","instante");--> statement-breakpoint
CREATE INDEX "ponto_trajeto_stop_idx" ON "ponto_trajeto" USING btree ("stop_id");--> statement-breakpoint
CREATE INDEX "registro_gps_minuto_idx" ON "registro_gps" USING btree ("minuto_utc");--> statement-breakpoint
CREATE INDEX "registro_gps_veiculo_datetime_idx" ON "registro_gps" USING btree ("id_veiculo","datetime");