# AI Video Learning and Summarisation Platform

**Document type:** Master product and technical implementation blueprint
**Version:** 1.0
**Initial production capacity:** 1,000 active users
**Development approach:** MVP 1 → MVP 2
**Processing architecture:** Asynchronous cloud processing

---

# PART 1 — PRODUCT DEFINITION

## 1.1 What We Are Building

A web platform that accepts a user-uploaded video or a supported video URL, analyses its actual spoken and visual content, and produces up to five distinct learning outputs. Every output must be traceable to what the speaker actually said and showed. The system must not generate generic explanations or invent content not present in the video.

## 1.2 The Five Outputs

| # | Output | Constraint |
|---|--------|------------|
| 1 | Short video summary | Under 60 seconds, natural cuts only |
| 2 | Extended video summary | Under 5 minutes, natural cuts only |
| 3 | PDF explainer | Subject-appropriate layout, transcript-grounded |
| 4 | Audio explainer | Spoken teaching narrative, transcript-grounded |
| 5 | Interactive chatbot | Questions answered from transcript content only |

The user selects which outputs they want before submitting. Unselected outputs are never generated.

## 1.3 User Journey

```
Open site → Register / Login
→ Upload video or paste supported URL
→ Select desired outputs
→ Submit job
→ [Backend returns job ID immediately — no waiting]
→ Processing runs asynchronously in cloud workers
→ User can leave and return at any time
→ Each output appears individually as it completes
→ User views, plays, downloads, or chats
→ Job remains accessible in history
```

The UI must display five distinct states per output: `waiting`, `processing`, `completed`, `partially_completed`, `failed`.

## 1.4 Core System Requirements

- Complete user isolation — no user can read another user's data, files, or job state
- Concurrent job processing across many users simultaneously
- Heavy processing never executes inside HTTP request handlers
- All job and task state is persisted in PostgreSQL, not in Redis
- Individual output failures must not affect other outputs in the same job
- Outputs the user did not select are never generated
- File-size, processing duration, and usage quota limits are enforced
- The application remains responsive while jobs are queued or processing
- Infrastructure scales horizontally without redesigning the application

---

# PART 2 — TECHNOLOGY STACK

## 2.1 Frontend

**Next.js 14 + TypeScript + Tailwind CSS + shadcn/ui**

Hosted on Vercel. Responsible for all user-facing screens. Never executes video processing logic.

Screens:
- Landing page
- Registration and login
- Dashboard
- Video upload and URL submission
- Output selection
- Job progress view (per-output status)
- Video player (generated summaries)
- PDF viewer and download
- Audio player and download
- Video chatbot
- Processing history
- Account and usage settings

## 2.2 Backend API

**Python 3.11 + FastAPI**

Hosted on Render Web Service. Handles HTTP requests, authentication verification, input validation, job creation, and status retrieval. Never runs FFmpeg, Whisper, or any long-running operation directly inside a request handler.

## 2.3 Background Workers

**Python + Celery**

Hosted on Render Background Worker services. Execute all long-running processing tasks. Update PostgreSQL job records directly. Upload completed files to Supabase Storage.

## 2.4 Database

**Supabase PostgreSQL + pgvector extension**

Single source of truth for all application state. Row Level Security enforces user isolation at the database layer, independent of application code.

## 2.5 File Storage

**Supabase Storage**

Stores video files, generated output files, extracted screenshots, thumbnails, and audio files. The database stores paths and metadata only — never binary content.

Temporary worker files must be deleted from the worker filesystem after each task completes or fails.

## 2.6 Task Broker

**Render Key Value (Redis-compatible)**

Used exclusively as the Celery message broker. Not used for permanent application state. If Redis data is lost, job records in PostgreSQL remain intact.

## 2.7 Processing Tools

| Tool | Role |
|------|------|
| FFprobe | Media inspection, format and duration validation |
| FFmpeg | Audio/video extraction, cutting, joining, encoding, frame capture |
| Whisper | Speech-to-text transcription with word-level timestamps |
| OpenRouter | LLM API access for analysis and script generation |
| Playwright | Headless Chromium HTML/CSS → PDF rendering |
| TTS provider | Text-to-speech audio synthesis |
| pgvector | Vector similarity search for chatbot transcript retrieval |

---

# PART 3 — SERVICE COMMUNICATION

## 3.1 Request Flow

```
Browser
  └─→ Next.js (Vercel)
        └─→ FastAPI (Render Web Service)
              ├─→ Supabase Auth          [verify JWT token]
              ├─→ Supabase PostgreSQL    [read / write records]
              └─→ Celery Broker (Redis)  [submit background task]
                        └─→ Celery Worker (Render Background Worker)
                              ├─→ Supabase Storage    [fetch source files]
                              ├─→ Supabase Storage    [upload output files]
                              └─→ Supabase PostgreSQL [update task status]

Browser ←── FastAPI  [job_id returned immediately after submission]
Browser ──→ FastAPI  [polls GET /jobs/{job_id} for status updates]
```

## 3.2 Hosting Boundaries

**Vercel** — Serves the Next.js frontend only. No processing logic runs here.

**Render Web Service** — Runs FastAPI. Accepts HTTP requests, verifies tokens, validates input, creates job records, returns identifiers, serves status and output endpoints.

**Render Background Workers** — Run Celery workers. Receive tasks from the broker, execute processing, handle retries, upload completed files, update task status in PostgreSQL.

**Supabase** — Provides authentication, PostgreSQL, file storage, and row-level security.

**Render Key Value** — Provides the Redis-compatible message broker for Celery only.

---

# PART 4 — DATABASE SCHEMA

## 4.1 Tables

```sql
-- Extended user profile
CREATE TABLE profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id),
  display_name TEXT,
  plan         TEXT NOT NULL DEFAULT 'free',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Source video record
CREATE TABLE videos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id),
  source_type     TEXT NOT NULL CHECK (source_type IN ('upload', 'url')),
  original_url    TEXT,
  storage_path    TEXT,
  filename        TEXT,
  file_size_bytes BIGINT,
  duration_secs   FLOAT,
  mime_type       TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Parent processing job
CREATE TABLE jobs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  video_id      UUID NOT NULL REFERENCES videos(id),
  status        TEXT NOT NULL DEFAULT 'pending',
  stage         TEXT,
  progress_pct  INT NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Individual output task (one row per selected output per job)
CREATE TABLE output_tasks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id          UUID NOT NULL REFERENCES jobs(id),
  output_type     TEXT NOT NULL CHECK (output_type IN (
                    'short_video', 'extended_video', 'pdf', 'audio', 'chatbot'
                  )),
  status          TEXT NOT NULL DEFAULT 'pending',
  storage_path    TEXT,
  file_size_bytes BIGINT,
  duration_secs   FLOAT,
  retry_count     INT NOT NULL DEFAULT 0,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Full transcript for a video
CREATE TABLE transcripts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id   UUID NOT NULL REFERENCES videos(id),
  full_text  TEXT NOT NULL,
  language   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Word and phrase level segments with timestamps
CREATE TABLE transcript_segments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_id UUID NOT NULL REFERENCES transcripts(id),
  segment_index INT NOT NULL,
  text          TEXT NOT NULL,
  start_time    FLOAT NOT NULL,
  end_time      FLOAT NOT NULL,
  speaker_label TEXT,
  confidence    FLOAT
);

-- LLM-produced structural analysis of the video
CREATE TABLE video_analysis (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id       UUID NOT NULL REFERENCES videos(id),
  chapters       JSONB,  -- [{title, start_time, end_time, summary}]
  topics         JSONB,  -- [{label, importance_score, timestamps[]}]
  key_points     JSONB,  -- [{text, start_time, end_time, type, importance_score}]
  speaker_map    JSONB,  -- [{label, segments[]}]
  redundancy_map JSONB,  -- [{segment_id, reason}]
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Vector chunks for chatbot semantic retrieval
CREATE TABLE transcript_chunks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id   UUID NOT NULL REFERENCES videos(id),
  chunk_text TEXT NOT NULL,
  start_time FLOAT,
  end_time   FLOAT,
  embedding  VECTOR(1536)
);

-- Usage and cost tracking per output
CREATE TABLE usage_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id),
  job_id          UUID REFERENCES jobs(id),
  output_type     TEXT,
  processing_secs FLOAT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 4.2 Row Level Security

RLS must be enabled on every table listed above. All SELECT, INSERT, UPDATE, and DELETE policies must verify `auth.uid() = user_id`. Workers use a service role key that bypasses RLS — this key must never be exposed to the frontend.

---

# PART 5 — API CONTRACT

## 5.1 Authentication

All endpoints require a Supabase JWT in the `Authorization: Bearer <token>` header, except public health checks. FastAPI verifies the token against Supabase's JWKS on every request before any application logic runs.

## 5.2 Endpoints

---

### POST /api/v1/videos/upload-url

Request a signed direct-upload URL to Supabase Storage.

**Request body:**
```json
{
  "filename": "lecture.mp4",
  "file_size_bytes": 524288000,
  "mime_type": "video/mp4"
}
```

**Operations:**
1. Verify authentication.
2. Validate filename, MIME type, and declared file size against allowed types and size limits.
3. Check the user's upload quota.
4. Create a `videos` record with status `awaiting_upload`.
5. Generate a time-limited signed Supabase Storage upload URL scoped to the user's storage path.
6. Return the upload URL and `video_id`.

**Response:**
```json
{
  "video_id": "uuid",
  "upload_url": "https://...",
  "expires_at": "2024-01-01T12:15:00Z"
}
```

Large video files must be uploaded directly from the browser to Supabase Storage. They must not be routed through the FastAPI server.

---

### POST /api/v1/videos/{video_id}/confirm

Confirm that a direct upload has completed.

**Operations:**
1. Verify authentication and video ownership.
2. Query Supabase Storage directly to confirm the storage object exists.
3. Verify the stored object's size matches the declared file size.
4. Update the `videos` record status to `ready`.
5. Return the current video state.

The backend never trusts the browser's claim that an upload succeeded. It checks storage independently.

---

### POST /api/v1/jobs

Submit a processing request.

**Request body:**
```json
{
  "video_id": "uuid",
  "outputs": {
    "short_video": true,
    "extended_video": false,
    "pdf": true,
    "audio": true,
    "chatbot": false
  },
  "preferences": {
    "audio_tone": "teacher"
  }
}
```

**Operations:**
1. Verify authentication.
2. Verify video ownership and that video status is `ready`.
3. Check the user's active job quota.
4. Create a `jobs` record with status `pending`.
5. Create one `output_tasks` row for each output set to `true`.
6. Submit the initial `validate_and_prepare` Celery task with the job ID.
7. Return the `job_id` immediately.

The HTTP response returns before any processing begins.

---

### GET /api/v1/jobs/{job_id}

Retrieve the current state of a job.

**Response:**
```json
{
  "job_id": "uuid",
  "status": "processing",
  "stage": "transcription",
  "progress_pct": 42,
  "outputs": [
    { "output_type": "pdf", "status": "waiting" },
    { "output_type": "audio", "status": "processing" }
  ],
  "created_at": "2024-01-01T12:00:00Z",
  "updated_at": "2024-01-01T12:04:30Z",
  "error": null
}
```

Only the owning user may retrieve the job. Returns 404 for jobs belonging to other users.

---

### GET /api/v1/jobs

Retrieve the authenticated user's processing history.

**Query parameters:** `?page=1`, `?limit=20`, `?status=completed`, `?sort=created_at_desc`

Returns paginated job summaries. Never returns records belonging to other users.

---

### GET /api/v1/jobs/{job_id}/outputs

Retrieve output download and playback information for a completed or partially completed job.

**Response per output:**
```json
{
  "output_type": "pdf",
  "status": "completed",
  "signed_url": "https://...",
  "signed_url_expires_at": "2024-01-01T12:15:00Z",
  "file_size_bytes": 2048000,
  "duration_secs": null
}
```

Signed URLs are generated per request with a 15-minute expiry. Raw storage paths are never returned to the client.

---

### POST /api/v1/jobs/{job_id}/outputs/{output_id}/retry

Retry a single failed output without regenerating successful outputs.

**Operations:**
1. Verify authentication and job ownership.
2. Verify the output status is `failed`.
3. Check that `retry_count` is below the per-output retry limit.
4. Reset the output task record and increment `retry_count`.
5. Submit a targeted Celery retry task for that specific output type.
6. Return the updated task record.

---

### DELETE /api/v1/videos/{video_id}

Delete a video and all associated jobs, outputs, and storage files.

Checks for active jobs before deletion. If a job is currently processing, the request is rejected with a clear error. Deletion queues a background cleanup task; it does not block the HTTP response.

---

### POST /api/v1/jobs/{job_id}/chat

Ask a question about a processed video.

**Request body:**
```json
{ "question": "What did the speaker say about gradient descent?" }
```

**Operations:**
1. Verify authentication and job ownership.
2. Verify the chatbot output task status is `completed`.
3. Embed the question using the same embedding model used during indexing.
4. Retrieve the top-k transcript chunks from `transcript_chunks` via pgvector cosine similarity.
5. Retrieve additional keyword-matched segments as a fallback.
6. Build a prompt containing only the retrieved chunks and their timestamps.
7. Send to the LLM with strict grounding instructions — no content outside the provided context.
8. Return the answer with cited timestamps.

**Response:**
```json
{
  "answer": "The speaker explained gradient descent at around 4:32, describing it as...",
  "source_timestamps": [
    { "start_time": 272.4, "end_time": 310.1 }
  ]
}
```

---

# PART 6 — ASYNCHRONOUS JOB ENGINE

## 6.1 Job Status Values

```
pending → validating → queued → processing → completed
                                           → partially_completed
                                           → failed
                                           → cancelled
```

## 6.2 Processing Pipeline

Stages 1–5 are shared infrastructure that runs sequentially. After Stage 5 completes, all selected output stages (6a–6e) are dispatched concurrently.

```
Stage 1  input_validation     Verify file format, duration, size limits
Stage 2  source_acquisition   Download URL source if applicable; skip for uploads
Stage 3  audio_extraction     FFprobe inspect → FFmpeg extract audio track
Stage 4  transcription        Whisper → full text + word-level timestamps
Stage 5  transcript_analysis  LLM topic / chapter / key-point analysis

[Fan out — run selected outputs concurrently]

Stage 6a  short_video         Clipping engine → FFmpeg encode
Stage 6b  extended_video      Clipping engine → FFmpeg encode
Stage 6c  pdf_generation      PDF brain pipeline
Stage 6d  audio_generation    Audio brain pipeline
Stage 6e  chatbot_indexing    Chunk transcript → embed → store in pgvector

Stage 7   finalization        Resolve parent job status, clean temp files
```

The parent job status becomes `completed` when all selected outputs are `completed`. It becomes `partially_completed` if at least one output succeeded and at least one failed. It becomes `failed` only if all outputs failed.

## 6.3 Task Reliability Requirements

Every Celery task must implement all of the following:

**Idempotency** — Before starting work, check the task's current status in PostgreSQL. If it is already `completed`, return immediately without re-executing. This protects against duplicate broker deliveries.

**Timeout** — Each task type has a defined maximum execution time. Celery revokes the task if the timeout is exceeded and marks it `failed`.

| Task | Timeout |
|------|---------|
| input_validation | 60s |
| source_acquisition | 300s |
| audio_extraction | 300s |
| transcription | 1800s |
| transcript_analysis | 300s |
| short_video | 600s |
| extended_video | 900s |
| pdf_generation | 600s |
| audio_generation | 600s |
| chatbot_indexing | 300s |

**Retries** — Maximum 3 attempts per task. Backoff: 60s, 300s, 900s.

**Duplicate protection** — Tasks carry a unique idempotency key derived from `job_id + output_type`. A task with a key already in `completed` or `processing` state is not re-queued.

**Temp file cleanup** — Every task wraps its file operations in a `try/finally` block. Temporary files are deleted from the worker filesystem in the `finally` clause, whether the task succeeds or fails.

**Independent output failure** — A failed `pdf_generation` task updates only its own `output_tasks` row. It does not modify other output tasks or the parent `jobs` record until the finalization stage evaluates all outputs together.

---

# PART 7 — PDF BRAIN

The PDF brain is a fully independent pipeline. It receives the transcript and video analysis produced in Stages 3–5 and applies its own content selection logic to produce a document grounded entirely in what the video actually contained.

## 7.1 Architecture

```
transcript_segments[]  +  video_analysis{}  +  video_file_path
            │
     ┌──────▼──────────────┐
     │  1. Domain Classifier │   Determines document structure template
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  2. Content Selector  │   Selects transcript segments to include
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  3. Section Planner   │   Maps chapters to document sections
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  4. Script Writer     │   LLM rewrites segments into document prose
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  5. Screenshot Picker │   FFmpeg extracts best frame per section
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  6. HTML Assembler    │   Injects content into Jinja2 template
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  7. PDF Renderer      │   Playwright renders HTML → PDF
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  8. Validator         │   Confirms file integrity before upload
     └─────────────────────┘
            │
     Upload to Supabase Storage → update output_tasks record
```

## 7.2 Step 1: Domain Classifier

**Input:** `video_analysis.topics`, `video_analysis.chapters`, first 500 tokens of transcript

**What it does:**
Sends the topic labels and chapter titles to the LLM with a classification prompt. The LLM selects one domain label from a closed list. It does not use the full transcript — only the structural metadata.

**Domain templates:**

| Domain label | Document structure |
|---|---|
| `academic_lecture` | Abstract → Key Concepts → Detailed Explanations → Examples → Summary → References |
| `technical_tutorial` | Overview → Prerequisites → Step-by-Step Sections → Code/Command Callouts → Troubleshooting → Summary |
| `business_presentation` | Executive Summary → Problem Statement → Solution → Supporting Evidence → Action Points |
| `scientific_explanation` | Hypothesis → Methodology → Findings → Implications → Limitations |
| `general` | Introduction → Topics (one section per chapter) → Key Takeaways |

**LLM classification prompt:**
```
Given the following video chapter titles and topic labels, select the single most
appropriate domain from this list:
  academic_lecture, technical_tutorial, business_presentation,
  scientific_explanation, general

Chapter titles: {chapters}
Topic labels: {topics}

Respond with only the domain label. No explanation.
```

**Output:** `domain_label: str`, `template_config: dict`

## 7.3 Step 2: Content Selector

**Input:** `transcript_segments[]`, `video_analysis.key_points`, `video_analysis.chapters`, `video_analysis.redundancy_map`

**Selection rules (applied in order):**

1. For each chapter, collect all transcript segments whose `start_time` falls within the chapter's `start_time`–`end_time` range.
2. Score each segment using the importance scores in `key_points`. Segments not referenced by any key point receive a base importance score of 0.2.
3. Apply a redundancy penalty: segments flagged in `redundancy_map` have their importance score multiplied by 0.1.
4. For each chapter, rank segments by importance score descending. Select segments until all key points assigned to that chapter are covered, plus a maximum of two additional high-scoring segments.
5. Segments must be drawn from the actual transcript text. The selector must not introduce content not present in the source.

**Output:** `selected_segments: list[{chapter_id, segment_ids[], coverage_score}]`

## 7.4 Step 3: Section Planner

**Input:** `selected_segments`, `template_config`, `domain_label`

**What it does:**
Maps each chapter to a named section in the domain template. For each section it records:
- Section title (derived from the chapter title)
- Section type (explanation, example, step, callout, summary)
- The list of selected segment IDs for this section
- Whether the section needs a screenshot (sections containing visual demonstrations, diagrams, or slides)
- Formatting hints (code block, formula, numbered list, definition box)

**Output:** `section_plan: list[{section_title, section_type, segment_ids[], needs_screenshot: bool, formatting_hints: list[str]}]`

## 7.5 Step 4: Script Writer

**Input:** `section_plan`, original `transcript_segments` text

**What it does:**
For each section, the LLM receives the raw transcript text of the selected segments and rewrites it into clear, readable document prose.

**Rules enforced in the prompt:**
- Use only content present in the provided transcript segments
- Preserve the speaker's exact terminology, definitions, and examples
- Do not compress away important detail — the goal is explanation, not brevity
- Do not add facts, examples, or context from outside the transcript
- Apply formatting hints (e.g. format code examples as code blocks)

**LLM prompt per section:**
```
You are writing a section of a learning document based on a video transcript.

Section title: {section_title}
Section type: {section_type}
Document domain: {domain_label}
Formatting hints: {formatting_hints}

Below are the exact transcript segments from the video for this section.
Rewrite them into clear, structured prose suitable for a document reader.

Rules:
- Use only the content present in the segments below.
- Preserve the speaker's exact terminology, definitions, and examples.
- Do not add explanations, facts, or examples not found in the segments.
- Apply the formatting hints where appropriate.

TRANSCRIPT SEGMENTS:
{segments_text}
```

**Output:** `section_scripts: list[{section_title, body_text, source_timestamps[]}]`

## 7.6 Step 5: Screenshot Picker

**Input:** `section_plan.needs_screenshot[]`, `video_analysis.chapters` timestamps, video file path

**What it does:**
For each section marked `needs_screenshot`:
1. Identify the time range from the chapter timestamps.
2. Extract frames at 0.5 fps within that range using FFmpeg.
3. Score frames by brightness variance (high variance indicates text, diagrams, or slide content; low variance indicates blank or uniform frames).
4. Discard frames that are entirely black or nearly black.
5. Select the highest-scoring frame for the section.

**FFmpeg extraction command:**
```
ffmpeg -ss {start_time} -to {end_time} -i {video_path} \
  -vf fps=0.5 -q:v 2 /tmp/{job_id}/frames/section_{n}_%03d.jpg
```

**Output:** `section_screenshots: list[{section_title, frame_path, timestamp}]`

## 7.7 Step 6: HTML Assembler

**Input:** `section_scripts`, `section_screenshots`, `template_config`, `domain_label`

**What it does:**
Selects the appropriate Jinja2 template for the domain and renders it with the section content, screenshots, and document metadata. The assembler performs no content logic — it only injects prepared data into the template structure.

**Template file locations:**
```
backend/app/templates/pdf/academic_lecture.html.j2
backend/app/templates/pdf/technical_tutorial.html.j2
backend/app/templates/pdf/business_presentation.html.j2
backend/app/templates/pdf/scientific_explanation.html.j2
backend/app/templates/pdf/general.html.j2
```

Each template defines:
- Page margins, typography, and colour palette
- Section heading hierarchy (h1, h2, h3)
- Screenshot placement and caption rules
- Callout block styles for code, formulas, definitions, warnings
- Cover page format with video title and processing date
- Footer with source video reference

**Output:** `html_path: str` (written to `/tmp/{job_id}/document.html`), `asset_paths: list[str]`

## 7.8 Step 7: PDF Renderer

**Input:** `html_path`, `asset_paths`

**What it does:**
Launches Playwright with headless Chromium, loads the HTML file with all local assets resolved, waits for the page to fully render, then exports to PDF.

```python
async with async_playwright() as p:
    browser = await p.chromium.launch()
    page = await browser.new_page()
    await page.goto(f"file://{html_path}", wait_until="networkidle")
    await page.pdf(
        path=output_pdf_path,
        format="A4",
        print_background=True,
        margin={"top": "20mm", "bottom": "20mm", "left": "15mm", "right": "15mm"}
    )
    await browser.close()
```

**Output:** `pdf_path: str`

## 7.9 Step 8: Validator

Checks before upload:
- File exists at `pdf_path`
- File size is greater than zero bytes
- PDF can be opened by a PDF reader without error
- Page count is greater than zero
- File size is below the maximum permitted output size

If any check fails, the task raises a `PDFValidationError` and Celery retries.

## 7.10 PDF Brain File Structure

```
backend/app/services/pdf/
  ├── pipeline.py          # Orchestrates all steps; called by the Celery task
  ├── classifier.py        # Step 1: DomainClassifier
  ├── content_selector.py  # Step 2: ContentSelector
  ├── section_planner.py   # Step 3: SectionPlanner
  ├── script_writer.py     # Step 4: ScriptWriter (LLM calls)
  ├── screenshot_picker.py # Step 5: ScreenshotPicker (FFmpeg)
  ├── html_assembler.py    # Step 6: HTMLAssembler (Jinja2)
  ├── renderer.py          # Step 7: PDFRenderer (Playwright)
  └── validator.py         # Step 8: Validator

backend/app/templates/pdf/
  ├── academic_lecture.html.j2
  ├── technical_tutorial.html.j2
  ├── business_presentation.html.j2
  ├── scientific_explanation.html.j2
  └── general.html.j2
```

## 7.11 PDF Brain Data Contract

```
Input
  transcript_segments[]       from transcript_segments table
  video_analysis{}            from video_analysis table
  video_file_path             from videos.storage_path

Intermediate state (held in memory within the pipeline, not persisted)
  domain_label
  template_config
  selected_segments
  section_plan
  section_scripts
  section_screenshots
  html_document

Output
  pdf_path                    written to Supabase Storage
  output_tasks row updated    status → completed, storage_path set
```

---

# PART 8 — AUDIO BRAIN

The Audio brain is a fully independent pipeline. It shares no internal logic with the PDF brain. It receives the same upstream transcript and analysis but applies different content selection rules, produces a speech-optimised script, and outputs an audio file.

## 8.1 Architecture

```
transcript_segments[]  +  video_analysis{}  +  job.preferences.audio_tone
            │
     ┌──────▼──────────────┐
     │  1. Tone Resolver     │   Determines content depth and voice style
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  2. Content Selector  │   Selects transcript segments optimised for speech
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  3. Narrative Planner │   Structures content as a spoken arc
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  4. Script Writer     │   LLM writes speech-optimised script from segments
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  5. SSML Formatter    │   Wraps script in speech markup for pacing/emphasis
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  6. TTS Synthesizer   │   Sends SSML to TTS provider, receives raw audio
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  7. Audio Processor   │   FFmpeg normalise, trim silence, encode to MP3
     └──────┬──────────────┘
            │
     ┌──────▼──────────────┐
     │  8. Validator         │   Checks duration, file integrity, non-silence
     └─────────────────────┘
            │
     Upload to Supabase Storage → update output_tasks record
```

## 8.2 Step 1: Tone Resolver

**Input:** `job.preferences.audio_tone` string

**Supported tone modes:**

| Mode | Behaviour | Depth |
|------|-----------|-------|
| `teacher` *(default)* | Explains the video as if teaching a listener who has not seen it. Uses a clear intro, structured key points with the speaker's own examples and language, and a conclusion that ties the content together. | Full |
| `explainer` | Walks through the main concepts clearly and directly. Preserves important examples. Skips repetition and tangents. | Medium |
| `summarizer` | Condenses to the essential points only. Brief, direct, no elaboration. | Minimal |

In MVP 1 the tone is always `teacher`. The Tone Resolver accepts the preference field and maps any unrecognised value to `teacher` as the default. The mode system is designed so that adding `explainer` and `summarizer` in MVP 2 requires no structural changes to the pipeline — only the prompt templates and content selection parameters change.

**Output:** `tone_config: { mode, depth_level, intro_required, conclusion_required, max_words_per_section }`

## 8.3 Step 2: Content Selector

**Input:** `transcript_segments[]`, `video_analysis.key_points`, `video_analysis.chapters`, `video_analysis.redundancy_map`, `tone_config`

**Selection rules — different from the PDF selector:**

The PDF selector prioritises coverage of key points per section. The Audio selector prioritises narrative flow and listener comprehension. Listeners cannot re-read a sentence — the script must be clear on first hearing.

1. For each chapter, collect all segments within its time range.
2. Score each segment on importance using `key_points` importance scores.
3. Apply a redundancy penalty to segments flagged in `redundancy_map`.
4. Apply `tone_config.depth_level` to control how many segments are selected per chapter:
   - `full` — all high-importance segments plus examples
   - `medium` — high-importance segments only, one example per chapter
   - `minimal` — only the single highest-importance segment per chapter
5. Flag segments that contain the speaker's own examples, analogies, or demonstrations — these must be included at `full` and `medium` depth even if their standalone importance score is moderate, because examples aid listener comprehension in ways they do not for a document reader.
6. Mark transition points between chapters for use by the Narrative Planner.

**Output:** `selected_segments: list[{chapter_id, segment_ids[], include_examples: bool, transition_point: bool}]`

## 8.4 Step 3: Narrative Planner

**Input:** `selected_segments`, `video_analysis.chapters`, `tone_config`

**What it does:**
Structures the selected segments into a spoken three-part arc: opening, body, and close. This is not imposed on the content — it derives from the chapter structure. The planner's job is to ensure the script sounds like a coherent spoken piece, not a list of bullet points read aloud.

**Arc structure:**

```
Opening (1 section)
  - Hook sentence referencing the video's subject
  - Brief statement of what the listener will learn
  - Derived from the first chapter and overall topic labels

Body (one section per chapter)
  - Chapter introduction sentence (not a heading — a spoken transition)
  - Explanation derived from selected segments
  - Speaker's examples where flagged
  - Transition phrase into the next chapter

Closing (1 section)
  - Restatement of the most important points
  - Derived from the final chapter and key_points with highest importance scores
  - Final sentence
```

**Output:** `narrative_plan: list[{section_role, chapter_id, segment_ids[], spoken_transition: str}]`

## 8.5 Step 4: Script Writer

**Input:** `narrative_plan`, original `transcript_segments` text, `tone_config`

**What it does:**
For each narrative section, the LLM receives the raw transcript segments and rewrites them into spoken prose appropriate for the selected tone. The script must sound natural when read aloud — no bullet points, no document headings, no lists.

**Rules enforced in the prompt:**
- Use only content present in the provided transcript segments
- Preserve the speaker's own terminology, definitions, and examples
- Do not add facts, context, or examples not present in the segments
- Write in natural spoken English — contractions are acceptable, passive constructions are not
- No bullet points, numbered lists, or document-style headings
- Each section flows into the next without abrupt stops

**LLM prompt per section:**
```
You are writing a section of a spoken audio explanation based on a video transcript.

Section role: {section_role}  (opening | body | closing)
Tone mode: {tone_mode}
Chapter subject: {chapter_title}

Below are the exact transcript segments from the video for this section.
Rewrite them as natural spoken prose for a voice narrator.

Rules:
- Use only the content present in the segments below.
- Preserve the speaker's exact terminology, definitions, and examples.
- Do not add facts, examples, or context not found in the segments.
- Write as if speaking to a listener — no bullet points, headings, or lists.
- Contractions are acceptable. Passive voice is not.
- End with a sentence that naturally leads into the next section.

TRANSCRIPT SEGMENTS:
{segments_text}
```

After generating all sections, the pipeline concatenates them into a single continuous script and runs a final LLM pass to smooth section boundaries.

**Output:** `full_script: str`, `section_scripts: list[{section_role, text, source_timestamps[]}]`

## 8.6 Step 5: SSML Formatter

**Input:** `full_script`, `tone_config`

**What it does:**
Wraps the script text in SSML (Speech Synthesis Markup Language) tags to control pacing, pauses, and emphasis. This is deterministic rule-based processing — not an LLM step.

**Rules applied:**
- Insert `<break time="600ms"/>` between narrative sections
- Insert `<break time="300ms"/>` after each sentence ending in a full stop
- Wrap terms that were identified as key concept labels in `<emphasis level="moderate">` tags
- Insert `<break time="200ms"/>` before and after any technical term longer than 15 characters
- Set the overall speaking rate to `medium` for `teacher` mode, `medium-fast` for `explainer`, `fast` for `summarizer`

**Output:** `ssml_script: str`

## 8.7 Step 6: TTS Synthesizer

**Input:** `ssml_script`, `tone_config`

**What it does:**
Sends the SSML script to the configured TTS provider. Receives raw audio data. Writes it to a temporary file.

The TTS provider is configured via environment variable so it can be swapped without changing the pipeline. The synthesizer wraps the provider API call and returns a normalised result regardless of which provider is used.

**Output:** `raw_audio_path: str` (temporary file, e.g. `/tmp/{job_id}/audio_raw.wav`)

## 8.8 Step 7: Audio Processor

**Input:** `raw_audio_path`

**What it does:**
Applies three FFmpeg operations in sequence:

**1. Loudness normalisation** (EBU R128 standard):
```
ffmpeg -i {raw_audio_path} -af loudnorm=I=-16:TP=-1.5:LRA=11 \
  /tmp/{job_id}/audio_normalised.wav
```

**2. Silence trimming** (remove leading and trailing silence):
```
ffmpeg -i audio_normalised.wav \
  -af silenceremove=start_periods=1:start_silence=0.5:start_threshold=-50dB,\
areverse,silenceremove=start_periods=1:start_silence=0.5:start_threshold=-50dB,\
areverse \
  /tmp/{job_id}/audio_trimmed.wav
```

**3. Encode to MP3** (192kbps, stereo):
```
ffmpeg -i audio_trimmed.wav -codec:a libmp3lame -b:a 192k \
  /tmp/{job_id}/audio_final.mp3
```

**Output:** `audio_path: str` (the final MP3 file)

## 8.9 Step 8: Validator

Checks before upload:
- File exists at `audio_path`
- File size is greater than zero bytes
- Audio duration is greater than 10 seconds (a shorter file indicates a synthesis failure)
- Audio duration is below the maximum permitted output length
- FFprobe reports a valid audio stream

If any check fails, the task raises an `AudioValidationError` and Celery retries.

## 8.10 Audio Brain File Structure

```
backend/app/services/audio/
  ├── pipeline.py          # Orchestrates all steps; called by the Celery task
  ├── tone_resolver.py     # Step 1: ToneResolver
  ├── content_selector.py  # Step 2: ContentSelector (audio-specific rules)
  ├── narrative_planner.py # Step 3: NarrativePlanner
  ├── script_writer.py     # Step 4: ScriptWriter (LLM calls)
  ├── ssml_formatter.py    # Step 5: SSMLFormatter (deterministic)
  ├── tts_synthesizer.py   # Step 6: TTSSynthesizer (TTS provider wrapper)
  ├── audio_processor.py   # Step 7: AudioProcessor (FFmpeg)
  └── validator.py         # Step 8: Validator
```

## 8.11 Audio Brain Data Contract

```
Input
  transcript_segments[]       from transcript_segments table
  video_analysis{}            from video_analysis table
  job.preferences.audio_tone  from jobs table (or default 'teacher')

Intermediate state (held in memory, not persisted)
  tone_config
  selected_segments
  narrative_plan
  full_script
  ssml_script
  raw_audio_path
  audio_path (processed)

Output
  mp3_path                    written to Supabase Storage
  output_tasks row updated    status → completed, storage_path and duration_secs set
```

---

# PART 9 — MVP 1: IMPLEMENTATION SEQUENCE

MVP 1 is not a prototype. It is a fully functional end-to-end application with all five output capabilities working and tested.

---

## Step 1: Establish the Project Repository

**Purpose:** Create a consistent, working foundation that every subsequent step builds on.

**Files and directories to create:**
```
frontend/
  package.json
  tsconfig.json
  tailwind.config.ts
  next.config.ts
  .env.local.example

backend/
  pyproject.toml
  requirements.txt
  Dockerfile
  .env.example
  app/
    __init__.py
    main.py
    api/
    core/
    models/
    services/
    workers/
  tests/

infrastructure/
  docker-compose.yml

docs/
  architecture.md
```

**Functions and responsibilities:**
- `backend/app/main.py` — creates the FastAPI application instance, registers routers, configures middleware
- `backend/app/core/config.py` — reads all environment variables using Pydantic Settings; fails loudly if required variables are missing
- `docker-compose.yml` — runs FastAPI, a Celery worker, and a local Redis instance together for local development

**Environment variable template must include:**
```
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
REDIS_URL=
OPENROUTER_API_KEY=
TTS_API_KEY=
```

**Security requirement:** `.env` files must be in `.gitignore`. Service role keys must never appear in frontend code or be returned by any API endpoint.

**Automated tests:** Confirm FastAPI returns 200 on `GET /health`. Confirm Celery worker starts and receives a test task.

**Completion condition:** Both the frontend dev server and the backend FastAPI server start without errors in a local development environment.

---

## Step 2: Configure Supabase

**Purpose:** Establish the authoritative database, authentication, and storage layer.

**Operations:**
1. Create the Supabase project.
2. Enable email/password and Google OAuth login.
3. Create storage buckets: `videos` (private), `outputs` (private), `thumbnails` (private).
4. Write and apply the initial database migration creating all tables from Part 4.
5. Enable RLS on every table.
6. Write RLS policies: all user-facing tables allow operations only where `auth.uid() = user_id`.
7. Enable the pgvector extension.
8. Create indexes: `transcript_chunks.embedding` (ivfflat), `jobs.user_id`, `output_tasks.job_id`.

**Database changes:** All tables from Part 4 created in this step.

**Security requirement:** The service role key is used only in backend workers. The anon key is used only in the frontend. RLS must be validated by attempting to query another user's records with a valid JWT and confirming a 0-row result.

**Automated tests:**
- Register a user, log in, confirm JWT is returned.
- Insert a record as user A, query it as user B, confirm 0 results.
- Insert a file into storage, confirm it cannot be accessed without a signed URL.

**Completion condition:** A user can register, log in, and access only their own protected application data.

---

## Step 3: Build the Frontend Foundation

**Purpose:** Create all user-facing screens with correct navigation and responsive layouts.

**Pages to create:**
```
app/
  page.tsx                    # Landing page
  auth/
    register/page.tsx
    login/page.tsx
  dashboard/page.tsx
  submit/page.tsx             # Video upload + URL + output selection
  jobs/
    page.tsx                  # Processing history
    [job_id]/page.tsx         # Job detail + per-output status
    [job_id]/results/page.tsx # View, download, chat
  account/page.tsx
```

**Component responsibilities:**
- `submit/page.tsx` — file upload widget (direct to Supabase Storage), URL input, output checkboxes, submit button
- `jobs/[job_id]/page.tsx` — polls `GET /api/v1/jobs/{job_id}` every 5 seconds while status is not terminal; renders per-output status badges
- `jobs/[job_id]/results/page.tsx` — video player, PDF viewer, audio player, chatbot interface

**Completion condition:** A user can navigate all screens without errors. Screens that require authentication redirect to login when accessed without a valid session.

---

## Step 4: Build FastAPI

**Purpose:** Establish the full API layer with authentication, validation, and all endpoints from Part 5.

**Files to create:**
```
backend/app/
  api/
    v1/
      __init__.py
      videos.py     # /videos/upload-url, /videos/{id}/confirm, DELETE /videos/{id}
      jobs.py       # POST /jobs, GET /jobs, GET /jobs/{id}
      outputs.py    # GET /jobs/{id}/outputs, POST /jobs/{id}/outputs/{id}/retry
      chat.py       # POST /jobs/{id}/chat
  core/
    auth.py         # JWT verification dependency
    database.py     # Async SQLAlchemy connection
    exceptions.py   # Custom exception classes and handlers
    logging.py      # Structured logging configuration
```

**Authentication dependency (`core/auth.py`):**
- Extracts the JWT from the `Authorization` header
- Verifies it against Supabase's JWKS endpoint
- Returns the `user_id` as a string
- Raises HTTP 401 if the token is missing, expired, or invalid

**Error handling:** All endpoints return structured error responses with a `code` and `message`. HTTP 404 is returned for any resource that belongs to another user (not 403, to avoid confirming existence).

**Automated tests:** Every endpoint tested for: unauthenticated request returns 401; request for another user's resource returns 404; invalid input returns 422.

**Completion condition:** Authenticated users can call all endpoints and receive correct responses. All endpoints reject unauthenticated and cross-user requests.

---

## Step 5: Build Video Upload and Source Ingestion

**Purpose:** Get video content into the system safely from both upload and URL sources.

**Files to create:**
```
backend/app/services/
  upload_service.py      # Signed URL generation, upload confirmation
  source_acquisition.py  # URL source validation and downloading
```

**Upload flow:**
1. `POST /api/v1/videos/upload-url` calls `upload_service.create_upload_session()` which creates the `videos` record and generates a Supabase signed upload URL scoped to `videos/{user_id}/{video_id}/{filename}`.
2. Browser uploads directly to Supabase Storage using the signed URL.
3. `POST /api/v1/videos/{video_id}/confirm` calls `upload_service.confirm_upload()` which queries Supabase Storage metadata API to verify the object exists and its size matches.

**URL source rules:**
- Supported platforms are defined in an allowlist in configuration.
- `source_acquisition.py` runs inside a Celery task (Stage 2 of the pipeline), never in the HTTP handler.
- The service checks the URL is accessible and the content is a supported video format before downloading.
- It must not download from platforms that prohibit it. This check is documented and the allowlist is conservative by default.

**Completion condition:** Uploaded videos and supported URL sources are confirmed in the database and ready for processing. Oversized files and unsupported types are rejected before the upload begins.

---

## Step 6: Build the Asynchronous Infrastructure

**Purpose:** Establish the full Celery task system with job tracking and status updates.

**Files to create:**
```
backend/app/workers/
  celery_app.py           # Celery application configuration
  pipeline_tasks.py       # validate_and_prepare, source_acquisition, audio_extraction,
                          # transcription, transcript_analysis, finalization
  output_tasks.py         # short_video, extended_video, pdf_generation,
                          # audio_generation, chatbot_indexing
  base_task.py            # Base task class with idempotency and status update logic
```

**`base_task.py` responsibilities:**
- On task start: check `output_tasks` or `jobs` status in PostgreSQL; skip if already `completed`
- On task success: update status to `completed`, set `updated_at`
- On task failure: increment `retry_count`, update status to `failed`, record `error_message`
- In `finally`: delete all temp files for this task from `/tmp/{job_id}/`

**Task dependency chain:**
```python
# After Stage 5 (transcript_analysis) completes:
concurrent_tasks = []
if job.outputs.short_video:
    concurrent_tasks.append(short_video_task.si(job_id))
if job.outputs.pdf:
    concurrent_tasks.append(pdf_generation_task.si(job_id))
if job.outputs.audio:
    concurrent_tasks.append(audio_generation_task.si(job_id))
# etc.
chord(concurrent_tasks)(finalization_task.si(job_id))
```

**Completion condition:** A submitted job progresses through all pipeline stages, updates status at each step, and reaches `completed` or `failed` without blocking the HTTP layer.

---

## Step 7: Build Media Preparation and Transcription

**Purpose:** Produce a full timestamped transcript from any supported video source.

**Files to create:**
```
backend/app/services/
  media_inspector.py    # FFprobe wrapper
  audio_extractor.py    # FFmpeg audio extraction
  transcription.py      # Whisper API or local Whisper
```

**`media_inspector.py`:**
- Runs `ffprobe -v quiet -print_format json -show_streams -show_format {file}`
- Returns duration, codec, resolution, audio track presence, file size
- Raises `UnsupportedMediaError` if no audio track is found

**`audio_extractor.py`:**
- Extracts audio: `ffmpeg -i {input} -vn -acodec pcm_s16le -ar 16000 -ac 1 {output}.wav`
- 16kHz mono WAV is the required Whisper input format

**`transcription.py`:**
- Sends the extracted WAV to Whisper
- Returns `{full_text, segments: [{text, start, end, speaker_label, confidence}]}`
- Stores results in `transcripts` and `transcript_segments` tables

**Completion condition:** An uploaded video produces a `transcripts` record and populated `transcript_segments` rows with accurate start and end timestamps.

---

## Step 8: Build Transcript and Topic Analysis

**Purpose:** Produce a structured understanding of the video's content that all output pipelines draw from.

**Files to create:**
```
backend/app/services/
  transcript_analyser.py   # Chunking, section analysis, merge logic
  analysis_prompts.py      # All LLM prompt templates for analysis
```

**Chunking strategy:**
- Divide the full transcript into overlapping sections of approximately 2,000 tokens each, with a 200-token overlap between adjacent sections.
- Analyse each section independently to identify local topics, key points, and redundant passages.
- Merge section-level results: deduplicate topics, resolve overlapping timestamps, build the chapter list from topic boundaries.

**Analysis outputs stored in `video_analysis`:**
- `chapters` — list of titled time ranges covering the full video duration
- `topics` — deduplicated topic labels with importance scores
- `key_points` — specific statements, definitions, examples, conclusions with timestamps and importance scores
- `speaker_map` — speaker labels per segment where Whisper identified speakers
- `redundancy_map` — segments flagged as repetitive with reason

**Completion condition:** The `video_analysis` record is populated with chapters, topics, and key points that accurately reflect the video's structure and content.

---

## Step 9: Build the Natural Clipping Engine

**Purpose:** Produce short and extended video summaries that feel like intentionally edited versions of the original.

**Files to create:**
```
backend/app/services/clipping/
  boundary_detector.py     # Sentence and phrase boundary detection
  segment_scorer.py        # Semantic importance scoring using analysis
  segment_selector.py      # Candidate ranking and selection within duration limit
  clip_assembler.py        # FFmpeg cut, join, validate
```

**Selection rules:**
1. Only cut at sentence boundaries confirmed by `boundary_detector.py`. Never cut mid-sentence.
2. Score segments using `video_analysis.key_points` importance scores, penalise flagged redundancy.
3. Preserve narrative order — segments must appear in the same order as in the original video.
4. Ensure the selection covers the opening, at least one body section, and a conclusion.
5. The LLM selects which segments to include based on meaning and importance. Deterministic code enforces the timestamp boundaries, sequence, and total duration.
6. Short summary: total duration must not exceed 58 seconds (2-second buffer).
7. Extended summary: total duration must not exceed 4 minutes 55 seconds.

**FFmpeg assembly:**
```
# For each selected segment:
ffmpeg -ss {start} -to {end} -i {source} -c copy segment_{n}.mp4

# Join with crossfade audio transition:
ffmpeg -f concat -safe 0 -i segments.txt \
  -af "acrossfade=d=0.3" \
  -vf "xfade=transition=fade:duration=0.3" \
  output_summary.mp4
```

**Completion condition:** Both short and extended summaries play as coherent, naturally paced edited versions of the original. No cuts interrupt a sentence.

---

## Step 10: Build PDF Generation

**Purpose:** Produce a subject-appropriate, transcript-grounded PDF explainer.

This step implements the full PDF brain pipeline defined in Part 7.

**Celery task entry point:** `output_tasks.pdf_generation_task(job_id)`

The task calls `backend/app/services/pdf/pipeline.py:run_pdf_pipeline(job_id)` which executes all eight steps in sequence.

**Database changes:** On completion, updates `output_tasks` row for `output_type = 'pdf'`: sets `status = 'completed'`, `storage_path`, `file_size_bytes`.

**Automated tests:**
- Given a known transcript and analysis fixture, confirm the domain classifier returns the correct label.
- Confirm the content selector only selects segment IDs present in the input.
- Confirm the script writer prompt contains the actual segment text.
- Confirm the final PDF has at least one page and is not empty.

**Completion condition:** The generated PDF accurately reflects the source video's content, uses an appropriate layout for the detected domain, and includes relevant screenshots.

---

## Step 11: Build Audio Generation

**Purpose:** Produce a spoken, transcript-grounded audio explanation.

This step implements the full Audio brain pipeline defined in Part 8.

**Celery task entry point:** `output_tasks.audio_generation_task(job_id)`

The task calls `backend/app/services/audio/pipeline.py:run_audio_pipeline(job_id)` which executes all eight steps in sequence.

**Database changes:** On completion, updates `output_tasks` row for `output_type = 'audio'`: sets `status = 'completed'`, `storage_path`, `file_size_bytes`, `duration_secs`.

**Automated tests:**
- Confirm the content selector for audio includes example segments at `full` depth.
- Confirm the script writer prompt contains only the selected transcript segments.
- Confirm the SSML formatter inserts break tags at section boundaries.
- Confirm the final MP3 duration is greater than 10 seconds.
- Confirm the audio file passes FFprobe validation.

**Completion condition:** A user can play a complete spoken explanation that teaches the video's content using the speaker's own words and examples.

---

## Step 12: Build Chatbot Retrieval

**Purpose:** Allow users to ask questions about the video and receive answers grounded in the transcript.

**Files to create:**
```
backend/app/services/
  chatbot_indexer.py    # Chunk transcript, embed, store in pgvector
  chatbot_retriever.py  # Semantic + keyword retrieval
  chatbot_responder.py  # LLM call with strict grounding prompt
```

**Indexing:**
- Divide `transcript_segments` into overlapping chunks of approximately 300 tokens.
- Embed each chunk using the same embedding model used at query time.
- Store chunks in `transcript_chunks` with `start_time`, `end_time`, and `embedding`.

**Retrieval:**
1. Embed the user's question.
2. Retrieve the top 5 chunks by cosine similarity using pgvector: `ORDER BY embedding <=> $1 LIMIT 5`.
3. Retrieve up to 3 additional chunks by keyword match on the question terms.
4. Deduplicate and rank the combined result set.

**LLM grounding prompt:**
```
Answer the question using only the transcript excerpts provided below.
If the answer is not present in the excerpts, say so explicitly.
Do not use general knowledge. Cite the timestamp of the relevant excerpt.

TRANSCRIPT EXCERPTS:
{retrieved_chunks_with_timestamps}

QUESTION:
{question}
```

**Completion condition:** Questions about the video's content return accurate answers with timestamps. Questions about content not in the video return an explicit "not covered" response.

---

## Step 13: Build Progress Tracking

**Purpose:** Let users see real-time processing status without losing context if they leave.

**Implementation:**
- The frontend polls `GET /api/v1/jobs/{job_id}` every 5 seconds while the job status is `pending`, `validating`, `queued`, or `processing`.
- Polling stops when status reaches `completed`, `partially_completed`, `failed`, or `cancelled`.
- Each `output_tasks` row has its own status, returned in the job response's `outputs` array.
- The UI renders a distinct state badge per output.

**Completion condition:** A user who submits a job, closes the browser, and returns 30 minutes later sees the current processing state without refreshing manually.

---

## Step 14: Build Failure Recovery

**Purpose:** Ensure recoverable failures don't destroy unrelated successful outputs.

**What to implement and test:**

| Failure scenario | Expected behaviour |
|---|---|
| Worker restarts mid-task | Task is re-queued; idempotency check prevents duplicate work |
| Transcription API timeout | Task retries with backoff up to 3 times; job marked failed only if all retries fail |
| PDF generation fails | PDF output_task set to `failed`; video and audio outputs unaffected |
| Upload confirmation not received | Video status remains `awaiting_upload`; job cannot be submitted |
| TTS provider error | Audio task retries; other outputs unaffected |

**Completion condition:** A job where PDF generation fails and all other outputs succeed reaches status `partially_completed`, not `failed`.

---

## Step 15: Deploy and Test MVP 1

**Deployment checklist:**
1. Deploy Next.js to Vercel. Set all frontend environment variables.
2. Deploy FastAPI to Render Web Service. Set all backend environment variables.
3. Deploy Celery worker to Render Background Worker. Set all worker environment variables.
4. Confirm Render Key Value is provisioned and `REDIS_URL` is correct in worker config.
5. Run Supabase migrations against the production database.
6. Confirm RLS policies are active in the production Supabase project.

**End-to-end test sequence:**
1. Register two separate user accounts.
2. As user A: upload a video, select all five outputs, submit.
3. Confirm job ID is returned immediately.
4. Poll status until `completed`.
5. Confirm all five outputs are accessible with signed URLs.
6. Confirm PDF contains content from the video.
7. Confirm audio plays a coherent explanation.
8. Ask the chatbot a question about the video; confirm a grounded answer.
9. As user B: attempt to access user A's job ID directly; confirm 404.
10. Submit two jobs concurrently from different accounts; confirm both complete.

**MVP 1 release condition:** A user can submit a video and obtain each of the five output types. Outputs are grounded in the source video. User isolation is verified. Partial failures do not destroy successful outputs.

---

# PART 10 — MVP 2: ADVANCED PROCESSING AND OPTIMISATION

MVP 2 extends MVP 1. It must reuse the existing authentication, database schema, storage, API, job engine, and output pipelines. No rewrite of MVP 1 components is required or permitted.

---

## Step 1: Parallel Byte-Range Downloading

Implement parallel downloading for URL sources that support HTTP range requests.

1. Send a HEAD request to determine content length and confirm `Accept-Ranges: bytes` support.
2. Divide the file into N byte ranges (N = number of parallel workers, default 4).
3. Download each range concurrently into a numbered temp file.
4. After all ranges complete, verify each chunk's byte length.
5. Concatenate chunks in order into a single file.
6. Run FFprobe on the assembled file to confirm it is a valid media file.

Do not use arbitrary time-based chunking. Only byte-range downloading is correct here.

---

## Step 2: Advanced Voice and Rhythm Analysis

Extend the transcription stage to analyse audio characteristics per segment:
- Speech rate (words per minute)
- Vocal energy (RMS amplitude)
- Pause frequency and duration
- Emphasis markers (pitch peaks)

Store these signals as additional fields in `transcript_segments`.

Modify the clipping engine's segment scorer to combine semantic importance scores with vocal energy and emphasis signals. A quiet but conceptually important explanation must not be discarded in favour of a louder but less important segment.

---

## Step 3: Advanced Clip Optimisation

Extend `segment_selector.py` to:
- Evaluate multiple candidate segment combinations within the duration limit
- Score each combination on narrative continuity (penalise topic gaps), redundancy removal, and transition quality
- Prefer combinations that include a natural opening statement and a natural conclusion
- Select the highest-scoring combination

---

## Step 4: Visual Scene Understanding

Add a visual analysis pass using sampled frames from the video:
- Extract one frame per second for the full video duration using FFmpeg
- Run visual classification on each frame to detect: slides, diagrams, code on screen, demonstrations, significant scene changes
- Store visual events as a new `visual_events` table with `timestamp`, `event_type`, `confidence`
- Provide visual event data to the PDF brain's `ContentSelector` and `ScreenshotPicker`
- Provide visual event data to the clipping engine to prefer segments with important visual content

---

## Step 5: Advanced Chapter and Speaker Tracking

- Improve chapter boundary detection using both topic transitions and visual scene changes
- Track speaker transitions across the full video and associate speaker labels with chapters
- Connect visual demonstrations with the transcript segments that describe them

---

## Step 6: Advanced PDF Generation

- Add two additional domain templates: `interview` and `documentary`
- Improve screenshot selection using visual event confidence scores from Step 4
- Add automatic diagram detection: when a frame contains a diagram, place it prominently in the section rather than as a thumbnail
- Improve page composition for multi-column layouts in technical tutorial template

---

## Step 7: Processing Infrastructure Optimisation

- Separate Celery queues by resource intensity: a `heavy` queue for transcription and video encoding, a `standard` queue for LLM calls and PDF generation
- Monitor queue depth and worker wait times; expose metrics to a dashboard
- Cache `video_analysis` results keyed by content hash — if the same video is submitted twice, skip re-analysis
- Allocate dedicated Render worker instances per queue type

---

## Step 8: Advanced Performance and Cost Management

- Track per-job LLM token usage and TTS character count in `usage_records`
- Implement storage lifecycle rules: delete temp files after 24 hours, delete output files after 90 days unless the user has an active subscription
- Implement model selection logic: use a smaller LLM for classification and structure decisions; use a larger model only for script writing
- Expose cost estimates to the user before they submit a job

**MVP 2 release condition:** The existing application produces higher-quality summaries through voice and visual analysis, infrastructure is more efficient, and costs are tracked. No MVP 1 feature is broken or removed.

---

# PART 11 — GLOBAL TESTING AND ACCEPTANCE STANDARD

Every implementation step must be considered incomplete until it satisfies all of the following:

## 11.1 Per-Step Documentation

Each step must document:
1. The purpose of the feature and what user problem it solves
2. All files and modules created or modified
3. All functions and their responsibilities, inputs, and return types
4. Database schema changes with the migration SQL
5. API communication — which endpoints are added or changed
6. Error handling — what exceptions are raised, what HTTP codes are returned, what is logged
7. Security requirements — authentication checks, ownership checks, input validation
8. Automated tests — what is tested and what the pass condition is
9. Completion criteria — the observable behaviour that confirms the step is done

## 11.2 Integration Requirement

Code that exists but is not integrated into the pipeline does not count as complete.

Every new module must be:
- Called from the appropriate task or endpoint
- Connected to the database with real records
- Tested against the actual user workflow, not in isolation only

## 11.3 Security Baseline

Every step must verify:
- Authentication is checked before any data access
- Ownership is verified before any resource is returned or modified
- Signed URLs are used for all file access from the frontend
- Service role keys are never exposed outside backend workers
- RLS policies in Supabase are the final enforcement layer, not application code alone

## 11.4 Completion Definition

A component is complete when:
- Automated tests pass
- It is deployed to the production environment
- It has been exercised as part of the full end-to-end user workflow
- Failure modes have been tested and behave as specified

The architecture is complete when a user can open the application, submit a video, receive all five requested outputs, ask a question about the video, and return the next day to find their job history intact.
