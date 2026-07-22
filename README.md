# Sowaka — Performance Evaluation Tool (Take-home)

A monthly manager-feedback tool that works for client companies with
different org shapes — a deep hierarchy (Ashoka Textiles) and a flat one
(Bright Path Consulting) — under one shared login and one shared schema.

## Why this design

The center of the whole model is one field: `User.manager` — a
self-reference to another User, meaning "who reviews this person."
No fixed role enum, no separate "team" table. That one field is enough to
express:

- **Ashoka Textiles**: COO → Rohan → Priya → 6 reports (3 levels deep,
  Priya is simultaneously a manager to 6 people and a report to Rohan).
- **Bright Path Consulting**: founder → 8 reports directly (flat, 1 level).

Both shapes are read with the exact same query
(`User.find({ manager: someId })`), and adding a client with 5 levels of
hierarchy tomorrow needs zero schema changes.

HR's "who hasn't submitted feedback" question is **derived, not stored**:
anyone with a non-null `manager` is expected to receive one Feedback
document from that manager per month. There's no separate "assignment" or
"cycle" table to keep in sync with the org chart — the org chart *is* the
source of truth for what's expected.

See inline comments in `backend/models/*.js` and
`backend/utils/feedbackLogic.js` for the detailed reasoning behind each
field and query.

## Repo layout

```
backend/
  models/          Company, User, Parameter, Feedback (Mongoose schemas)
  utils/feedbackLogic.js   pure, dependency-free hierarchy + missing-feedback logic
  tests/feedbackLogic.test.js   zero-dependency test of the above, run with `npm test`
  routes/          auth, parameters, feedback (employee), hr
  middleware/auth.js   minimal email-based login (see Assumptions)
  seed/seed.js     seeds Ashoka Textiles + Bright Path Consulting exactly as briefed
frontend/          plain HTML/JS (no build step) — index (login), employee.html, hr.html
```

## Setup

Requires Node.js and a running MongoDB (local or Atlas).

```bash
cd backend
npm install
cp .env.example .env        # edit MONGO_URI if not using local default
npm test                    # runs the dependency-free logic tests
npm run seed                # wipes and re-seeds both companies
npm start                   # http://localhost:4000
```

Open `http://localhost:4000` in a browser, and log in with any seeded
email (no password, see Assumptions) — e.g.:

- `priya.sharma@ashokatextiles.example` — manager, 6 reports, 2 pending this month
- `kavita.rao@ashokatextiles.example` — HR lead → routed to the HR view
- `meera.kapoor@brightpathconsulting.example` — founder, 8 reports, 3 pending this month

Full list of seeded logins is printed by `npm run seed`.

## Assumptions

- **Auth is intentionally minimal.** Login is "look up by email, return a
  token" — no passwords. The brief's focus is the data model and org
  logic, not security; a real build would add password hashing and signed
  JWTs without touching the User/Company/Feedback schema underneath.
- **The 5 parameters are global**, not per-company, since the brief says
  they're fixed and all pilot companies "use the same app." Making them
  per-company later is a small additive change (add a `company` field to
  `Parameter`), not a redesign.
- **`Feedback.reviewer` is stored on the document itself**, not derived
  purely from `reviewee.manager` at read time. Managers can change over
  time (a promotion, a reorg), and past feedback should stay attributed to
  whoever actually gave it that month — not silently rewritten to whoever
  the person's manager happens to be today.
- **One manager per person, at a time.** The model doesn't track manager
  *history* (e.g. "Priya's manager was X until March, then Rohan"). If
  Sowaka needs "who reviewed me before my last reorg," that's a natural
  extension (a small `ManagerHistory` collection) rather than a rebuild.
- **A "missing feedback" check only looks at the current org structure.**
  If someone's manager changes mid-month, the tool checks against
  *today's* manager, not who their manager was at the start of the period.
  For a monthly-cadence tool this edge case seemed acceptable to leave for
  a v2 discussion rather than over-engineer up front.
- **HR is a boolean flag on User (`isHR`)**, scoped by company, rather than
  a separate role/permissions system — there was only one extra
  permission level in the brief (HR's compliance view), so a full RBAC
  system felt like more machinery than the problem called for.

## A note on how this was built

I didn't have a live MongoDB / npm registry available while writing this,
so I split the code so the part that's actually being evaluated — the
hierarchy and missing-feedback logic — is dependency-free and independently
tested (`backend/tests/feedbackLogic.test.js`, runs with plain `node`, no
install needed). The Express/Mongoose wiring around it follows standard,
well-worn patterns; please run `npm install && npm test && npm run seed`
before your own review to confirm everything boots cleanly end-to-end on
your machine.
