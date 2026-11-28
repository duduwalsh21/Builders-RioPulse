-- O app usa conexão de servidor. Sem políticas, anon/authenticated não acessam as tabelas via Data API.
-- O proprietário/role administrativa continua acessando para migrations e aplicação.
ALTER TABLE "public"."linha" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."trajeto" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."ponto" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."ponto_trajeto" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."veiculo" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."registro_gps" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."passagem" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."tempo_trecho" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."intervalo_tipico" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."evento" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."investigacao" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."decisao" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."aviso" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."aviso_ponto" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."usuario" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."lembrete" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."mensagem" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."relogio" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."validacao_sintetica" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."falha_sintetica" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."cartao_demo" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."consumo_ia" ENABLE ROW LEVEL SECURITY;
