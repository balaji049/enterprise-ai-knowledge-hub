# Enterprise AI Knowledge Hub

An employee can ask a question about an uploaded policy and open the source document to check the answer. The app uses retrieval-augmented generation (RAG) to search passages within the employee’s department. Administrators manage files and employee accounts.

[Hosted demo](https://enterprise-ai-knowledge-hub-client.onrender.com) · [Source](https://github.com/balaji049/enterprise-ai-knowledge-hub) · [Retrieval benchmark](python-ai/benchmark.py)

The hosted demo can run a different revision. Use the local setup below to reproduce this branch. Only use synthetic or approved material. Passage text goes to external AI providers.

## How a question becomes an answer

1. React sends a question and conversation ID to Express. The API verifies the signed session and reloads the current employee from MongoDB. It checks both employee and department before reading a conversation.
2. FastAPI embeds the question using Gemini `gemini-embedding-001`. Chroma searches up to five chunks with cosine distance and a department metadata filter.
3. Groq serves `openai/gpt-oss-120b` through an OpenAI-compatible client. The prompt includes the retrieved excerpts. An empty retrieval skips generation.
4. The API stores the question and answer after generation succeeds. The UI shows the source names, page numbers and similarity scores. These are retrieval results. They do not prove that every sentence is supported.

Admins upload text-based PDFs or DOCX files up to 20 MB. PyMuPDF extracts PDF text with page numbers. Python-docx reads paragraphs as one logical page. The splitter uses up to 1,200 characters per passage and 200 characters of overlap within a page. Scanned images need OCR outside this app. Deleting a file through Express requests removal of its department-scoped vectors before removing the upload and database record.

## Run locally with Docker Compose

Use Docker Compose v2. From the root of a checkout of this branch, copy the template.

```sh
cp .env.example .env
```

Set a unique random `JWT_SECRET` and a local-only `DEMO_PASSWORD` of 12 or more characters and up to 72 bytes. Use separate values. Set `GEMINI_API_KEY` for indexing and retrieval and `GROQ_API_KEY` for generation. You can run the tests and offline benchmark without either provider key.

```sh
docker compose up --build -d --wait
docker compose run --rm seed
```

Open [localhost:3000](http://localhost:3000). Look up a demo employee ID and role in [the fixtures](server/scripts/seedData.js). Select that role and department and use the local password. The seeder creates missing accounts and skips existing IDs. Changing the environment file does not update an existing password. Never seed a production database.

For a quick walkthrough, upload a synthetic HR policy with a unique sentence as an HR admin. Ask about it as an HR employee and check the cited page. Repeat as an IT employee and verify the HR file is absent from the sources. Delete the file as an HR admin and run a fresh query. Existing chat history retains previous answers.

The browser talks to Express on [localhost:5000](http://localhost:5000/api/health). MongoDB and FastAPI stay on the Compose network. The internal FastAPI service trusts Express to supply a department and must remain private. Named volumes hold uploads, MongoDB data and Chroma. Run `docker compose down` to stop services and keep the data.

## Run without Docker

Use Node.js 24, Python 3.12 and MongoDB. Run each service in a separate terminal. Copy only the required variables into the service-specific files or export them in the shell.

| Directory | Environment | Commands |
| --- | --- | --- |
| `python-ai` | Set `GEMINI_API_KEY` and `GROQ_API_KEY` in `.env`. `VECTOR_DB` defaults to `./vector_db`. | Activate a virtual environment, then run `python -m pip install -r requirements.txt` and `python -m uvicorn app.main:app --port 8000`. |
| `server` | Set `MONGODB_URI` and `JWT_SECRET` in `.env`. For demos set `DEMO_PASSWORD`. `AI_SERVICE_URL` defaults to `http://localhost:8000/api`. | Run `npm ci`, optionally `npm run seed` on an isolated local database, then `npm start`. |
| `client` | `REACT_APP_API_URL` defaults to `http://localhost:5000/api`. | Run `npm ci` and `npm start`. |

The API defaults to port 5000. Set `PORT` and `CLIENT_URL` in the server environment if using different ports or a different client origin. Never place provider keys in the browser build.

## Tests and measurements

Run the following commands from the repository root after installing dependencies and activating the Python environment.

```sh
(cd client && CI=true npm test -- --watchAll=false --runInBand && npm run build)
(cd server && npm test)
(cd python-ai && python -m unittest discover -s tests -v)
(cd python-ai && python benchmark.py --repeats 3)
```

- React tests use simulated API responses to check department labels, citations, history and retries.
- Node tests use local HTTP requests with simulated database and provider calls. They cover sign-in, authorization, ownership, input validation, upload outcomes and upstream errors.
- Python tests exercise FastAPI, PDF and DOCX parsing, chunk boundaries and an isolated Chroma index with simulated embeddings and generation.

The [benchmark](python-ai/benchmark.py) creates 20 synthetic DOCX files covering the same 10 topics in HR and IT. Each of the 20 questions has one expected file. Three passes issue 60 requests. A new temporary index is created for every run.

| Output | Meaning |
| --- | --- |
| `hit_at_1`, `hit_at_5` | Fraction of questions with the expected document in the first result or first five results |
| `wrong_department_sources` | Number of returned sources belonging to another department |
| `p50_ms`, `p95_ms` | Nearest-rank latency of in-process FastAPI chat requests including retrieval, excluding indexing, Express and browser network time |
| `top_1_misses` | Expected file and returned ranking for each missed first result |

By default the script uses deterministic token counts and a fixed generation response. This checks the retrieval pipeline and department filtering. Results cannot establish production latency, semantic accuracy or answer quality. The test exits unsuccessfully on a department mismatch or an offline first-result regression.

For a separate provider-backed run, execute `python benchmark.py --live` from `python-ai` with both keys set. This sends synthetic inputs to Gemini and Groq and may incur charges. Score answer correctness separately with a reviewed set of questions and expected supporting passages.

## Engineering limits

Indexing is synchronous. A provider timeout can require manual cleanup or a new upload. MongoDB, the filesystem and Chroma do not share a transaction. A production deployment would need reconciliation after partial failures, stronger session management and a retention policy for chat history. The landing page labels example analytics as simulated.

Built by [Balaji Bhairwad](https://github.com/balaji049).
