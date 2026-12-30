# AI Ad Videos

> Status: the brief-to-prompts tool works, with three ad templates and three
> example briefs. Live generation through Higgsfield's API is built and
> tested against a stand-in, but it has not been run against the real API
> yet. Sample videos are still planned.

Short ad videos for small businesses, made with AI video tools. The goal is
an ad a business owner can post the same day, without a film crew.

You write a short brief: the product, the offer and who the ad is for. The
tool turns it into a plan for a 15 to 30 second vertical ad. The plan has a
shot list, a ready-to-paste prompt for each clip, the on-screen text, an end
card and the editing steps. With a Higgsfield API key, the tool also makes
the clips for you.

## Who it's for

Small business owners who want video ads for social media but have no budget
for a production, and anyone who makes ads for them.

## Run it

You need Node 22 or later. There is nothing to install, and planning an ad
needs no account or key. These commands run the same in PowerShell and
bash:

```bash
npm test
```

```bash
npm run plan
```

`npm run plan` writes a plan for each example brief, next to the brief:

- `plan.md`: the plan to read and follow.
- `plan.json`: the same plan, with the exact requests the tool sends to
  Higgsfield.

## The example businesses are invented

| Example | Template | Length |
|---|---|---|
| [Marigold Corner Café](examples/marigold-cafe/plan.md) | New menu item | 20 seconds |
| [Cobble Lane Cycles](examples/cobble-lane-cycles/plan.md) | Seasonal offer | 15 seconds |
| [Petal Street Flowers](examples/petal-street-flowers/plan.md) | Grand opening | 30 seconds |

All three businesses are invented, and their websites end in `.example`.
Their briefs show how to fill in a brief, and their plans show what the tool
makes. The plans are committed, and a test fails if they fall out of date.

## Plan your own ad

1. Make a folder for the ad and copy an example brief into it.

   ```powershell
   New-Item -ItemType Directory -Force my-ad; Copy-Item examples/marigold-cafe/brief.json my-ad/brief.json
   ```

   ```bash
   mkdir -p my-ad && cp examples/marigold-cafe/brief.json my-ad/brief.json
   ```

2. Edit the fields in `my-ad/brief.json`, using the table below. Delete the
   `"invented": true` line.
3. Write the plan. This command runs the same in PowerShell and bash:

   ```bash
   npm run plan -- my-ad/brief.json
   ```

   It writes `plan.md` and `plan.json` in `my-ad`. If a field is missing or
   misspelled, it names the field and writes nothing.

| Field | What to write | Example |
|---|---|---|
| `business.name` | The business name. It goes on the end card. | Marigold Corner Café |
| `business.kind` | The kind of business, as a camera would see it. | neighborhood café and bakery |
| `business.website` | Optional. It goes on the end card. | marigoldcorner.example |
| `template` | `new-menu-item`, `seasonal-offer` or `grand-opening`. | new-menu-item |
| `product` | What you're selling, by name. | Brown-butter pumpkin loaf |
| `product_visual` | What the product looks like on camera. | a thick slice of pumpkin loaf with a crackled sugar top on a small white plate |
| `offer` | The deal, in a few words. | Half price with any coffee before 10 a.m. |
| `audience` | The customer the ad speaks to, described as one person. This person appears in the ad. | a commuter in their 30s grabbing breakfast on the way to work |
| `call_to_action` | What viewers should do next. It goes on the end card. | Order at the counter or ahead online |
| `look` | The setting, light and mood. Every clip shares it, so the clips match. | warm early-morning light through big front windows, wooden counters |
| `length_seconds` | A whole number from 15 to 30. | 20 |
| `invented` | Optional. `true` labels the business as invented in the plan. | true |

## Templates

| Template | Use it when | Shots |
|---|---|---|
| New menu item | A café, bakery or restaurant adds a new dish or drink. | Finishing touch, close-up, first taste |
| Seasonal offer | A shop or service runs a deal tied to a season or holiday. | The season, the work, the result |
| Grand opening | A new shop, café or studio opens its doors. | Doors open, first look, welcome |

Each template is a JSON file in `templates/`. Its prompts use placeholders,
such as `{product_visual}`, that name brief fields. To add a template, copy
one, change its `id` and its text, and run `npm test`. A test fails if a
placeholder names a field that briefs don't have.

## How the tool builds a plan

1. It checks the brief. A missing or misspelled field stops it with a
   message that names the field.
2. It splits the ad into three clips and a 3-second end card. For a 20-second
   ad, the clips are 5, 6 and 6 seconds long.
3. It fills in the template's prompt for each shot. Then it adds the shared
   look and a rule against any text in the frame. AI video garbles
   lettering, so all text goes in at editing time.
4. It sets each clip to Higgsfield's Seedance 2.0 text-to-video model, at
   9:16 and 720p, with no audio. Music goes in at editing time, so one track
   runs under all three clips.

The end card is made in the video editor, so it costs nothing to generate.

## Make the clips

You can paste the prompts into Higgsfield by hand, or let the tool make the
clips through Higgsfield's API.

### Paste the prompts by hand

You need a Higgsfield account. For each shot in `plan.md`:

1. Open Higgsfield's video generator and choose a text-to-video model. The
   plan's settings are for Seedance 2.0.
2. Set the aspect ratio to 9:16 and the duration to the shot's seconds. Turn
   the audio off if the model offers it.
3. Paste the shot's prompt and generate the clip.
4. Download the clip.

### Make the clips through the API

The API uses its own pay-as-you-go balance: you top it up, and each clip is
paid for when it's made. Higgsfield's docs say failed requests are not
charged.

1. Create an API key at [console.higgsfield.ai](https://console.higgsfield.ai).
   You get a key ID and a secret.
2. Copy `.env.example` to `.env`, and fill in `HF_API_KEY_ID` and
   `HF_API_KEY_SECRET`. Git ignores `.env`.

   ```powershell
   Copy-Item .env.example .env
   ```

   ```bash
   cp .env.example .env
   ```

3. See what the clips would cost. This sends nothing, and it runs the same
   in PowerShell and bash:

   ```bash
   npm run generate -- examples/marigold-cafe/brief.json
   ```

4. Make the clips. This spends money from your Higgsfield balance:

   ```bash
   npm run generate -- examples/marigold-cafe/brief.json --yes
   ```

   The clips are saved as `shot-1.mp4`, `shot-2.mp4` and `shot-3.mp4` in a
   `clips` folder next to the brief.

If a clip fails, run the same command again. Clips that already exist are
skipped, so you don't pay for them twice. To make a clip again, delete it
first.

On 2026-11-30, Higgsfield listed Seedance 2.0 at $0.0804 a second of video.
At that price, a 15-second ad has 12 seconds of video and costs about $0.96.
A 30-second ad has 27 seconds of video and costs about $2.17. Each clip you
make again costs extra. Check the current price on
[Higgsfield's API page](https://higgsfield.ai/higgsfield-api).

## Edit the ad

Each `plan.md` ends with the editing steps. In short:

1. Put the clips in shot order in a video editor, such as CapCut.
2. Add each shot's on-screen text as a caption.
3. Add the end card.
4. Add music from the editor's licensed library.
5. Export a vertical 9:16 MP4.

## Sample videos

There are no sample videos yet. They come later, made from the example
briefs with a Higgsfield account and labelled as samples. Until then, this
repo shows plans, not finished ads.

## Stack

- Higgsfield for video generation, through its REST API
- Node 22, with no dependencies, and `node --test` for tests

## Known gaps

- Live mode has not been run against the real Higgsfield API. Its tests use
  a stand-in that follows Higgsfield's documented requests and responses.
- The prompts have not been tried in Higgsfield yet. Three separately made
  clips may not match as closely as the shared look intends.
- The tool doesn't join the clips into one video. You do that in a video
  editor.
- Prices come from Higgsfield's page on 2026-11-30 and may have changed. The
  docs don't say whether resolution or aspect ratio change the price.

## License

MIT. See [LICENSE](LICENSE).
