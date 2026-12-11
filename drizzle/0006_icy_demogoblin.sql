CREATE TABLE "sinta_publication_imports" (
	"id" serial PRIMARY KEY NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_count" integer NOT NULL,
	"status" "sinta_import_status" NOT NULL,
	"error_message" text
);
--> statement-breakpoint
CREATE TABLE "sinta_publications" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_id" integer NOT NULL,
	"sinta_id" integer NOT NULL,
	"author_name" text NOT NULL,
	"department" text,
	"source" text,
	"title" text NOT NULL,
	"year" integer,
	"venue" text,
	"cited" text,
	"quartile" text,
	"url" text,
	"meta" text,
	"page" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sinta_publications" ADD CONSTRAINT "sinta_publications_author_id_sinta_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."sinta_authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sinta_publication_imports_imported_at_idx" ON "sinta_publication_imports" USING btree ("imported_at");--> statement-breakpoint
CREATE INDEX "sinta_publications_author_id_idx" ON "sinta_publications" USING btree ("author_id");