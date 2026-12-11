CREATE TYPE "public"."sinta_import_status" AS ENUM('success', 'error');--> statement-breakpoint
CREATE TABLE "sinta_authors" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"department" text NOT NULL,
	"sinta_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sinta_authors_sinta_id_unique" UNIQUE("sinta_id")
);
--> statement-breakpoint
CREATE TABLE "sinta_imports" (
	"id" serial PRIMARY KEY NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"row_count" integer NOT NULL,
	"status" "sinta_import_status" NOT NULL,
	"error_message" text
);
--> statement-breakpoint
CREATE INDEX "sinta_authors_department_idx" ON "sinta_authors" USING btree ("department");--> statement-breakpoint
CREATE INDEX "sinta_imports_imported_at_idx" ON "sinta_imports" USING btree ("imported_at");