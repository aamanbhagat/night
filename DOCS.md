# night

`night` is a local-first personal study desk. It runs on this machine, keeps study data in the browser, and mirrors that data to a local file so the desk and the MCP server can share it.

The visual system follows [Blackhole Academy](https://blackholeacademy.com/): paper `#f4f1e8`, ink `#161512`, muted `#655f58`, soft `#ebe6d8`, card `#fbf9f3`, accent `#ff4d1a`, monospace type, 1.5px borders, hard offset shadows, and square corners.

## What it is for

The desk covers maths, physics, chemistry, biology, python, rust, machine learning, and programming. A subject holds chapters. A chapter holds typed items: topics, notes, formulas, links, flashcards, quizzes, problems, and files.

The point of the desk is recall, not a tick. After a lesson you can explain it, dump what you remember, teach it in plain words, answer an exam question, log what stuck, and rate the topic solid, shaky, or guessed.

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js desk on port 5173 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 5173 |
| `npm run mcp` | MCP server on stdio |
| `npm run mcp:http` | MCP server on `http://127.0.0.1:5174/mcp` |

Duck, Feynman, and exam checks need a model key. Copy `.env.example` to `.env` and set `XAI_API_KEY`. Restart the desk after adding the key. The rest of the desk works without it.

## Pages

| Path | Page |
| --- | --- |
| `/` | Home: subjects, progress, next open topic, accuracy, mistakes |
| `/today` | Today's study session |
| `/s/:id` | Subject |
| `/s/:id/c/:id` | Chapter |
| `/item/:id` | Topic or item |
| `/practice` | Accuracy, review, quizzes |
| `/practice/review` | Due flashcards |
| `/practice/quiz/:scope` | Mixed or scoped quiz |
| `/practice/exam/:chapterId` | Timed chapter exam |
| `/plan` | Timetable |
| `/revise` | Spaced revision queue |
| `/duck` and `/duck/:itemId` | Rubber-duck check |
| `/timer` | Pomodoro timer |
| `/play` | Code playground |
| `/search` | Search |
| `/backup` | Export, import, and lesson import |
| `/generate` | Shelf generator |

Old `#/` links rewrite to these paths.

## Study flow

1. Open a subject, then a chapter, then a topic.
2. Read the lesson. Use the lesson map to jump to a section.
3. Work the problems at the end. Solutions stay hidden until you reveal them.
4. Use the shelf under the lesson: cards, quiz, and problem.
5. Test yourself on the same page with duck, blurt, Feynman, exam, or stuck.
6. Rate the topic guessed, shaky, or solid.

A solid rating marks the topic done. Shaky and guessed topics come back through revision.

### Lesson map

Topic and note pages build a contents panel from the lesson headings.

- The panel is titled **Lesson map**, or **Lesson ka naqsha** in Hinglish.
- `h2` sections are numbered. `h3` rows sit under the section above them.
- Lesson problems are the last group, including each problem.
- Click the header to fold or open the map. The choice is kept for the tab in `sessionStorage` as `night-toc`.
- A folded map stays at the top of the window and shows the section you are reading.
- On a narrow screen, choosing a heading folds the map so the lesson stays in view.

### Problems

A lesson can end with a `## Problems` section. The desk splits that section out of the reading text and shows each problem with a hidden worked solution. **Reveal solution** becomes **Hide solution** after the answer is open.

Generated lessons are asked for 5 to 10 problems, mixed from easy to super hard, each with a full solution.

## Languages

The top bar switches **English** and **Hinglish**. The choice is stored in `localStorage` as `night-lang`.

Hinglish means Roman-script Hindi mixed with English technical terms. The switch changes menus, buttons, study prompts, and the lesson when a paired version exists.

Paired items share a `pairKey` and carry `lang` of `en` or `hi`. An item with no language stays visible in both. If Hinglish is selected and no paired lesson exists, the page says so and keeps the saved lesson.

## Home and progress

Home shows subject cards, overall progress, the next open topic, quiz accuracy, solid / shaky / guessed counts, today's plan, and recent mistakes.

Subject and chapter lists can be filtered by typing. Progress is computed from chapters and items, not from a separate score.

## Practice

- Flashcard review uses spaced repetition.
- Quizzes can be multiple choice or short answer.
- A chapter exam is timed and marked on the chapter page route `/practice/exam/:chapterId`.
- The revision queue brings back topics that are due. Solid topics return later. Shaky and guessed topics return the same day.
- Mistakes stay on the desk until they are resolved.

## Study methods

These sit on the topic page after the lesson, and duck also has its own page.

| Method | What you do | Needs a key |
| --- | --- | --- |
| Duck | Explain the topic as if teaching it | Yes |
| Blurt | Write everything you remember, then compare | No |
| Feynman | Explain it in plain words | Yes |
| Exam | Answer one generated question | Yes |
| Stuck | Save the point that stopped you | No |

The checker marks the answer, names errors and gaps, and says what to do next. It follows the language switch.

## Timetable, timer, and today

`/plan` is the week timetable. Today is marked in orange. Due revision can be placed into free gaps.

`/timer` is a Pomodoro timer. Focus and break lengths can be changed. Study sessions feed the streak and today's minutes.

`/today` gathers the current session so you can start from one page.

## Playground

`/play` runs JavaScript and Python in the browser. Rust stays an editor. Python can take stdin. Cmd/Ctrl+Enter runs the code.

## Search and backup

Search looks across the desk.

Backup exports a JSON bundle named `night-backup-YYYY-MM-DD.json`. The current export version is 3 and includes subjects, chapters, items, files, marks, mistakes, topic reviews, and duck sessions. Import accepts versions 1, 2, and 3 and replaces the local desk.

The backup page can also import an English or Hinglish markdown lesson, or a shelf JSON file, onto a named subject and topic. The chapter is created if it is missing.

## Generate

`/generate` writes a shelf for one topic: a note, flashcards, a quiz, a problem, and study prompts.

The writing brief asks for teaching from first principles, in-depth coverage of the topic and its section, and 5 to 10 mixed problems with full solutions. The same rules live in `src/writing.ts`.

If `XAI_API_KEY` is set, `/api/generate` can write the shelf. If the key is missing, the page returns the brief so the shelf can be written elsewhere and saved through MCP.

A saved shelf lands on the desk. The open site picks it up without a manual refresh.

## Data

The browser stores the desk in IndexedDB database `night-study`, version 4.

Stores: subjects, chapters, items, reviews, sessions, plan, files, stats, meta, marks, mistakes, topicReviews, and ducks.

The Next.js app syncs that bundle to `data/desk.json`:

- `GET /api/desk` reads the file
- `PUT /api/desk` writes it
- `GET /api/desk/revision` returns the revision
- `GET /api/desk/events` streams changes

Local edits push after a short debounce. An open tab listens for desk events and also checks the revision about once a second. If you are typing, the live redraw waits until the field loses focus.

`data/*.json` is gitignored. The study contents stay on this machine unless you export a backup.

On boot the desk seeds the default subjects if the subject store is empty, repairs the syllabus indexes, and removes leftover demo data.

## Syllabus indexes

Each subject index is a markdown outline in `src/indexes/` and `public/indexes/`. Import turns those outlines into chapters and topic items. Opening an index topic shows the generated lesson when one has been saved onto that topic.

## MCP

The MCP server is `mcp/server.ts`, named `night-desk`. Start it from the project directory so it can find `data/desk.json`.

```bash
npm run mcp:http
```

Health: [http://127.0.0.1:5174/health](http://127.0.0.1:5174/health) returns `{"ok":true,"name":"night-desk"}`.

Claude Desktop and Gemini CLI can run the stdio server. Sample configs are `mcp/claude-desktop.json` and `mcp/gemini-settings.json`. ChatGPT needs a public HTTPS URL or a secure tunnel to the HTTP endpoint. Notes for that are in `mcp/chatgpt-connector.json`.

The server tells connected models to save both English and Hinglish onto the desk and not to paste the lesson into the chat.

### Tools

| Tool | Job |
| --- | --- |
| `desk_overview` | Subjects, items, due cards, mistakes, plan |
| `list_subjects` | List subjects |
| `list_chapters` | List chapters |
| `list_items` | List or search items |
| `get_item` | Read one item |
| `create_subject` | Add a subject |
| `create_chapter` | Add a chapter |
| `create_item` | Add an item |
| `update_item` | Change an item |
| `delete_item` | Delete an item |
| `delete_chapter` | Delete a chapter |
| `add_plan_block` | Add a timetable block |
| `list_plan` | Read the timetable |
| `add_mistake` | Record a mistake |
| `list_mistakes` | Read mistakes |
| `content_brief` | Return the writing brief |
| `generate_content` | Generate a shelf and save it |
| `save_generated_shelf` | Save a written shelf |
| `export_desk` | Export the desk bundle |
| `import_desk` | Import a desk bundle |
| `project_status` | Project status |
| `list_project_files` | List project files |
| `read_project_file` | Read a project file |
| `write_project_file` | Write a project file |

File tools refuse paths outside the project and block `.env`, `node_modules`, `.git`, `.next`, and `data`.

`save_generated_shelf` writes the lesson onto the matching index topic and upserts paired English and Hinglish items by `pairKey`. Saving the same shelf again updates those items.

## Keyboard

Shortcuts are ignored while you are typing in a field.

| Key | Action |
| --- | --- |
| `f` | Focus mode |
| `t` | Start or pause the timer |
| `s` | Mark the open topic solid |
| `r` | Reveal a hidden solution |
| `n` | Open the next topic in the chapter |

Focus mode hides the nav, footer, margin quotes, and the edit block.

## Margin quotes

On a wide window, the empty side margins show a vertical quote rail. The left rail moves up and the right rail moves down. Hovering a rail pauses it. **pause lines** at the bottom left stops both rails so a line can be read.

The quote bank is `src/quotes.ts`. The rails are mounted by `src/margin-quotes.ts`.

## Design

- Page width is at most 1040px.
- Type is `ui-monospace`.
- Buttons and fields use a 1.5px ink border. Primary actions use the orange fill and a hard ink shadow.
- Custom dropdowns replace native selects.
- The favicon is a paper square with an orange mark and an ink shadow.

## Project layout

```
app/                 Next.js shell, icons, and API routes
app/api/desk/        Desk read, write, revision, and live events
app/api/duck/        Answer checks
app/api/generate/    Shelf generation
src/                 Desk UI, storage, sync, and study logic
src/views/           Page renderers
src/indexes/         Syllabus outlines
mcp/                 MCP server and client configs
public/              Static icons and index copies
data/desk.json       Local desk mirror, not committed
scripts/verify.mjs   Browser check script
```

Important source files:

| File | Role |
| --- | --- |
| `src/main.ts` | Boot, routing, clicks, shortcuts |
| `src/db.ts` | IndexedDB |
| `src/sync.ts` | Browser and file sync |
| `src/server/desk-store.ts` | Locked writes to `data/desk.json` |
| `src/views/item.ts` | Topic page |
| `src/toc.ts` | Lesson map |
| `src/markdown.ts` | Markdown, math, heading ids |
| `src/lesson-problems.ts` | Split problems and hide solutions |
| `src/i18n.ts` | English and Hinglish strings |
| `src/writing.ts` | Lesson writing rules |
| `mcp/server.ts` | MCP tools |
| `mcp/generate.ts` | Shelf generation briefs |

## API

| Route | Role |
| --- | --- |
| `GET /api/desk` | Read the desk bundle |
| `PUT /api/desk` | Save the desk bundle |
| `GET /api/desk/revision` | Current revision |
| `GET /api/desk/events` | Live desk events |
| `GET /api/duck/status` | Whether the checker key is set |
| `POST /api/duck` | Mark duck, Feynman, or exam answers, or make an exam question |
| `POST /api/generate` | Generate or return a shelf brief |

Desk routes are dynamic and send `Cache-Control: no-store`.

A desk write is rejected with 409 when the revision does not match. It is also rejected when the stored desk has at least 1000 items and the incoming bundle has fewer than 80% of them.

## What stays off GitHub

These stay local:

- `node_modules/`
- `.next/` and `dist/`
- `.env`
- `data/*.json`

Clone the repo, run `npm install` and `npm run dev`, then import a backup if you want the previous desk contents on that machine.
