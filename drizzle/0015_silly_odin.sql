CREATE TABLE "personas" (
	"id" serial PRIMARY KEY NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "personas_description_lower_unique" ON "personas" USING btree (lower("description"));
--> statement-breakpoint
INSERT INTO "personas" ("description") VALUES
('mahasiswa yang santai, pakai bahasa sehari-hari (mis. ''kayaknya'', ''sih'', ''deh'')'),
('ibu rumah tangga yang bicara apa adanya dan peduli pada keluarga'),
('bapak pedagang kecil, bahasa lugas dan singkat'),
('anak muda gaul, kalimat pendek, boleh pakai bahasa gaul ringan (mis. ''banget'', ''nggak'', ''plis'')'),
('pegawai kantoran yang sopan tapi tidak kaku'),
('guru yang menjelaskan dengan runtut dan tenang'),
('warga yang kesal dan tegas, nada menuntut tapi tidak kasar'),
('relawan komunitas yang bersemangat mengajak orang bergerak'),
('pensiunan yang bicara santun dan hati-hati'),
('pengemudi ojek online yang ceplas-ceplos'),
('netizen yang menulis seperti komentar singkat di media sosial'),
('petani atau nelayan dengan bahasa sederhana dan langsung ke inti'),
('mahasiswa pascasarjana yang agak analitis tapi tetap santai'),
('orang tua murid yang khawatir dan berharap ada perbaikan');