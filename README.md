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

## Put it online (Render)

1. Sign in to [Render](https://render.com) with GitHub, choose New → Blueprint and pick the `UniUU` repository. Settings are read from `render.yaml`.
2. Render asks for `GEMINI_API_KEY`. Paste the key there, or leave it empty to run the sample course and built-in answers only.
3. After a few minutes you get an `https://….onrender.com` address. Every push to GitHub updates the site.

The free plan sleeps after 15 minutes without visitors, and **accounts, courses, posts and ratings are lost when it sleeps or restarts**. Use it for demos. To keep data, change `plan` to `starter` in `render.yaml` and enable the `DATA_DIR` and `disk` sections.

## What works today

| Area | Features |
|---|---|
| Understand | Explanations and answers cite slide pages; photo questions give a hint before the solution; any point can become a story with a list of key points |
| Write | Draw on the slides or on a notes board beside them with a stylus, finger or mouse: pen, highlighter, eraser, undo, one page of notes per slide. Saved on this device only |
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

`npm test` runs the tests. `npm run reports` lists reported content.

## Before real users

- **Login:** people only enter a nickname and the account lives in the browser, so it cannot be recovered on another device.
- **Database:** data sits in `data/db.json`, which suits a trial with a few dozen people. More users need a real database.
- **Privacy:** PDF files stay on the uploader's device, but the slide text is stored on the server and sent to the AI service you choose. You need a privacy notice.
- **Slides and handwriting:** PDF files, ink and typed notes are stored in the browser of one device. Clearing browser data deletes them, so download the PDF of a course to keep a copy. Syncing between devices needs a login first.
- **HTTPS:** required on the public web.
- **Scanned PDFs:** slides without a text layer cannot be read yet.

## Third-party components

PDF.js (Apache 2.0), fflate (MIT), three.js (MIT), and the fonts Fredoka, Nunito and Chiron GoRound TC (OFL 1.1). Licences are in `public/vendor/`; see [ASSETS.md](ASSETS.md) for every source.
