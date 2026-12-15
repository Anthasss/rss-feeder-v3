CREATE TABLE "similarity_run_ranking_publications" (
	"run_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"rank" integer NOT NULL,
	"position" integer NOT NULL,
	"publication_id" integer NOT NULL,
	"similarity_score" double precision NOT NULL,
	CONSTRAINT "similarity_run_ranking_publications_pk" PRIMARY KEY("run_id","topic_id","rank","position")
);
--> statement-breakpoint
ALTER TABLE "similarity_run_ranking_publications" ADD CONSTRAINT "similarity_run_ranking_publications_publication_id_sinta_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."sinta_publications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "similarity_run_ranking_publications" ADD CONSTRAINT "similarity_run_ranking_publications_ranking_fk" FOREIGN KEY ("run_id","topic_id","rank") REFERENCES "public"."similarity_run_rankings"("run_id","topic_id","rank") ON DELETE cascade ON UPDATE no action;