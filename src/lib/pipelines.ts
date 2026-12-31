import {
  AudioArtifact,
  AudioTone,
  BrainStepState,
  ChatMessage,
  PdfArtifact,
  PdfDomain,
  ProcessingJob,
} from '../types';
import { formatTime, PDF_DOMAIN_META } from './format';

export const SHARED_PIPELINE_STAGES = [
  { index: 1, key: 'input_validation', label: 'Check video', detail: 'Confirms file format and length', timeout: '60s' },
  { index: 2, key: 'source_acquisition', label: 'Load video', detail: 'Gets your file or link ready', timeout: '300s' },
  { index: 3, key: 'audio_extraction', label: 'Pull audio', detail: 'Prepares clear sound for listening', timeout: '300s' },
  { index: 4, key: 'transcription', label: 'Write transcript', detail: 'Turns speech into timestamped text', timeout: '1800s' },
  { index: 5, key: 'transcript_analysis', label: 'Find key points', detail: 'Groups chapters and main ideas', timeout: '300s' },
];

export function createPdfBrainSteps(
  status: 'waiting' | 'processing' | 'completed' | 'failed',
  domain: PdfDomain = 'academic_lecture',
  completedCount = 8,
  failedAtStep?: number
): BrainStepState[] {
  const templates: Array<Omit<BrainStepState, 'status'>> = [
    {
      key: 'classifier',
      stepNumber: 1,
      label: 'Pick guide style',
      description: 'Chooses the best layout for the topic of the video.',
      durationMs: 420,
      outputSummary: status === 'completed' ? PDF_DOMAIN_META[domain].label : undefined,
    },
    {
      key: 'content_selector',
      stepNumber: 2,
      label: 'Keep key moments',
      description: 'Picks the most useful parts and skips repeats.',
      durationMs: 310,
      outputSummary: status === 'completed' ? 'Main moments selected' : undefined,
    },
    {
      key: 'section_planner',
      stepNumber: 3,
      label: 'Plan chapters',
      description: 'Organizes topics into clean, easy-to-read sections.',
      durationMs: 280,
      outputSummary: status === 'completed' ? 'Chapters organized' : undefined,
    },
    {
      key: 'script_writer',
      stepNumber: 4,
      label: 'Write clearly',
      description: 'Turns spoken words into smooth notes using only the video.',
      durationMs: 3840,
      outputSummary: status === 'completed' ? 'Notes written' : undefined,
    },
    {
      key: 'screenshot_picker',
      stepNumber: 5,
      label: 'Pick screenshots',
      description: 'Captures the clearest slides and diagrams from the video.',
      durationMs: 2150,
      outputSummary: status === 'completed' ? 'Best frames added' : undefined,
    },
    {
      key: 'html_assembler',
      stepNumber: 6,
      label: 'Format pages',
      description: 'Places text, diagrams, and timestamps onto printable pages.',
      durationMs: 190,
      outputSummary: status === 'completed' ? 'Pages laid out' : undefined,
    },
    {
      key: 'renderer',
      stepNumber: 7,
      label: 'Build PDF file',
      description: 'Creates the final printable PDF document.',
      durationMs: 1620,
      outputSummary: status === 'completed' ? 'PDF created' : undefined,
    },
    {
      key: 'validator',
      stepNumber: 8,
      label: 'Quality check',
      description: 'Makes sure every page opens properly and looks complete.',
      durationMs: 120,
      outputSummary: status === 'completed' ? 'Passed check' : undefined,
    },
  ];

  return templates.map((step, i) => {
    const idx = i + 1;
    if (status === 'waiting') return { ...step, status: 'waiting' };
    if (status === 'completed') return { ...step, status: 'completed' };
    if (status === 'failed') {
      const failIdx = failedAtStep ?? 7;
      if (idx < failIdx) return { ...step, status: 'completed' };
      if (idx === failIdx) return { ...step, status: 'failed', outputSummary: 'Could not finish — tap Try Again' };
      return { ...step, status: 'waiting' };
    }
    if (idx <= completedCount) return { ...step, status: 'completed' };
    if (idx === completedCount + 1) return { ...step, status: 'processing' };
    return { ...step, status: 'waiting' };
  });
}

export function createAudioBrainSteps(
  status: 'waiting' | 'processing' | 'completed' | 'failed',
  tone: AudioTone = 'teacher',
  completedCount = 8
): BrainStepState[] {
  const templates: Array<Omit<BrainStepState, 'status'>> = [
    {
      key: 'tone_resolver',
      stepNumber: 1,
      label: 'Set voice style',
      description: 'Adjusts how detailed and fast the audio recap should be.',
      durationMs: 60,
      outputSummary: status === 'completed' ? `Style: ${tone}` : undefined,
    },
    {
      key: 'content_selector',
      stepNumber: 2,
      label: 'Keep best examples',
      description: 'Keeps clear examples so it makes sense on the first listen.',
      durationMs: 290,
      outputSummary: status === 'completed' ? 'Examples kept' : undefined,
    },
    {
      key: 'narrative_planner',
      stepNumber: 3,
      label: 'Plan the story',
      description: 'Builds a natural opening, main section, and wrap-up.',
      durationMs: 340,
      outputSummary: status === 'completed' ? 'Story planned' : undefined,
    },
    {
      key: 'script_writer',
      stepNumber: 4,
      label: 'Write for listening',
      description: 'Writes smooth spoken sentences with no stiff bullet points.',
      durationMs: 3420,
      outputSummary: status === 'completed' ? 'Script ready' : undefined,
    },
    {
      key: 'ssml_formatter',
      stepNumber: 5,
      label: 'Add natural pauses',
      description: 'Places short breaks and emphasis for comfortable pacing.',
      durationMs: 45,
      outputSummary: status === 'completed' ? 'Pacing added' : undefined,
    },
    {
      key: 'tts_synthesizer',
      stepNumber: 6,
      label: 'Record narration',
      description: 'Reads the script aloud in a clear voice.',
      durationMs: 4920,
      outputSummary: status === 'completed' ? 'Voice recorded' : undefined,
    },
    {
      key: 'audio_processor',
      stepNumber: 7,
      label: 'Balance volume',
      description: 'Evens out loudness and trims quiet gaps at the ends.',
      durationMs: 1480,
      outputSummary: status === 'completed' ? 'MP3 polished' : undefined,
    },
    {
      key: 'validator',
      stepNumber: 8,
      label: 'Final check',
      description: 'Confirms the audio plays smoothly from start to finish.',
      durationMs: 110,
      outputSummary: status === 'completed' ? 'Ready to play' : undefined,
    },
  ];

  return templates.map((step, i) => {
    const idx = i + 1;
    if (status === 'waiting') return { ...step, status: 'waiting' };
    if (status === 'completed') return { ...step, status: 'completed' };
    if (status === 'failed') {
      if (idx < 6) return { ...step, status: 'completed' };
      if (idx === 6) return { ...step, status: 'failed' };
      return { ...step, status: 'waiting' };
    }
    if (idx <= completedCount) return { ...step, status: 'completed' };
    if (idx === completedCount + 1) return { ...step, status: 'processing' };
    return { ...step, status: 'waiting' };
  });
}

export function buildSsmlScript(audio: AudioArtifact): string {
  const rate =
    audio.tone === 'teacher'
      ? 'medium'
      : audio.tone === 'explainer'
      ? 'medium-fast'
      : 'fast';

  const formattedSections = audio.sections.map((section) => {
    let text = section.text;

    audio.keyTermsForEmphasis.forEach((term) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b(${escaped})\\b`, 'gi');
      text = text.replace(regex, `<emphasis level="moderate">$1</emphasis>`);
    });

    text = text.replace(/(?<![<\w"/])([A-Za-z-]{16,})(?![^<]*>)/g, '<break time="200ms"/>$1<break time="200ms"/>');
    text = text.replace(/\.\s+/g, '. <break time="300ms"/> ');

    return `  <p>\n    ${text}\n  </p>`;
  });

  return [
    `<speak version="1.1" xml:lang="en-US">`,
    `  <prosody rate="${rate}">`,
    formattedSections.join(`\n  <break time="600ms"/>\n`),
    `  </prosody>`,
    `</speak>`,
  ].join('\n');
}

export function buildPlainAudioScript(jobTitle: string, audio: AudioArtifact): string {
  return [
    `${jobTitle} — Audio Summary`,
    `Style: ${audio.tone}`,
    `----------------------------------------------------------------`,
    '',
    ...audio.sections.flatMap((s) => [
      `${s.title} (${formatTime(s.startTime)})`,
      s.text,
      '',
    ]),
  ].join('\n');
}

export function answerGroundedQuestion(job: ProcessingJob, question: string): ChatMessage {
  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'about', 'does', 'did', 'that', 'this', 'with',
    'from', 'have', 'were', 'been', 'into', 'they', 'their', 'explain', 'speaker',
    'video', 'said', 'say', 'how', 'why', 'who', 'can', 'could', 'would', 'will',
  ]);

  const queryTokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  const scored = job.transcriptSegments
    .filter((seg) => !seg.isRedundant)
    .map((seg) => {
      const hay = seg.text.toLowerCase();
      let score = 0;
      for (const token of queryTokens) {
        if (hay.includes(token)) {
          score += token.length >= 6 ? 2.2 : 1.3;
        }
      }
      for (let i = 0; i < queryTokens.length - 1; i++) {
        const pair = `${queryTokens[i]} ${queryTokens[i + 1]}`;
        if (hay.includes(pair)) score += 3;
      }
      return { seg, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0 || queryTokens.length === 0) {
    return {
      id: `msg_${Date.now()}_a`,
      role: 'assistant',
      grounded: false,
      timestamp: new Date().toISOString(),
      content:
        'That wasn’t mentioned in this video. Try asking about ' +
        job.topics
          .slice(0, 3)
          .map((t) => `"${t.label}"`)
          .join(', ') +
        '.',
    };
  }

  const ordered = [...scored].sort((a, b) => a.seg.startTime - b.seg.startTime);
  const citationSummary = ordered
    .map((o) => `At ${formatTime(o.seg.startTime)}–${formatTime(o.seg.endTime)}: "${o.seg.text}"`)
    .join('\n\n');

  return {
    id: `msg_${Date.now()}_a`,
    role: 'assistant',
    grounded: true,
    timestamp: new Date().toISOString(),
    content: `Here’s what the speaker said in the video:\n\n${citationSummary}`,
    sourceTimestamps: ordered.map((o) => ({
      startTime: o.seg.startTime,
      endTime: o.seg.endTime,
      excerpt: o.seg.text,
    })),
  };
}

export function exportPdfHtml(job: ProcessingJob, pdf: PdfArtifact): string {
  const domainMeta = PDF_DOMAIN_META[pdf.domain];
  const sectionsHtml = pdf.sections
    .map(
      (sec, idx) => `
      <section style="margin-bottom: 28px; page-break-inside: avoid;">
        <div style="font-size: 12px; color: #6B7280; margin-bottom: 4px;">
          Part ${idx + 1} · ${sec.sourceTimestamps.map((t) => `${formatTime(t.startTime)}–${formatTime(t.endTime)}`).join(', ')}
        </div>
        <h2 style="font-size: 20px; margin: 0 0 10px 0; color: #14171A;">${sec.title}</h2>
        <p style="font-size: 15px; line-height: 1.7; color: #374151; margin: 0 0 12px 0;">${sec.body}</p>
        ${sec.formula ? `<div style="background:#F6F6F5;border:1px solid #E5E5E2;padding:12px 16px;font-family:monospace;font-size:13px;border-radius:6px;margin-bottom:12px;">${sec.formula}</div>` : ''}
        ${sec.codeBlock ? `<pre style="background:#14171A;color:#F9FAFB;padding:14px 16px;border-radius:6px;font-size:12px;overflow-x:auto;margin:0 0 12px 0;"><code>${sec.codeBlock.replace(/</g, '&lt;')}</code></pre>` : ''}
      </section>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${pdf.title} — Study Guide</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #14171A; max-width: 780px; margin: 40px auto; padding: 0 24px; }
    header { border-bottom: 1px solid #E5E5E2; padding-bottom: 20px; margin-bottom: 28px; }
    footer { border-top: 1px solid #E5E5E2; padding-top: 16px; margin-top: 40px; font-size: 12px; color: #6B7280; }
  </style>
</head>
<body>
  <header>
    <div style="font-size: 12px; color: #C93326; font-weight: 600; margin-bottom: 6px;">${domainMeta.label}</div>
    <h1 style="font-size: 30px; margin: 0 0 8px 0;">${pdf.title}</h1>
    <p style="font-size: 15px; color: #555D66; margin: 0 0 10px 0;">${pdf.subtitle}</p>
    <div style="font-size: 12px; color: #6B7280;">From: ${job.filename} · ${formatTime(job.durationSecs)} · ${pdf.pageCount} pages</div>
  </header>
  ${sectionsHtml}
  <section style="background:#F6F6F5;border:1px solid #E5E5E2;padding:18px 20px;border-radius:8px;">
    <h3 style="font-size: 15px; margin: 0 0 10px 0;">Key Takeaways</h3>
    <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#374151;">
      ${pdf.keyTakeaways.map((k) => `<li>${k}</li>`).join('')}
    </ul>
  </section>
  <footer>Created with Verba · Based only on the original video.</footer>
</body>
</html>`;
}
