CREATE TABLE "similarity_run_rankings" (
	"run_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"author_id" integer NOT NULL,
	"rank" integer NOT NULL,
	"shrunk_score" double precision NOT NULL,
	CONSTRAINT "similarity_run_rankings_pk" PRIMARY KEY("run_id","topic_id","rank"),
	CONSTRAINT "similarity_run_rankings_run_topic_author_unique" UNIQUE("run_id","topic_id","author_id")
);
--> statement-breakpoint
ALTER TABLE "similarity_run_rankings" ADD CONSTRAINT "similarity_run_rankings_run_id_similarity_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."similarity_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "similarity_run_rankings" ADD CONSTRAINT "similarity_run_rankings_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "similarity_run_rankings" ADD CONSTRAINT "similarity_run_rankings_author_id_sinta_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."sinta_authors"("id") ON DELETE restrict ON UPDATE no action;