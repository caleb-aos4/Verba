# Architecture.md
# AI Video Learning and Summarisation Platform

**Document type:** Master product and technical implementation blueprint  
**Version:** 0.2  
**Initial production capacity objective:** 1,000 active users  
**Development approach:** MVP 1 followed by MVP 2  
**Processing architecture:** Asynchronous cloud processing

---

# PART 1 — UNDERSTANDING THE PRODUCT

## 1.1 What we are building

Build a web-based AI video learning and summarisation platform.

The application allows a user to upload a video or provide a supported video URL. The platform analyses the actual contents of that video and transforms it into several different learning resources.

The user must be able to select which outputs they want.

The five primary outputs are:

1. A short, coherent video summary lasting less than one minute.
2. An optional extended video summary lasting less than five minutes.
3. A structured PDF explainer containing important information from the original video, relevant screenshots, explanations and subject-appropriate layouts.
4. An audio explainer that verbally teaches or explains the video's important content.
5. An interactive chatbot that answers questions using the actual contents of the submitted video.

These outputs must be grounded in the source video. The system must not invent video content or produce generic summaries unrelated to what the speaker actually discussed.

## 1.2 Main user workflow

The intended user journey is:

1. User opens the website.
2. User registers or logs in.
3. User opens the video processing interface.
4. User uploads a video or supplies a supported video URL.
5. The system validates the input.
6. User selects the outputs they want.
7. User submits the processing request.
8. The backend creates a processing job and immediately returns a job ID.
9. The video is processed asynchronously in the cloud.
10. The user can leave the page without interrupting processing.
11. The user can return to the application and see the processing status.
12. When outputs are ready, the user can view, play or download them.
13. The user can ask questions about the original video through the chatbot.
14. The completed processing job remains accessible through the user's history.

The interface must clearly distinguish between waiting, processing, completed, partially completed and failed outputs.

## 1.3 Product requirements

The system must:

- Support multiple users independently.
- Prevent users from accessing one another's private videos and results.
- Allow several processing requests to be submitted concurrently.
- Run heavy processing in cloud background workers.
- Preserve processing progress in the database.
- Recover from temporary worker and network failures.
- Allow individual outputs to fail without destroying successful outputs.
- Avoid generating outputs the user did not request.
- Enforce file-size, processing and usage limits.
- Keep the application responsive while jobs are queued.
- Allow infrastructure capacity to grow without redesigning the application.

---

# PART 2 — TECHNOLOGY AND INFRASTRUCTURE

## 2.1 Frontend

**Next.js + TypeScript + Tailwind CSS + shadcn/ui**

The frontend is the website users interact with.

Responsibilities:

- Authentication screens.
- Dashboard.
- Video upload interface.
- Video URL submission.
- Output selection.
- Job progress interface.
- Generated video player.
- PDF viewer/download.
- Audio player.
- Video chatbot.
- Processing history.
- Account and usage settings.

Frontend hosting: Vercel.

## 2.2 Backend API

**Python + FastAPI**

Hosting: Render Web Service.

The backend is responsible for receiving and validating requests, managing application workflows and communicating with the database and background-processing system.

It must not execute long-running FFmpeg or transcription operations inside normal HTTP request handlers.

## 2.3 Background workers

**Celery + Python**

Hosting: Render Background Worker services.

Workers execute lengthy operations independently of the frontend and API.

They communicate with the task broker and update persistent job records in PostgreSQL.

## 2.4 Database

**Supabase PostgreSQL**

Stores structured application data, including:

- Users and profiles.
- Videos and source information.
- Processing jobs.
- Individual output tasks.
- Transcripts.
- Timestamped transcript segments.
- Topic and chapter information.
- Generated summaries.
- Chatbot indexing information.
- Output metadata and file references.
- Usage and processing history.

PostgreSQL is the authoritative source for application state.

## 2.5 File storage

**Supabase Storage**

Stores actual file contents:

- Original videos.
- Downloaded source videos where permitted.
- Generated summary videos.
- PDF documents.
- Audio files.
- Screenshots.
- Thumbnails.

The database stores file paths and metadata rather than large binary files.

Temporary worker files must be cleaned up after processing.

## 2.6 Task broker and caching

**Render Key Value — Redis-compatible service**

Used by Celery for distributing background tasks.

Redis is not the permanent application database.

Job records and final processing states must remain stored in PostgreSQL.

## 2.7 Additional processing technologies

- FFmpeg: audio/video extraction, cutting, joining and encoding.
- FFprobe: source media inspection.
- Whisper: speech transcription with timestamps.
- OpenRouter: access to selected language models.
- Playwright: rendering HTML/CSS documents into PDFs.
- TTS provider: generating spoken explanations.
- pgvector: semantic retrieval for the video chatbot.

---

# PART 3 — HOW THE SERVICES COMMUNICATE

## 3.1 High-level request flow

1. The browser communicates with the Next.js frontend.
2. Next.js communicates with FastAPI over HTTPS.
3. FastAPI verifies the user's Supabase authentication token.
4. FastAPI reads and writes application records in Supabase PostgreSQL.
5. FastAPI submits background tasks to the Celery broker.
6. Celery workers consume tasks from the broker.
7. Workers retrieve required files from Supabase Storage.
8. Workers execute processing functions.
9. Workers upload completed files to Supabase Storage.
10. Workers update PostgreSQL records.
11. The frontend retrieves updated status through the API or a controlled real-time subscription.

## 3.2 Hosting responsibilities

### Vercel

Deploy the Next.js website.

It must not be responsible for lengthy video processing.

### Render Web Service

Run the FastAPI application.

It must:
- Accept HTTP requests.
- Validate user input.
- Create processing jobs.
- Manage application permissions.
- Return job identifiers.
- Expose job-status and result endpoints.

### Render Background Workers

Run the Celery processing services.

They must:
- Receive queued tasks.
- Execute processing functions.
- Handle retries and failures.
- Upload generated files.
- Update task statuses.

### Supabase

Provide:
- Authentication.
- PostgreSQL database.
- File storage.
- Database security and user isolation.

### Render Key Value

Provide the message broker used by Celery.

---

# PART 4 — API CONTRACT

The backend must expose clearly defined API endpoints.

These endpoints form the communication contract between the website and FastAPI.

## 4.1 Authentication

Authentication is provided by Supabase Auth.

The frontend obtains an access token and includes it in authenticated backend requests.

FastAPI verifies the token before allowing access to private application resources.

## 4.2 Video upload preparation

**POST /api/v1/videos/upload-url**

Purpose: Request permission and upload details for a new video upload.

Expected operations:

1. Verify the user's authentication.
2. Validate filename, file type and declared file size.
3. Check user upload limits.
4. Create an upload record.
5. Generate an appropriately restricted upload URL or upload authorization.
6. Return the upload destination and upload identifier.

The frontend uploads the video directly to Supabase Storage.

Large video files must not be unnecessarily routed through the FastAPI server.

## 4.3 Confirm uploaded video

**POST /api/v1/videos/{video_id}/confirm**

Purpose: Confirm that an upload has completed.

Expected operations:

1. Verify video ownership.
2. Check that the expected storage object exists.
3. Verify file metadata.
4. Mark the video as uploaded and ready for processing.
5. Return its current state.

The backend must not trust a browser's claim that a file uploaded successfully without verifying the storage object.

## 4.4 Submit a processing job

**POST /api/v1/jobs**

Purpose: Create a processing request.

Request information includes:

- Video identifier or permitted source URL.
- Short summary selection.
- Extended summary selection.
- PDF selection.
- Audio selection.
- Chatbot selection.
- Relevant user preferences.

Expected operations:

1. Authenticate the user.
2. Validate the video and selected outputs.
3. Check account usage limits.
4. Create a parent job record.
5. Create child task records for requested outputs.
6. Submit the initial task to the queue.
7. Return the parent job ID.

The HTTP request must finish quickly. Processing happens after the response.

## 4.5 Retrieve a job

**GET /api/v1/jobs/{job_id}**

Purpose: Retrieve a processing job's current state.

Return:

- Job identifier.
- Overall status.
- Current processing stage.
- Progress information.
- Requested outputs.
- Individual output statuses.
- Creation time.
- Last update time.
- Error information when appropriate.

Only the owning user may retrieve the job.

## 4.6 Retrieve processing history

**GET /api/v1/jobs**

Purpose: Retrieve the authenticated user's processing history.

Support:
- Pagination.
- Sorting by creation date.
- Status filtering.
- Appropriate limits.

Never return another user's records.

## 4.7 Retrieve generated outputs

**GET /api/v1/jobs/{job_id}/outputs**

Purpose: Retrieve available output information.

Return:
- Output type.
- Completion status.
- File reference.
- File size where available.
- Duration where relevant.
- Appropriate authorized download or playback URL.

Use signed URLs or another secure access mechanism for private files.

## 4.8 Retry failed output

**POST /api/v1/jobs/{job_id}/outputs/{output_id}/retry**

Purpose: Retry a failed output without unnecessarily regenerating successful outputs.

Expected operations:

1. Verify ownership.
2. Verify the output is eligible for retry.
3. Check retry and usage limits.
4. Create or reset the relevant task attempt.
5. Submit the retry task.
6. Return its updated task identifier and status.

## 4.9 Delete a video or job

**DELETE /api/v1/videos/{video_id}**

Purpose: Request deletion of a user's video and associated resources according to the application's retention rules.

Deletion must safely account for active jobs and associated output files.

## 4.10 Chatbot question endpoint

**POST /api/v1/jobs/{job_id}/chat**

Purpose: Ask a question about a processed video.

Expected operations:

1. Authenticate the user.
2. Verify ownership of the video job.
3. Retrieve relevant transcript chunks using semantic and keyword retrieval.
4. Include relevant timestamps.
5. Send retrieved context and the question to the selected language model.
6. Return an answer grounded in the source material.

Answers should identify relevant timestamps whenever possible.

---

# PART 5 — ASYNCHRONOUS JOB ENGINE

## 5.1 Parent job

A parent job represents the user's entire video-processing request.

Example status values:

- pending
- validating
- queued
- processing
- partially_completed
- completed
- failed
- cancelled

## 5.2 Child tasks

Each requested output is represented by an independently tracked task.

Example:

PARENT VIDEO JOB

1. Input validation.
2. Source acquisition.
3. Audio extraction.
4. Transcription.
5. Transcript analysis.
6. Short video generation.
7. Extended video generation, if selected.
8. PDF generation, if selected.
9. Audio generation, if selected.
10. Chatbot indexing, if selected.
11. Finalization.

Tasks must follow their dependencies.

For example, output generation must wait for the required transcript analysis.

After shared preparation is complete, independent output tasks should be allowed to run concurrently.

## 5.3 Task reliability

Implement:

- Task timeouts.
- Limited retries.
- Exponential backoff.
- Idempotency.
- Duplicate submission protection.
- Persistent task status.
- Recovery from worker interruptions.
- Cleanup of temporary files.
- Independent output failure handling.

A failed PDF task must not cancel a successfully generated video.

---

# PART 6 — MVP 1: COMPLETE FIRST PRODUCT

MVP 1 is not merely a prototype of the interface.

It must provide a genuinely usable end-to-end application with all five primary output capabilities.

## MVP 1 — Implementation sequence

### Step 1: Establish the project repository

Create the application repository and its initial structure.

Create:

- `frontend/`
- `backend/`
- `backend/app/`
- `backend/app/api/`
- `backend/app/core/`
- `backend/app/models/`
- `backend/app/services/`
- `backend/app/workers/`
- `backend/tests/`
- `infrastructure/`
- `docs/`

Create the frontend and backend dependency files.

Create Docker configuration for the backend and workers.

Create environment variable templates.

Do not commit private credentials.

**Completion condition:** Both frontend and backend start successfully in a local development environment.

### Step 2: Configure Supabase

Create the Supabase project.

Configure:
- PostgreSQL.
- Authentication.
- Google login.
- Email/password login.
- Storage buckets.
- Row Level Security.

Create the initial database migrations.

**Completion condition:** A user can register, log in and access only their own protected application data.

### Step 3: Build the frontend foundation

Create:
- Landing page.
- Registration page.
- Login page.
- Dashboard.
- Video submission page.
- Processing history page.
- Job details page.
- Results page.
- Account settings.

Implement responsive layouts.

**Completion condition:** Users can navigate the complete application interface.

### Step 4: Build FastAPI

Create the API application.

Implement:
- Configuration management.
- Authentication verification.
- Request validation.
- Database connections.
- Error handling.
- Logging.
- API versioning.

Implement the API contracts defined in Part 4.

**Completion condition:** Authenticated users can submit requests and retrieve their own records.

### Step 5: Build video upload and source ingestion

Implement browser-to-Supabase uploads.

Create upload validation and confirmation functions.

Implement supported URL ingestion in a separate source-acquisition service.

Check source permissions and technical availability. Do not assume every video platform allows downloading.

**Completion condition:** Uploaded videos and supported external sources can enter the processing pipeline safely.

### Step 6: Build the asynchronous infrastructure

Deploy Redis-compatible queue infrastructure.

Create Celery applications and task modules.

Implement parent jobs, child jobs, task dependencies and status updates.

Create the initial Render API and worker deployments.

**Completion condition:** A submitted job is queued, consumed by a worker and marked complete or failed without blocking the HTTP request.

### Step 7: Build media preparation and transcription

Implement FFprobe media inspection.

Use FFmpeg to extract audio.

Send audio to the transcription service.

Store:
- Full transcript.
- Segment text.
- Start timestamps.
- End timestamps.
- Speaker information where available.

**Completion condition:** The platform can produce a timestamped transcript from an uploaded video.

### Step 8: Build transcript and topic analysis

Divide long transcripts into manageable overlapping sections.

Analyse individual sections.

Merge section-level results into a coherent understanding of the entire video.

Identify:
- Topics.
- Chapters.
- Important explanations.
- Examples.
- Conclusions.
- Speaker transitions where available.
- Redundant information.

**Completion condition:** The system produces a structured understanding of the video rather than relying on one unstructured transcript prompt.

### Step 9: Build the natural clipping engine

This is a core product feature.

Implement sentence and phrase boundary detection.

Analyse semantic importance and context.

Identify:
- Complete thoughts.
- Natural pauses.
- Sentence endings.
- Important explanations.
- Relevant examples.
- Logical topic transitions.

Rank candidate segments.

Select segments that preserve the original video's narrative progression.

The LLM should evaluate meaning and importance. Deterministic code must enforce timestamps, sequence and duration.

Use FFmpeg to:
- Cut selected segments.
- Preserve audio/video synchronization.
- Join segments.
- Apply appropriate audio transitions where needed.
- Validate the exported video.

The short summary must remain below one minute.

The extended summary must remain below five minutes.

Avoid arbitrary clip selection and cuts that interrupt important sentences.

**Completion condition:** Both outputs feel like coherent, intentionally edited versions of the original video.

### Step 10: Build PDF generation

Generate a video-grounded explanation script.

Retrieve relevant transcript sections.

Select appropriate screenshots.

Create HTML/CSS templates.

Use Playwright to render the documents as PDFs.

Implement subject-appropriate visual themes.

**Completion condition:** The generated PDF accurately explains the source video and includes relevant visual material.

### Step 11: Build audio generation

Create a spoken explanation script based on the video analysis.

Convert it into audio using a TTS provider.

Store the audio file.

**Completion condition:** Users can play and download a complete audio explanation.

### Step 12: Build chatbot retrieval

Store transcript chunks and relevant metadata.

Enable pgvector semantic search.

Retrieve relevant source material when users ask questions.

Pass the retrieved context to the language model.

Return grounded answers with timestamps.

**Completion condition:** Users can ask questions about their video and receive answers supported by the original content.

### Step 13: Build progress tracking

Implement job progress retrieval.

Use polling initially or an appropriate real-time subscription.

Display separate progress states for each requested output.

**Completion condition:** Users can leave and return without losing processing visibility.

### Step 14: Build failure recovery

Implement retries, task timeouts, duplicate prevention and partial completion.

Test worker restarts.

Test failed transcription.

Test failed PDF generation.

Test failed uploads.

**Completion condition:** Recoverable failures do not destroy unrelated successful outputs.

### Step 15: Deploy and test MVP 1

Deploy the frontend to Vercel.

Deploy FastAPI and Celery workers to Render.

Connect Supabase and the queue.

Run end-to-end tests.

Test multiple concurrent users.

Verify user isolation, upload limits and processing reliability.

**MVP 1 release condition:** A user can submit a video and successfully obtain each of the five supported output types, independently selecting the outputs they need.

---

# PART 7 — MVP 2: ADVANCED PROCESSING AND OPTIMISATION

MVP 2 extends the existing product.

It must reuse MVP 1's authentication, database, storage, API, asynchronous job engine and output pipelines wherever possible.

## MVP 2 — Implementation sequence

### Step 1: Advanced video downloading

Implement optional parallel byte-range downloading.

Where the source supports HTTP range requests:

- Determine the file size.
- Divide the byte ranges.
- Download supported ranges concurrently.
- Verify received data.
- Reassemble the file in the correct order.
- Validate the resulting media.

Do not concatenate arbitrary video-duration chunks as a substitute for proper byte-range downloading.

### Step 2: Advanced voice and rhythm analysis

Analyse speech rhythm, emphasis, pauses, vocal energy and expressive delivery.

Combine these signals with semantic importance.

Do not discard quiet but essential explanations simply because they are not emotionally expressive.

### Step 3: Advanced clip optimisation

Improve:
- Narrative continuity.
- Redundancy removal.
- Transition quality.
- Natural speech boundaries.
- Beginning, middle and conclusion structure.
- Duration optimisation.

Compare candidate combinations while respecting the output duration limits.

### Step 4: Visual scene understanding

Introduce visual analysis of important frames.

Detect:
- Demonstrations.
- Important diagrams.
- On-screen examples.
- Relevant slides.
- Visual explanations.
- Significant scene changes.

Combine visual relevance with transcript analysis.

### Step 5: Advanced chapter and speaker tracking

Improve chapter segmentation.

Track speaker transitions.

Connect spoken explanations with relevant visual sections.

### Step 6: Advanced PDF generation

Add more themes.

Improve diagrams, screenshot selection, page composition and subject-specific document structures.

### Step 7: Processing infrastructure optimisation

Introduce more advanced worker allocation.

Monitor task queue length and waiting time.

Separate resource-intensive tasks.

Optimise worker CPU and memory allocation.

Introduce caching for reusable analysis results where safe.

### Step 8: Advanced performance and cost management

Improve:
- Duplicate-processing prevention.
- Storage lifecycle management.
- Model selection.
- Processing cost measurement.
- Resource allocation.
- Caching.
- Output retention policies.

**MVP 2 release condition:** The existing application produces higher-quality summaries, has more advanced visual and voice understanding, and uses cloud resources more efficiently without requiring a rewrite of MVP 1.

---

# PART 8 — GLOBAL TESTING AND ACCEPTANCE

Every major implementation step must include:

1. The purpose of the feature.
2. Files and modules to create.
3. Functions and responsibilities.
4. Inputs and outputs.
5. Database changes.
6. API communication.
7. Error handling.
8. Security requirements.
9. Automated tests.
10. Completion criteria.

No major component should be considered finished merely because its code exists.

It must be integrated, tested and verified against the intended user workflow.

The architecture is complete only when the implementation instructions explain how the entire product works together, from the user's first upload to the final generated learning resources. okay and now atevery level of work we are to make a logic sstem for the pdf for the audio ok