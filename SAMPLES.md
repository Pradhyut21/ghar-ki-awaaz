# How the demo materials were made

The public samples use fictional voices, conversations, illustrations and a made-up tea recipe. No personal recordings, phone numbers, workspace IDs or signed upload URLs belong in this repository.

## Samples processed live

| Asset | Origin | Runtime use |
| --- | --- | --- |
| [Maa](public/samples/maa.wav) and [Papa](public/samples/papa.wav) | Hindi preset voices generated with Bulbul in [seed.mjs](scripts/seed.mjs) | The selected audio passes through the same transcription, translation, 105B and Prism steps as an uploaded note. |
| [English reply](public/samples/reply.wav) | Synthetic English speech | Saaras, Translate and Bulbul create the Hindi reply live. |
| [Dadi’s birthday](public/samples/family.wav) | Two different Bulbul voices in [group-sample.ts](scripts/group-sample.ts) | A fresh diarization job separates the voices. Neither speaker names nor the answer are supplied to the job. |
| [Spoken question](public/samples/question.wav) | Bulbul English preset asking who will bring the cake | Dictate creates a draft. After the user taps Ask, Gemma receives the draft and speaker-labeled conversation. |
| [Ginger tea](public/samples/chai.jpg) | Synthetic handwritten Hindi recipe | A fresh Document AI job reads the image. Corrections happen before translation and speech. |

## Prepared product outputs

### Content Studio

[scripts/dub.mjs](scripts/dub.mjs) creates a Hindi-to-English dubbing job for the fictional Maa clip only. It uses the Ishita preset and disables voice cloning. The script uploads the clip, starts the job, polls status and retrieves a completed WAV export. The published copy was converted to 16 kHz mono. The script refuses to overwrite an existing [dub](public/samples/maa-dub.wav). Keep the resume file `.dub-job` private. Regeneration is optional and incurs provider charges.

### Voice Agents

A private call-practice agent was configured in Indus. Its English and Hindi role was to help a fictional caller open a conversation with family, practise a warm sentence and ask one follow-up. It was instructed to avoid medical advice, external tools and real-world actions.

The source is the **Test Agent → Chat** simulator. A fictional caller tried two turns about a meal and an appointment. The workspace’s model key was not accepted by the separate evaluation API, so no automated test-suite run or phone call is claimed. [The exported turns](content/voice-agents.json) contain the two caller prompts and the agent responses, with spacing normalized. The app extracts the quoted line from each answer. The production server can translate and speak that line in the chosen family language.

To refresh, use a private simulator with no phone or tool integration. Reuse the two fictional caller inputs. Review the responses, retain one double-quoted practice line per assistant turn and preserve the existing two-turn shape.

### Cowork

A private **Ghar Ki Awaaz – Sunday cards** agent in Indus Cowork wrote four cards through its Playground. It had no connected apps or scheduled work. The prompt requested Sunday cooking, monsoon, childhood games and birthdays in that order, with one opening question and one follow-up per topic. Each card contains a fictional memory to set the scene.

The private agent was available in the Playground. The [CLI](https://docs.sarvam.ai/managed-agents/cli/commands) reported that the agent was not deployed for remote runs. The website uses [the reviewed Playground output](content/cowork.json), with the extra authoring note removed. No remote agent runs on page load. Tap **Next card**, **One more question** or **Hear in Hindi** to use the deck.

To refresh, ask the same private agent for four new fictional cards in the same format. Review every line and preserve the `memory`, `question` and `follow_up` fields.

### Verify the content

Keep candidate exports outside the public repository until reviewed. The validation script checks structure, quote boundaries and several obvious markers for sensitive data. Human review is still needed before publication.

```sh
node scripts/validate-content.mjs --voice ../reviewed-turns.json
node scripts/validate-content.mjs --cowork ../reviewed-cards.json
node scripts/validate-content.mjs
npm test
```

[CallCards](app/call-cards.tsx) displays the approved examples. The [server route](app/api/assist/route.ts) selects the requested line by index from the checked-in data. [The tests](tests/extra-routes.test.ts) check that the selected text reaches Translate and the translated output reaches Bulbul.
