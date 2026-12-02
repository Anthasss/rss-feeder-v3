WITH normalized AS (
  SELECT
    "id",
    CASE
      WHEN clean_query IS NOT NULL AND clean_query <> ''
        THEN clean_base || '?' || clean_query
      ELSE clean_base
    END AS clean_url
  FROM (
    SELECT
      "id",
      CASE
        WHEN trimmed_base ~* '^https?://[^/]+'
          THEN lower(substring(trimmed_base FROM '^(https?://[^/]+)')) || substring(trimmed_base FROM '^https?://[^/]+(.*)$')
        ELSE trimmed_base
      END AS clean_base,
      (
        SELECT string_agg(param, '&' ORDER BY split_part(param, '=', 1), param)
        FROM unnest(string_to_array(raw_query, '&')) AS param
        WHERE param <> ''
          AND lower(split_part(param, '=', 1)) !~ '^(utm_.*|fbclid|gclid|mc_cid|mc_eid)$'
      ) AS clean_query
    FROM (
      SELECT
        "id",
        CASE
          WHEN raw_base ~* '^https?://[^/]+/.+/$'
            THEN regexp_replace(raw_base, '^(https?://[^/]+/.+)/$', '\1', 'i')
          ELSE raw_base
        END AS trimmed_base,
        raw_query
      FROM (
        SELECT
          "id",
          split_part(no_frag, '?', 1) AS raw_base,
          CASE
            WHEN strpos(no_frag, '?') > 0 THEN substr(no_frag, strpos(no_frag, '?') + 1)
            ELSE ''
          END AS raw_query
        FROM (
          SELECT
            "id",
            regexp_replace(btrim("url"), '#.*$', '') AS no_frag
          FROM "articles"
          WHERE "url" IS NOT NULL
        ) AS stripped_fragment
      ) AS split_query
    ) AS trimmed_path
  ) AS cleaned_url_parts
)
UPDATE "articles"
SET "url" = normalized.clean_url
FROM normalized
WHERE "articles"."id" = normalized."id"
  AND "articles"."url" IS DISTINCT FROM normalized.clean_url;
--> statement-breakpoint
WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "url"
      ORDER BY
        CASE "saran_status"
          WHEN 'completed' THEN 1
          WHEN 'no_problem' THEN 2
          WHEN 'pending' THEN 3
          WHEN 'error' THEN 4
          ELSE 5
        END ASC,
        "id" ASC
    ) AS rn
  FROM "articles"
  WHERE "url" IS NOT NULL
)
DELETE FROM "articles"
USING ranked
WHERE "articles"."id" = ranked."id"
  AND ranked.rn > 1;
--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_url_unique" UNIQUE("url");
