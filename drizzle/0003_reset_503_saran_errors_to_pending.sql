UPDATE "articles"
SET
  "saran_status" = 'pending',
  "saran_error" = NULL,
  "saran_processed_at" = NULL
WHERE "saran_status" = 'error'
  AND ("saran_error" ILIKE '%503%' OR "saran_error" ILIKE '%UNAVAILABLE%');
