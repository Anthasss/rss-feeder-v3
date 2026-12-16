# 02: Create notebook v10 with a validated config cell

**What to build:** The similarity notebook exists as v10 (`Pemetaan_Author_Topic_v10_qwen.ipynb`). Its config cell includes a notebook name input prefilled with the filename and an empty notebook URL input, alongside the existing method, title language and K inputs. Running the notebook stops immediately with a clear error if any config input is missing or if the URL is not an `http(s)` URL. Its save cell records the notebook name and URL, so a run made with v10 shows its notebook URL in the app.

**Blocked by:** 01 - Record and show the Notebook URL (app side).

**Status:** ready-for-agent

- [ ] `notebook/Pemetaan_Author_Topic_v10_qwen.ipynb` is created as a copy of v9; v9 is left untouched.
- [ ] The config cell defines `NOTEBOOK_NAME` (prefilled `Pemetaan_Author_Topic_v10_qwen.ipynb`) and `NOTEBOOK_URL` (empty), alongside `SELECTED_METHOD`, `TITLE_LANGUAGE` and `K_TOP`.
- [ ] The config cell raises `ValueError` before any further cell runs if any of method, title language, K, notebook name or notebook URL is missing, and if the URL does not start with `http://` or `https://`; the message lists every missing/invalid field.
- [ ] The save cell inserts `notebook` and `notebook_url` from the config values (and still inserts the remaining columns that exist at this point, with `notebook_version` set to `v10`).
- [ ] Manual verification: an empty URL stops the run; a valid URL is saved and appears as a link in the Similarity sidebar.
