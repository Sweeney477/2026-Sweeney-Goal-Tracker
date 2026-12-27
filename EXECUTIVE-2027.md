# Executive GoalTracker — execution plan

## Goal
Make strategic progress visible and turn weekly reflection into decisions, not another habit dashboard. Retain the premium editorial UI and existing measured-goal workflow. Do not prefill personal goals or copy private work information into the public source repository.

## Research to product
- [Doerr / OKR cycle](https://www.whatmatters.com/resources/a-typical-okr-cycle): quarterly objectives, a small active portfolio, measurable key results; weekly check-ins without arbitrary grading.
- [Locke & Latham](https://pubmed.ncbi.nlm.nih.gov/12237980/) and [Harkin et al.](https://pubmed.ncbi.nlm.nih.gov/26479070/): specific goals, recorded progress and feedback. Reuse measured goal logs, distinguish missing readings from zero.
- [Gollwitzer & Sheeran](https://www.sciencedirect.com/science/article/abs/pii/S0065260106380021): an if–then plan for obstacles.
- [Amabile & Kramer](https://www.library.hbs.edu/working-knowledge/how-small-wins-unleash-creativity): record meaningful wins.
- [CCL](https://www.ccl.org/articles/leading-effectively-articles/70-20-10-rule/): stretch assignments, feedback and learning; evidence journal.
- [Porter & Nohria](https://hbr.org/2018/07/how-ceos-manage-time): compare real time allocations against chosen priorities.

## Implementation sequence / acceptance
1. Quarterly scorecard: five optional pillars, recommend no more than three active objectives; link new quarter-bounded measured goals as key results. Actual progress and separate qualitative confidence; no inferred percentage from time elapsed. Paused and closed objectives remain visible.
2. Weekly reflection: persisted account-specific period records across devices, wins, blockers, next actions, if–then plan, feedback and planned vs actual time. Monthly/quarterly review use the same validated record structure. Preserve local legacy notes and offer explicit import into the selected week.
3. Evidence journal: dated outcomes, impact, source reference and lessons; private to the signed-in account, editable/removable, exported. Do not store confidential employer materials.
4. Coaching: transparent deterministic prompts based on scorecard and review state; optional model-assisted coaching with explicit consent, verified sources, output validation, and no automatic changes. Defer external model claims until tested.
5. Release: additive migration only; no production rows copied to testing. Verify auth/RLS with two sample accounts, data persistence, export, responsive actual browser views, migration dry run, production deploy only after gates pass. Maintain rollback path and resume checkpoint.

Current branch starts from production 97215663. No live changes until staged verification.

## Implementation checkpoint — Dec 27
- Quarterly scorecard is integrated with the existing `goals` and daily readings. Each new result is quarter-bounded with immutable dates/measurement in the editor, numerical progress based on actual values, and separate self-reported confidence. New or past goals are not imported automatically. Current active objective actions appear on Today; paused objectives do not compete for daily priorities.
- Weekly, monthly and quarterly reviews store distinct account-scoped records with optimistic revision checks, past commitments, optional recovery/feedback/time inputs and explicit one-device legacy import. Time alignment shows the recorded share, not a forecast. Leadership evidence journal supports creating, editing and removing records; export includes the three new tables.
- Deterministic coaching prompts work without an AI provider. Optional AI suggestions require a user click and send only anonymized percentages and flags. No titles, notes, user identifiers, or raw readings are sent; no automatic changes. The no-key fallback was browser-tested; a real model response was not exercised. The existing deployment configuration controls whether the model feature is available.
- All 12 unit tests passed, TypeScript and production Next build passed; lint has only existing warnings. The final additive migration was applied to a disposable Supabase database based on an exported production schema only. Real Auth/Data API with two fictional accounts verified owner writes, RLS, anonymous denial, cross-owner FK denial, quarter date bounds, no duplicate reading, review period/time constraints, legacy goal preservation.
- Real production-build browser QA (390×844, 1440×1000, normal service workers) verified sign-in, Q1 planning before start, objective edits, weekly/monthly/quarterly saves, 50% time audit, account sync, stale edit rejection, portfolio create/edit, export and another account isolation; no page errors or overflow. A separate local-only Jan 4 test copy verified Today log and same-day replacement, actual key result progress 50% → 75%, locked dates and metrics, previous commitments, review sync, and paused-goal filtering. The simulated date patch is NOT in this branch. No production user data copied or changed during QA.
- Next: protected Vercel preview build for the exact tested commit, dry-run linked migration, production release after successful verification, record release SHA and deployment ID here. Existing data remains intact.

## Production release — Dec 27
- Code release `63ce31e5d29af22db979ddb3471d4cecff16746c`; preview `dpl_7jQGXSCZ8AktYdSBGB847QUvZkiV` READY; main fast-forwarded from `97215663a443bc64a743b662c64ee27c5c3d1391` after the exact single-migration dry run. Production migration `20261227061727_executive_operating_system.sql` applied successfully; schema-only verification showed all three new tables with RLS enabled. Previous data preserved. A local fictional account-delete test also verified cascade cleanup.
- Production deployment `dpl_ES9kYzASa1TVLAXrzaQRBgmXVHAR` READY, target production; `https://www.justbeingsweeney.com/goal` and `https://2026-sweeney-goal-tracker.vercel.app/goal` confirmed matching sign-in assets. Scorecard, review and portfolio correctly redirect unauthenticated users to login; coach endpoint denies unauthenticated requests. Actual data workflows verified entirely against disposable local Auth/PostgREST only; no production account impersonated, no real goals created.
- The previous production deployment `dpl_AiAcQpsamsjwakKLU1ZQytxM7sBP` remains the rollback candidate. Migration is additive; rollback of application code need not remove the new tables. Original local checkout left unchanged. Local test servers and isolated stack shut down; temporary test credential files removed.
- First use: add up to three Q1 objectives, with 1–3 measurable results each; use Today for next actions and readings, the weekly review for adjustments, and the evidence journal for wins. Optional AI provider call still requires configured API access and was not tested against a real model. No personal data was inserted during this release.
