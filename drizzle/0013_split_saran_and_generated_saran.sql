CREATE TABLE "generated_saran" (
	"saran_id" integer PRIMARY KEY NOT NULL,
	"article_id" integer NOT NULL,
	"masalah" text NOT NULL,
	"bukti_kutipan" text NOT NULL,
	"persona" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "generated_saran" ADD CONSTRAINT "generated_saran_saran_id_saran_id_fk" FOREIGN KEY ("saran_id") REFERENCES "public"."saran"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_saran" ADD CONSTRAINT "generated_saran_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "generated_saran_article_id_idx" ON "generated_saran" USING btree ("article_id");--> statement-breakpoint
INSERT INTO "generated_saran" ("saran_id", "article_id", "masalah", "bukti_kutipan", "persona")
SELECT "id", "article_id", "masalah", "bukti_kutipan", "persona" FROM "saran";--> statement-breakpoint
CREATE OR REPLACE FUNCTION "generated_saran_delete_parent_saran"()
RETURNS trigger AS $$
BEGIN
	DELETE FROM "saran" WHERE "id" = OLD."saran_id";
	RETURN OLD;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "generated_saran_after_delete"
AFTER DELETE ON "generated_saran"
FOR EACH ROW EXECUTE FUNCTION "generated_saran_delete_parent_saran"();--> statement-breakpoint
ALTER TABLE "saran" DROP CONSTRAINT "saran_article_id_articles_id_fk";--> statement-breakpoint
DROP INDEX "saran_article_id_idx";--> statement-breakpoint
CREATE INDEX "saran_created_at_idx" ON "saran" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "saran" DROP COLUMN "article_id";--> statement-breakpoint
ALTER TABLE "saran" DROP COLUMN "masalah";--> statement-breakpoint
ALTER TABLE "saran" DROP COLUMN "bukti_kutipan";--> statement-breakpoint
ALTER TABLE "saran" DROP COLUMN "persona";
