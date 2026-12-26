# Ghar Ki Awaaz

**Call Family More · Sarvam AI Year-End Hackathon · 25–30 December 2026**

[Open the app](https://ghar-ki-awaaz-alpha.vercel.app/) · [Try Group talk](https://ghar-ki-awaaz-alpha.vercel.app/group) · [Read a recipe](https://ghar-ki-awaaz-alpha.vercel.app/letters) · [90-second demo](DEMO.md)

Maa’s voice note starts with parathas and ends with a request to call tonight. When family members live apart, a short message in an unfamiliar language or script can hide the part that needs an answer. Ghar Ki Awaaz helps you hear the request, decide what to ask, and send a reply in a language your family understands.

## Try it in 30 seconds

1. Leave Hindi → English selected. Tap **Understand this note** under Maa’s illustration. The sample is synthetic and is processed live.
2. Check **Should I call today?** against the exact sentence in the translation. Read the two questions.
3. Tap **Try a sample reply** and play the Hindi audio. Sharing and saving are optional and entirely manual.

No sign-in, microphone, or personal data is required for the samples. A slow provider response can take longer.

## Three family moments

| Where | Try this |
| --- | --- |
| [Voice notes](https://ghar-ki-awaaz-alpha.vercel.app/) | Record, upload or use Maa or Papa. Read the original transcript, translation and two-line brief. Use a Sunday card to start a call. Maa’s result also has a two-step rehearsal. |
| [Group talk](https://ghar-ki-awaaz-alpha.vercel.app/group) | Run **Find speakers & answers** on Dadi’s birthday. Check Meera and Rohan’s introductions, the cake and the 7 PM video call. With English selected, tap **Try sample dictation**, check the draft, tap **Ask** and listen. |
| [Letters](https://ghar-ki-awaaz-alpha.vercel.app/letters) | Try the handwritten ginger tea recipe. Check or edit the transcription before **Translate & read aloud**. A photo can also come from the camera or file picker. |

Group talk works on one phone in the room or an uploaded recording with permission. Everyone must agree before a personal clip can be recorded. Introduce yourselves, pause between turns and keep the clip under 25 seconds. A speaker label is a local suggestion supported by the transcript. You can correct it. There are no voiceprints, cross-session identities, always-on listening or access to another phone call.

## Architecture

```mermaid
flowchart TD
  A["Phone browser · sample, mic, file or photo"] --> B["Next.js App Router on Vercel · Mumbai"]
  B --> C["Validate input, apply request limits and check consent"]
  C --> D["Voice note → Saaras → Translate"]
  D --> E["105B brief and Prism decision in parallel"]
  D --> F["Reply → Bulbul → play or share"]
  C --> G["Group → Saaras batch → speaker turns → 105B"]
  G --> H["Evidence checks and editable names"]
  H --> I["Typed question or Dictate → Gemma → optional Bulbul"]
  C --> J["Photo → Document AI → check text → Translate → Bulbul"]
  K["Reviewed Cowork cards and Voice Agents excerpts"] --> L["Select a line → Translate → Bulbul"]
```

The browser decodes recordings and normalizes audio locally. All authenticated requests run in server routes or maintainer scripts. No secret is prefixed with `NEXT_PUBLIC_`. The app has no user database or recording history. Results are held in the current page and API responses are marked private and no-store.

### What each Sarvam product does

Eight products run when someone uses the app. Three contributed reviewed, reusable examples. The examples are labeled in the UI. They never stand in for failed live calls.

| Product | Feature and implementation |
| --- | --- |
| Saaras v4 | [Voice transcription](lib/sarvam.ts) uses `saaras:v4` at `/speech-to-text`. [Speaker separation](lib/group.ts) uses the batch SDK with diarization, optional speaker count and timestamps. |
| Sarvam Translate | [Translation](lib/sarvam.ts) uses `sarvam-translate:v1` at `/translate` for notes, replies, reading cards and letters. Matching source and target skip translation. |
| Sarvam 105B | [Brief](lib/sarvam.ts) and [group reasoning](lib/group.ts) use `sarvam-105b` at `/v2/chat/completions` with structured output, low reasoning effort and 6,144 completion tokens including reasoning. |
| Sarvam Prism | [Call decision](lib/sarvam.ts) sends numbered sentences to `sarvam-prism` at `/v2/systemone`. The yes probability is displayed as a percentage. The selected sentence is copied from the translation. |
| Bulbul | [Speech](lib/sarvam.ts) uses `bulbul:v4-flash` at `/text-to-speech`, with a preset voice per language. It speaks replies, prompts, answers and letters. |
| Dictate | [Follow-up input](app/api/assist/route.ts) sends a short question to `/v2/dictate` with `dictate-v1` and the clean preset. The user edits the draft before asking. |
| Token Factory | [Gemma 4](lib/group.ts) uses `gemma4` at `/v2/chat/completions` to answer questions against the labeled transcript. It can supply one clearly identified second answer if 105B returned unusable group output. |
| Document AI | [Handwriting](lib/letter.ts) sends a JPEG to `/doc-ai/v1/job/parse` with `sarvam-vision-v1`, polls and reads text blocks in reading order. |
| Content Studio · prepared | The [dubbing job](scripts/dub.mjs) produced [Maa’s English dub](public/samples/maa-dub.wav) using a preset voice with voice cloning disabled. Open **Hear Maa’s sample in English**. |
| Voice Agents · prepared | A private agent’s text simulator produced [two rehearsal turns](content/voice-agents.json). [Practise the call](app/call-cards.tsx) takes a spoken line from each turn. No real number is called. |
| Cowork · prepared | A private Cowork agent created [four Sunday cards](content/cowork.json). [The deck](app/call-cards.tsx) reveals a question and a follow-up. Both decks can translate and speak the selected line live. |

[Sample creation and review notes](SAMPLES.md) describe which parts are reproducible through code and which required the Indus dashboard.

### How to interpret the suggestions

- Prism’s call threshold is 50%. Read the quote to judge the suggestion yourself. For single-sentence notes the whole sentence is the only evidence. A high-confidence direct call request can appear as a labeled quote if the reminder list is empty.
- 105B has to return exactly two summary lines and two questions. Treat health references as factual reminders only. Check the source before acting. The app does not diagnose, prescribe or assess emergencies.
- Overlap, accents and a mention of someone else can confuse the speaker model. An assigned task needs evidence in that speaker’s turn. Direct first-person promises can appear in the original language. Confirm names and assignments with the people involved.
- If speaker separation succeeds but analysis fails, the app can retain the real transcript and surface the error. A clearly labeled Gemma result may appear for incomplete output. The app never repeats a rate-limited request automatically.

## Local setup

Use Node.js 22.18 or a compatible Node 22 release and npm. Start with a dedicated key from [Indus](https://indus.sarvam.ai/).

```sh
git clone https://github.com/Pradhyut21/ghar-ki-awaaz.git
cd ghar-ki-awaaz
npm ci
```

Copy [.env.example](.env.example) to `.env.local` with `cp .env.example .env.local` or PowerShell’s `Copy-Item .env.example .env.local`. Enter the key in the file with an editor. Keep the file out of Git.

| Variable | Purpose |
| --- | --- |
| `SARVAM_API_KEY` | Server-only provider key. Required even for live analysis of the bundled samples. |
| `PERSONAL_AUDIO_ENABLED` | Defaults to `false`. Set to `true` after the workspace owner verifies **Model APIs → No retention (0 days)** and reviews batch job handling. This flag governs personal voice and dictation uploads. Document processing has its own provider handling. |

```sh
npm run dev
```

Open [localhost](http://localhost:3000). Use HTTPS when testing microphone access from another device. In Vercel, import the repo as Next.js, set the two production variables, then deploy. [vercel.json](vercel.json) selects Mumbai. Replacing a key requires a new deployment. Use the public production alias for judging.

## Language verification

[The language registry](lib/languages.ts) maps each choice to a specific Bulbul speaker. Each row below passed a short live voice test with English (`en-IN`) as the bridge. [The test](scripts/languages.ts) translates a request to call at seven, synthesizes it, transcribes it, translates it back, checks the time and request, then checks the native-script 105B brief and Prism evidence.

| Language | App code | Saaras + Translate round trip | Bulbul | 105B + Prism |
| --- | --- | --- | --- | --- |
| Hindi | hi-IN | Pass | Pass | Pass |
| Bengali | bn-IN | Pass | Pass | Pass |
| Gujarati | gu-IN | Pass | Pass | Pass |
| Kannada | kn-IN | Pass | Pass | Pass |
| Malayalam | ml-IN | Pass | Pass | Pass |
| Marathi | mr-IN | Pass | Pass | Pass |
| Odia | od-IN | Pass | Pass | Pass |
| Punjabi | pa-IN | Pass | Pass | Pass |
| Tamil | ta-IN | Pass | Pass | Pass |
| Telugu | te-IN | Pass | Pass | Pass |

Dictate uses `or-IN` for Odia. The checks cover one short synthetic example per language. Individual runs have produced incomplete model output, including Kannada and Punjabi, and passed on retest. They do not establish accuracy across all pairs, accents or group settings. Group separation was tested in Hindi, Dictate in English, and handwriting with a Hindi recipe read in English.

## Privacy and credits

Recordings stop at 25 seconds. The browser accepts audio files up to 8 MB subject to local decoding and sends only a validated mono 16 kHz, 16-bit PCM WAV of at most 800,044 bytes. Photos are re-encoded to JPEG and limited to 3.2 MB at the server. Readings are capped at 1,200 source characters.

Voice content goes to Sarvam on submission. Group clips use temporary provider job URLs and photos use document jobs. The app writes no personal audio to disk, logs or object storage. Provider processing and retention are separate from app storage. Only share material you have permission to process. The committed audio and photos are fictional examples. Downloading or sharing a reply creates a copy under your control.

[Request limits](lib/limit.ts) allow eight actions per IP per rolling minute and 80 actions per rolling hour in each warm Node process. Only a salted IP digest and timestamps are kept. A cold start or another instance has separate counters. These limits cannot enforce an account-wide spend ceiling. One user action can use several provider requests. Use a dedicated key, monitor usage and add a shared limit before a larger rollout. [Sarvam quotas](https://docs.sarvam.ai/api/getting-started/rate-limits) depend on plan and API. Batch jobs poll every five seconds with bounded attempts. HTTP 429 shows a wait time. Authentication, credit, invalid input and timeout errors are visible.

## Verification

The first four commands run without paid requests.

```sh
npm run check
npm test
node scripts/validate-content.mjs
npm run build
```

The commands below make real requests with synthetic inputs. Run only the checks you need. The language sweep alone makes six provider calls per language.

```sh
npm run smoke
npm run live
npm run live -- https://ghar-ki-awaaz-alpha.vercel.app
node scripts/live-group.mjs https://ghar-ki-awaaz-alpha.vercel.app
node --import tsx scripts/extra-test.ts letter
node --import tsx scripts/languages.ts kn-IN
node --import tsx scripts/languages.ts --all
```

The browser checks covered sample flows, translated audio playback and phone-width layouts. Physical phone microphones and camera capture still need device testing. See the [official documentation index](https://docs.sarvam.ai/llms.txt), [API reference](https://docs.sarvam.ai/api-reference/introduction) and [model list](https://docs.sarvam.ai/api/getting-started/models) for upstream contracts.
