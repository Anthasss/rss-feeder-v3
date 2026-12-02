CREATE TYPE "public"."saran_status" AS ENUM('pending', 'completed', 'no_problem', 'error');--> statement-breakpoint
CREATE TABLE "saran" (
	"id" serial PRIMARY KEY NOT NULL,
	"article_id" integer NOT NULL,
	"masalah" text NOT NULL,
	"saran" text NOT NULL,
	"bukti_kutipan" text NOT NULL,
	"persona" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "saran_status" "saran_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "saran_error" text;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "saran_processed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "saran" ADD CONSTRAINT "saran_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saran_article_id_idx" ON "saran" USING btree ("article_id");--> statement-breakpoint
CREATE INDEX "articles_saran_status_idx" ON "articles" USING btree ("saran_status");