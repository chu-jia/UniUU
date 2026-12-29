# UniUU

A study website that stays with you from the first lecture to the final exam. Upload your lecturer's slides and get explanations with page numbers and a short quiz. If something is unclear, hear it as a story or ask classmates anonymously. Study time grows into a forest.

The interface comes in English (default), German and Chinese. Switch in the logo menu, which also holds the contact address, a help form and a rating.

The whole site is a flower valley you can walk into, rendered with Gaussian splatting: grass, flowers, trees and mist are soft 3D Gaussians. The mouse parts the grass, clicking it grows flowers, scrolling takes you from morning to a starry night, and the trees you earn are planted there.

It works on phones and computers. Slow devices get lower quality automatically, and animations turn off if your system asks for reduced motion.

## Run it on your computer

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. In the project folder, run `npm start`. There is no `npm install`.
3. Open http://localhost:3000

Without an AI key you can still go through everything with the sample course.

## Connect AI

1. Copy `.env.example` to `.env`.
2. Get a key at [Google AI Studio](https://aistudio.google.com/api-keys) and paste it after `GEMINI_API_KEY=`.
3. Run `npm start` again.

To use Mistral instead, fill in option 2 in `.env`.

- **Never upload `.env` to GitHub.** It is already listed in `.gitignore`.
- Google's terms require its paid service once your app is available to users in Switzerland, the EEA or the UK. The free tier is fine for your own development.

## Put it online (Supabase and Render)

Supabase stores the data, Render runs the website. Both have a free plan.

1. In [Supabase](https://supabase.com), create a free project, preferably in Zurich. Open the SQL editor and run `supabase/schema.sql` once.
2. Sign in to [Render](https://render.com) with GitHub, choose New → Blueprint and pick the `UniUU` repository. Settings are read from `render.yaml`.
3. Render asks for three values. Enter them there only, never in code:
   - `SUPABASE_URL`: the project address, like `https://xxxx.supabase.co`.
   - `SUPABASE_SECRET_KEY`: a secret key (`sb_secret_...`) from Project Settings → API Keys.
   - `GEMINI_API_KEY`: optional. Without it, only the sample course and built-in answers work.
4. After a few minutes you get an `https://….onrender.com` address. Every push to GitHub updates the site.

Render's free plan sleeps after 15 minutes without visitors, and the next visit takes about a minute. The data is safe in Supabase. Supabase pauses a free project after about a week without use; resume it in its dashboard.

Without the two Supabase values the server keeps everything in `data/db.json`, which is meant for your own computer.

## What works today

| Area | Features |
|---|---|
| Understand | Explanations and answers cite slide pages; photo questions give a hint before the solution; any point can become a story with a list of key points |
| Write | Draw on the slides or on a notes board beside them with a stylus, finger or mouse: pen, highlighter, eraser, undo, one page of notes per slide. Synced to the account on the real site |
| Review | Every course has a "My notes" part: all slides you wrote on next to your notes, or all slides, and one PDF download to keep |
| Semesters | All courses in columns by semester. "Autumn 2026", "2026fall" and "HS26" count as the same one |
| Check | 5 quiz questions per lesson; each course keeps its own mistakes, sorted by topic, removed once answered correctly; faulty questions can be reported |
| Classmates | People with the same university, course code and semester share a forum; questions carry their page number; anonymous posts, reports and blocking |
| Sprites | One per course. They play in the grass; click one, or line them up and choose. They grow with your progress. UU in the bottom right answers questions any time |
| Forest | Optional timer, 1 tree per 25 minutes; an answer marked helpful earns a sapling; visit other forests, or keep yours private |

The four stages of a sprite:

| Stage | Course progress |
|---|---|
| Baby · Starseed | Just added, 0% |
| Junior · Starsprout | Under 50% |
| Teen · Moonwing | 50% or more |
| Adult · Star Guardian | 100% |

Reading an explanation counts for 30% of a lesson and finishing its quiz for 70%, divided by the number of lessons in the course (14 by default, editable on the course page). See `lessonDone` and `stageOf` in `public/core.mjs`.

Not built yet: comics, online course recommendations, mock exams, flashcards, revision plans, private messages.

## Where the code is

| File | Purpose |
|---|---|
| `public/core.mjs` | All business rules (courses, mistakes, forum, timer, forest) |
| `public/app.mjs` | Pages and buttons |
| `public/style.css` | Colours and layout |
| `public/landing.mjs` | The scrolling landing page and its small interactive panels |
| `public/scene.mjs` | The 3D valley: terrain, sky, sprites, camera, and what is planted where. Edit `DAY` to change the colours |
| `public/splat.mjs` | Gaussian splatting renderer: projection, sorting, wind and mouse |
| `public/flora.mjs` | Builds every flower and tree out of Gaussians |
| `public/paint.mjs` | Paints the small trees in buttons and dialogs |
| `public/elf.mjs` | The UU assistant and the sprite images |
| `public/menu.mjs` | Logo menu: language, contact, help, rating. Change the address in `CONTACT` |
| `public/i18n.mjs` | Language switching |
| `public/locales/` | German and Chinese text. The English original is on the left, the translation on the right |
| `public/lists.mjs` | University and semester options; add universities here |
| `public/fx.mjs` | Card tilt, button colour, petals and other small effects |
| `public/board.mjs` | Handwriting on slides and the notes board |
| `public/review.mjs` | "My notes" of a course and the PDF download |
| `public/files.mjs` | Reads PDF, PPTX and photos |
| `public/sample.mjs` | The sample course |
| `public/img/` | Sprites, UU and the logo (one coloured layer, one lettering layer) |
| `server/ai.mjs` | All AI prompts and calls; change the model here only |
| `server/index.mjs` | The server |
| `server/store.mjs` | Saves to Supabase or to a local file |
| `server/auth.mjs` | Password hashing |
| `supabase/schema.sql` | The database table |

`npm test` runs the tests. `npm run reports` lists reported content.

## Before real users

- **Login:** people can set a login name and password under "Me" to use several devices. There is no email on file, so a forgotten password cannot be reset.
- **Database:** the server keeps all data in memory and writes changes to Supabase. This suits a trial with a few dozen people and exactly one server.
- **Privacy:** PDF files stay on the uploader's device, but the slide text is stored on the server and sent to the AI service you choose. You need a privacy notice.
- **Slides and handwriting:** ink and notes are synced to the account. PDF files stay in the browser where they were uploaded; on another device, choose the same file once.
- **HTTPS:** required on the public web.
- **Scanned PDFs:** slides without a text layer cannot be read yet.

## Third-party components

PDF.js (Apache 2.0), fflate (MIT), three.js (MIT), and the fonts Fredoka, Nunito and Chiron GoRound TC (OFL 1.1). Licences are in `public/vendor/`; see [ASSETS.md](ASSETS.md) for every source.

## The copy on GitHub Pages

https://chu-jia.github.io/UniUU/ serves the same pages as the Render site and uses the same server for accounts, notes and AI. It is the content of `public/`, copied to the `UniUU` folder of the `chu-jia.github.io` repository. After changing anything in `public/`, copy it there again.
