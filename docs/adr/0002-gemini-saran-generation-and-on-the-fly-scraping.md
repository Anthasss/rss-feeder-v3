# Gemini Saran Generation with On-the-Fly Full-Text Scraping

**Saran** generation calls the Gemini API with one **Article** per request (paced to respect Free Tier RPM/RPD limits), scraping full article text on the fly from `article.url` with fallback to RSS `content_text` rather than persisting full article bodies in PostgreSQL.

## Considered Options

- **Persist scraped full text in `articles`**: Avoids re-fetching if an **Article** is reprocessed, but bloats database storage and duplicates content that is only needed once during **Saran** generation.
- **Pack multiple Articles into one Gemini prompt**: Uses fewer requests per minute, but risks output token truncation, weaker persona diversity, JSON parse failures, and all-or-nothing batch failures.
- **1 Article per request + on-the-fly scraping**: Keeps PostgreSQL lean (storing only generated **Saran** and per-**Article** processing status), isolates failures per **Article**, and pairs with client fan-out or bounded cron batches.
