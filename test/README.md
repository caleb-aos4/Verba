# Verba test website

An isolated video-only test interface. Add these files to `Verba/test/`; the existing application is not modified.

## Run
From the repository root run `npm run dev`, then open `http://localhost:3000/test/`.

## Rules
- Accept an uploaded video or a supported HTTPS video URL.
- Source duration <= 29:00: either summary can be selected.
- Source duration > 29:00: force the 5-minute summary and disable the 1-minute choice.
- Exactly one output per job.
- One-minute output maximum: 58 seconds.
- Five-minute output maximum: 295 seconds (4:55).
- PDF, audio and chatbot are excluded and always submitted as false.

Browser file metadata is only an early UI estimate. The backend must independently inspect the actual source with FFprobe and enforce the duration rule and output limits.

## Real API wiring
Set the API base URL and a valid Supabase JWT access token in Connection settings.

Existing API contracts used:
- `POST /api/v1/videos/upload-url`
- `PUT` to the returned signed upload URL
- `POST /api/v1/videos/{video_id}/confirm`
- `POST /api/v1/jobs`
- `GET /api/v1/jobs/{job_id}` (polled every five seconds)

**Required backend addition for URL input:** `POST /api/v1/videos/inspect-url` with request `{"original_url":"https://..."}` and response containing `video_id`, `title`, and `duration_secs`. This route must enforce the platform allowlist and source-access policy, acquire/inspect the source server-side, and must not fetch arbitrary URLs. The current repository API client does not define this endpoint yet.

Job creation sends exactly one of `short_video` or `extended_video` as true, with `pdf`, `audio`, and `chatbot` false. Server validation must reject both/neither video outputs and reject any excluded output flags.

## Demo mode
Without API URL and token, the page demonstrates the progress UI only. It does not create jobs or invent a playable output.
