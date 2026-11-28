# Business Plan Creator (preview)

A preview of the website for a tool that drafts business plans from templates.
The user picks a plan, answers the questions, sees the plan with their answers
filled in, and downloads it as a Word document (or prints / saves it as a PDF).
An AI chat assistant can pick the plan and fill it in.

Users sign up and sign in with an email and password. Each plan they start is a
document saved to their account in SQLite; answers and the chat autosave.
Every generated plan is a draft for the user to review.

This repository contains only the website. The plan templates are bundled as
JSON in `src/data/templates/`.

## Getting started

Requires Node.js 24+ (the database uses the built-in `node:sqlite`).

```bash
npm install
npm run dev        # http://localhost:3000
```

To use the AI chat, create a `.env.local` file next to `package.json`:

```
OPENAI_API_KEY=sk-...
```

Everything except the chat works without a key.

Other commands:

```bash
npm test           # unit tests (Vitest)
npm run lint
npm run build      # production build
npx tsc --noEmit   # type check (run after a build)
```

## Deploy to Render

`render.yaml` describes the service. In Render, choose **New > Blueprint**,
pick this repository, paste your OpenAI key when asked (or leave it blank), and
click **Apply**. The site appears at `https://<name>.onrender.com`.

`SECURE_COOKIES=true` (set in `render.yaml`) marks the sign-in cookie as
HTTPS-only. Leave it unset when running on plain-HTTP localhost.

## How it works

| Path | Role |
|---|---|
| `src/data/templates/` | The plan templates (JSON) |
| `src/lib/templates.ts` | Loads the bundled template dataset |
| `src/lib/fill.ts` | Leaf/blank keys, and `toRuns`: template text + answers → styled runs |
| `src/lib/fields.ts` | Lists every `[...]` blank in a template as labelled form fields |
| `src/lib/docx.ts` | Builds the Word document from the same runs |
| `src/components/PlanEditor.tsx` | Form + live preview, AI chat, autosave, download, print |
| `src/app/page.tsx` | Dashboard: the user's documents and new-plan cards |
| `src/app/docs/[id]/page.tsx` | Edits one document (owner only) |
| `src/app/documents.ts` | `startDocument` / `deleteDocumentAction` server actions |
| `src/app/api/docs/[id]/route.ts` | `PUT`: autosave of a document's answers and chat |
| `src/lib/documents.ts` | Documents table queries, scoped to the user |
| `src/lib/db.ts` | SQLite database (`DB_PATH`, default `.data/business-plan.db`) and users |
| `src/lib/auth.ts` | scrypt password hashing and session tokens |
| `src/lib/login.ts` | Sign-up / sign-in form parsing and the session cookie name |
| `src/lib/session.ts` | `getCurrentUser()` from the session cookie |
| `src/app/actions.ts` | `signUp` / `signIn` / `signOut` server actions |
| `src/app/login/page.tsx`, `src/app/signup/page.tsx` | Sign-in and sign-up screens |
| `src/proxy.ts` | Redirects to `/login` when there is no session cookie |
| `src/app/api/health/route.ts` | `GET /api/health`, used by the Docker health check |

Each blank is addressed as `<leaf key>#<n>`, where the leaf key follows the
dataset's addressing scheme (block id, then list item ids, `r<row>c<col>` for
table cells, `a<n>` for prompt answers or `l<n>` for quote lines) and `n` is
the placeholder's position in the text. An editable leaf with no placeholder
(an empty cell or answer area) is a single blank, `#0`.

Unfilled blanks keep their `[hint]` text in the preview and download, highlighted
so the user can see what is left.
