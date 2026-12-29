# Prompt fix (relative to zwWangcn/summarize_youtube_plugin v1.7.1, MIT)

Problem: the original summary prompt forbade the custom prompt from changing
coverage/structure/length, and asked for "every core claim ... transition",
so summaries were always huge and user prompts were ignored.

Changes in `src/service/prompts.ts`:
- `BASE_RULES`: default is now a short digest, selective coverage.
- `buildSummaryCustomInstructionSection()` (new): the user's custom prompt
  overrides length, detail, structure, headings, formatting and coverage for
  summaries. Translation and Q&A prompts still use the strict variant.
- `_locales/*/messages.json`: extension renamed to
  "YouTube AI Summary (Custom Prompt)" so it is distinct from the store build.

Build: `cd src && npm install && npm run build` -> load `src/dist` as an unpacked extension.

## Default summary prompt

`DEFAULT_SUMMARY_INSTRUCTION` in `src/service/prompts.ts` holds the built-in
explanatory digest prompt (used when no custom prompt profile is active).
The instruction is language-neutral (English); the output language and the
language of the section headings come only from the selected output language.
An active custom profile still overrides it. Covered by tests in
`src/service/prompts.test.ts` ("default summary prompt").

## Ask fix (summary prompt leaked into Q&A)

The custom summary prompt used to be appended to the Q&A system prompt
(`buildVideoQuestionSystemPrompt`) and to translation/condensation prompts, so
with a summary-template custom prompt the Ask tab answered with a summary.
Now the custom prompt (and `DEFAULT_SUMMARY_INSTRUCTION`) applies to summary
generation only; questions, translations and condensation passes are clean.
Tests: "applies the selected customization to summary generation only",
"does not leak the summary prompt into questions, translations or condensation".

## Built-in "Simple" preset

`BUILTIN_PROMPT_PROFILES` in `src/service/ai-controls.ts` defines a read-only
preset named "Simple": "Объясни суть видео простыми словами в 4–6 предложениях. Каждое предложение — 15–25 слов, весь ответ — 100–150 слов. Передай главную тему, ключевые мысли и вывод, без заголовков, списков, таймстемпов и лишних подробностей."
It appears in the Custom instruction dropdown alongside user profiles and is
resolved by `getCustomPromptProfile()` without being stored in sync storage.

## Copy whole transcript or summary

The copy button now copies the complete transcript in the active view (source or
translation, respecting the Timestamps toggle) instead of only the lazy-loaded
sections in the DOM. In the summary tab it copies the full Markdown summary.

## Bilingual subtitles off by default

`bilingualSubtitlesDefaultEnabled` now defaults to `false`: caption translation
is not started (and no tokens are spent) until the user enables it in Subtitles
settings or with the player button. An explicitly saved choice is preserved.

## Pause video on open

New General setting `pauseOnOpenEnabled` (on by default) pauses the main
YouTube video when a video page is opened or navigated to via SPA. A starting
video is paused after its first presented frame so YouTube finishes player
initialization (otherwise caption loading fails with "player not ready").
Play events are intercepted until the user clicks or presses a key, so manual
playback still works. Can be turned off in the popup's General tab.

## Polza.ai provider

Added the `polza` provider (`https://polza.ai/api/v1`, OpenAI-compatible) with
the model `deepseek/deepseek-v4.1-flash-1214` (1,050,000-token context).
Host permission for `https://polza.ai/*` added; translations request low
reasoning effort to keep subtitle translation fast.
