# The Spectrum (Gradient): GitHub Issue Backlog

> **Import note:** This workspace is not connected to a Git repository, `gh` is unavailable, and no owner/repository was specified. I could not search for duplicates or create GitHub labels, milestones, or issues. The IDs below are local cross-reference keys; replace them with GitHub issue numbers when importing. This is a proposed backlog, not a claim that the issues already exist.

## Repository setup metadata

Create these labels if missing: `frontend`, `backend`, `content`, `admin-tool`, `design`, `a11y`, `analytics`, `infra`, `docs`, `bug`, `P0`, `P1`, `P2`.

Create these milestones if missing: `MVP`, `v1`, `v1.5`, `v2`.

Estimates use `S` = 0.5-1 day, `M` = 1-2 days, and `L` = 2-3 days. Each epic checklist links to its child issue section below.

---

## Epic: Core gameplay (MVP)

**Context:** Deliver the complete daily puzzle loop, from loading a puzzle through scoring and reveal, while keeping unsolved answers server-side.

Acceptance criteria:

- [ ] The player can start, arrange, submit, and finish a daily puzzle.
- [ ] The answer is not exposed before a solve or the final permitted attempt.
- [ ] Refreshing does not lose an in-progress game.
- [ ] Feedback, scoring, and reveal behavior are covered by tests.

Child issues:

- [ ] [CG-01: Define puzzle data model and JSON schema](#cg-01-define-puzzle-data-model-and-json-schema)
- [ ] [CG-02: Resolve UTC policy and serve daily puzzle](#cg-02-resolve-utc-policy-and-serve-daily-puzzle)
- [ ] [CG-03: Validate submissions without leaking answers](#cg-03-validate-submissions-without-leaking-answers)
- [ ] [CG-04: Build the eight-card drag-and-drop board](#cg-04-build-the-eight-card-drag-and-drop-board)
- [ ] [CG-05: Add tap-to-swap and keyboard reordering](#cg-05-add-tap-to-swap-and-keyboard-reordering)
- [ ] [CG-06: Implement position feedback and unit tests](#cg-06-implement-position-feedback-and-unit-tests)
- [ ] [CG-07: Enforce five attempts and game-over state](#cg-07-enforce-five-attempts-and-game-over-state)
- [ ] [CG-08: Calculate score from error, attempts, and hints](#cg-08-calculate-score-from-error-attempts-and-hints)
- [ ] [CG-09: Reveal the axis, values, and fun facts](#cg-09-reveal-the-axis-values-and-fun-facts)
- [ ] [CG-10: Persist an in-progress game locally](#cg-10-persist-an-in-progress-game-locally)

**Labels:** `frontend`, `backend`, `P0`  
**Milestone:** `MVP`

---

### CG-01 Define puzzle data model and JSON schema

**Context:** Gameplay, authoring, validation, and reveal all depend on one stable puzzle contract. A schema also catches incomplete content before publication.

Acceptance criteria:

- [ ] Schema defines axis, unit, direction, difficulty, hints, fun facts, and exactly eight items.
- [ ] Each item supports label, optional image, numeric value, display value, and source URL.
- [ ] Valid and invalid fixture puzzles are checked by automated tests.

**Technical notes:** Use the repo's chosen schema validator; distinguish numeric sort value from display text and keep answer values out of public responses.

**Dependencies:** None.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `content`, `P0`  
**Milestone:** `MVP`

---

### CG-02 Resolve UTC policy and serve daily puzzle

**Context:** Every player must receive the same daily puzzle, and clients need an unambiguous puzzle date for state and streaks. The UTC-versus-local reset is a product decision that must be recorded before release.

Acceptance criteria:

- [ ] A documented reset policy determines the puzzle date for every request.
- [ ] Endpoint returns public puzzle data and the canonical puzzle date, not answer values.
- [ ] Tests cover the reset boundary, timezone offsets, and missing puzzle data.

**Technical notes:** Prefer one global 00:00 UTC reset; compute the date server-side and return it rather than trusting device time. Cache by canonical date.

**Dependencies:** `CG-01`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `P0`  
**Milestone:** `MVP`

---

### CG-03 Validate submissions without leaking answers

**Context:** Players need authoritative position feedback without receiving unsolved values. A server-owned answer boundary also reduces tampering.

Acceptance criteria:

- [ ] Submission accepts a complete ordering of the eight item IDs and rejects duplicates or omissions.
- [ ] Response contains only permitted feedback and remaining attempts before solve or final attempt.
- [ ] True values and axis details are returned only after solve or final attempt.
- [ ] Automated tests assert secret fields never appear in pre-reveal responses.

**Technical notes:** Keep answer-bearing fields server-side; validate puzzle date and request shape and return consistent errors for malformed input.

**Dependencies:** `CG-01`, `CG-02`.  
**Estimate:** L (2-3d)  
**Labels:** `backend`, `P0`  
**Milestone:** `MVP`

---

### CG-04 Build the eight-card drag-and-drop board

**Context:** Ordering cards is the central interaction and must clearly represent eight items and eight ranked slots.

Acceptance criteria:

- [ ] Board renders eight distinct cards and eight ordered positions.
- [ ] Pointer users can reorder cards and see the resulting order before submission.
- [ ] Submission is disabled until all slots contain one card.
- [ ] Layout remains usable at supported mobile and desktop widths.

**Technical notes:** Use a maintained drag-and-drop library compatible with the selected framework; do not make drag the only interaction.

**Dependencies:** `CG-01`.  
**Estimate:** L (2-3d)  
**Labels:** `frontend`, `design`, `P0`  
**Milestone:** `MVP`

---

### CG-05 Add tap-to-swap and keyboard reordering

**Context:** Dragging is not reliable for every touch, motor, or keyboard user. Equivalent reorder controls make the core task operable without a pointer drag.

Acceptance criteria:

- [ ] Touch users can select two cards or slots and swap their positions.
- [ ] Keyboard users can focus a card, move it, and confirm its position without a pointer.
- [ ] Focus remains visible and the final order is announced or otherwise perceivable.
- [ ] Tests cover swaps, boundaries, and keyboard cancellation or confirmation.

**Technical notes:** Reuse the board's canonical ordering state; announce reorder results and prevent moving beyond the first and last slot.

**Dependencies:** `CG-04`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `a11y`, `P0`  
**Milestone:** `MVP`

---

### CG-06 Implement position feedback and unit tests

**Context:** Players need consistent feedback after each guess. The exact-slot and one-slot-away rules are deterministic and should be tested independently of the UI.

Acceptance criteria:

- [ ] Correct slot maps to exact feedback; distance one maps to near feedback; all other distances map to other feedback.
- [ ] Feedback is calculated for all eight cards from the submitted and answer positions.
- [ ] Unit tests cover first/last positions, distance one, and larger distances.

**Technical notes:** Implement a pure function over positions; expose semantic feedback states so presentation does not depend on color values.

**Dependencies:** `CG-01`, `CG-03`.  
**Estimate:** S (0.5-1d)  
**Labels:** `backend`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### CG-07 Enforce five attempts and game-over state

**Context:** The daily challenge is limited to five submissions. Attempt state must remain consistent across the client and validation endpoint.

Acceptance criteria:

- [ ] A player can submit at most five guesses for a puzzle date.
- [ ] A correct guess ends play as a win; the fifth incorrect guess ends play as a loss.
- [ ] Further submissions are rejected after either terminal state.
- [ ] Tests cover attempts 1-5, solve on the final attempt, and post-game submission.

**Technical notes:** Treat the server as authoritative for accepted submissions; persist client presentation state without allowing refresh to reset the limit.

**Dependencies:** `CG-03`, `CG-10`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### CG-08 Calculate score from error, attempts, and hints

**Context:** Players need a comparable result that rewards accurate ordering and accounts for attempts and hint use. The exact weights are an open product decision.

Acceptance criteria:

- [ ] A documented scoring function uses positional error, attempt count, and hint penalty.
- [ ] Identical game outcomes always produce identical scores.
- [ ] Tests cover perfect ordering, increasing error, additional attempts, and hint penalties.

**Technical notes:** Keep scoring as a pure function and version the formula if scores will be persisted; agree on weights before implementation.

**Dependencies:** `CG-06`, `CG-07`, `HI-05`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### CG-09 Reveal the axis, values, and fun facts

**Context:** After a solve or final attempt, the game should explain the hidden scale and make the answer satisfying and verifiable.

Acceptance criteria:

- [ ] Reveal shows axis name, unit, direction, sorted cards, and true values.
- [ ] Each available fun fact is associated with its card and rendered after reveal.
- [ ] Reveal is available after a win or the fifth failed attempt, but not earlier.
- [ ] Tests cover both terminal outcomes and missing optional fun facts.

**Technical notes:** Reuse the server's authorized reveal response; format values using display values while retaining numeric sort order.

**Dependencies:** `CG-03`, `CG-07`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `P0`  
**Milestone:** `MVP`

---

### CG-10 Persist an in-progress game locally

**Context:** Refreshes and accidental tab closures should not erase a player's current puzzle state. Local persistence is also the MVP guest identity boundary.

Acceptance criteria:

- [ ] Refresh restores the current puzzle date, ordering, accepted attempts, and hint use.
- [ ] State from another puzzle date is not applied to today's game.
- [ ] Invalid, stale, or unavailable storage falls back to a safe new state.
- [ ] Tests cover serialize/restore, date rollover, and corrupted storage.

**Technical notes:** Store versioned, non-secret state in browser storage; never treat client state as authoritative for answer validation or attempt enforcement.

**Dependencies:** `CG-02`, `CG-07`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `P0`  
**Milestone:** `MVP`

---

## Epic: Hints (MVP)

**Context:** Hints offer a controlled path to reduce uncertainty while remaining limited and reflected in scoring.

Acceptance criteria:

- [ ] Players can use up to three distinct hints per puzzle.
- [ ] Hints are revealed in order: category, axis name, then lock lowest and highest cards.
- [ ] Hint usage is reflected in the score and survives refresh.

Child issues:

- [ ] [HI-01: Add hint controls and enforce the three-hint limit](#hi-01-add-hint-controls-and-enforce-the-three-hint-limit)
- [ ] [HI-02: Reveal the axis category as Hint 1](#hi-02-reveal-the-axis-category-as-hint-1)
- [ ] [HI-03: Reveal the axis name as Hint 2](#hi-03-reveal-the-axis-name-as-hint-2)
- [ ] [HI-04: Lock the lowest and highest cards as Hint 3](#hi-04-lock-the-lowest-and-highest-cards-as-hint-3)
- [ ] [HI-05: Apply hint penalties to the score](#hi-05-apply-hint-penalties-to-the-score)

**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `MVP`

---

### HI-01 Add hint controls and enforce the three-hint limit

**Context:** Players need a clear way to use hints, understand remaining availability, and avoid using the same hint more than once.

Acceptance criteria:

- [ ] UI displays the three hints in the prescribed order and their available/used state.
- [ ] A used hint cannot be used again; no more than three hints can be consumed.
- [ ] Hint usage is restored after refresh and resets for a new puzzle date.

**Technical notes:** Keep hint state in the shared game model and local persistence; disable unavailable hints and announce state changes accessibly.

**Dependencies:** `CG-10`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `P1`  
**Milestone:** `MVP`

---

### HI-02 Reveal the axis category as Hint 1

**Context:** A broad category narrows possible scales without revealing the exact axis. It should be available before the more revealing hints.

Acceptance criteria:

- [ ] First hint reveals the puzzle's authored axis category.
- [ ] Category is not exposed before the hint is used or game is revealed.
- [ ] Tests verify the hint response and ordering in the hint sequence.

**Technical notes:** Store category in validated puzzle metadata and return only the category for this hint.

**Dependencies:** `CG-01`, `HI-01`.  
**Estimate:** S (0.5-1d)  
**Labels:** `backend`, `frontend`, `content`, `P1`  
**Milestone:** `MVP`

---

### HI-03 Reveal the axis name as Hint 2

**Context:** The second hint gives a stronger clue while preserving the true values until reveal.

Acceptance criteria:

- [ ] Second hint reveals the axis name and not item values.
- [ ] It cannot be used before Hint 1 or more than once.
- [ ] Tests verify hint order and ensure values remain hidden.

**Technical notes:** Reuse the authorized hint endpoint or response contract; keep hint use state server-authoritative where available.

**Dependencies:** `CG-03`, `HI-01`, `HI-02`.  
**Estimate:** S (0.5-1d)  
**Labels:** `backend`, `frontend`, `P1`  
**Milestone:** `MVP`

---

### HI-04 Lock the lowest and highest cards as Hint 3

**Context:** Locking the extremes gives a concrete ordering aid while leaving the six middle positions to solve.

Acceptance criteria:

- [ ] Third hint identifies and fixes the cards with minimum and maximum true values.
- [ ] Locked cards cannot be moved from their correct end slots.
- [ ] Tests cover ties being rejected by puzzle validation and locked-card interaction.

**Technical notes:** Derive extremes from server-held numeric values; do not send values or extrema positions before this hint is authorized.

**Dependencies:** `CG-01`, `CG-03`, `CG-04`, `HI-01`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `frontend`, `P1`  
**Milestone:** `MVP`

---

### HI-05 Apply hint penalties to the score

**Context:** Using hints should carry a predictable cost and be included in the final score, so players can understand the tradeoff.

Acceptance criteria:

- [ ] Scoring subtracts the documented penalty for each hint used.
- [ ] Penalty is bounded and cannot produce an invalid score.
- [ ] Tests cover zero, one, and three hints and score boundaries.

**Technical notes:** Agree on penalty weights with `CG-08`; store the count, not a client-calculated penalty.

**Dependencies:** `CG-08`, `HI-01`.  
**Estimate:** S (0.5-1d)  
**Labels:** `backend`, `frontend`, `P1`  
**Milestone:** `MVP`

---

## Epic: Sharing, stats, and retention (MVP)

**Context:** Let players share results without spoilers, understand their performance, and return for daily play.

Acceptance criteria:

- [ ] Share output omits the answer and supports copy and native sharing where available.
- [ ] Local stats, streaks, archive, and initial achievements have defined behavior.
- [ ] Archive play does not change daily streaks.

Child issues:

- [ ] [SH-01: Generate a spoiler-free emoji result](#sh-01-generate-a-spoiler-free-emoji-result)
- [ ] [SH-02: Add copy and native share actions](#sh-02-add-copy-and-native-share-actions)
- [ ] [SH-03: Record local performance statistics](#sh-03-record-local-performance-statistics)
- [ ] [SH-04: Track streaks and a weekly freeze token](#sh-04-track-streaks-and-a-weekly-freeze-token)
- [ ] [SH-05: Browse archived puzzles without changing streaks](#sh-05-browse-archived-puzzles-without-changing-streaks)
- [ ] [SH-06: Award the first five achievements](#sh-06-award-the-first-five-achievements)

**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `MVP`

---

### SH-01 Generate a spoiler-free emoji result

**Context:** A compact share string communicates the outcome without revealing the axis, item order, or true values.

Acceptance criteria:

- [ ] String includes puzzle date, attempt outcome, and per-card feedback emojis only.
- [ ] String contains no axis name, answer values, or item ordering.
- [ ] Unit tests assert required content and absence of spoiler fields for win and loss.

**Technical notes:** Generate from finalized feedback states and a versioned format; provide a text fallback if emoji rendering differs by platform.

**Dependencies:** `CG-06`, `CG-07`, `CG-09`.  
**Estimate:** S (0.5-1d)  
**Labels:** `frontend`, `P1`  
**Milestone:** `MVP`

---

### SH-02 Add copy and native share actions

**Context:** Players need to share their result from both desktop and mobile without manually selecting text.

Acceptance criteria:

- [ ] Copy action writes the spoiler-free string and provides success/failure feedback.
- [ ] Native share is used when supported and falls back to copy otherwise.
- [ ] Share payload contains no answer data.

**Technical notes:** Feature-detect the Web Share API and clipboard permissions; test rejection and unavailable API paths.

**Dependencies:** `SH-01`.  
**Estimate:** S (0.5-1d)  
**Labels:** `frontend`, `P1`  
**Milestone:** `MVP`

---

### SH-03 Record local performance statistics

**Context:** Players need a private, account-free summary of wins and play patterns for the MVP.

Acceptance criteria:

- [ ] Stats show win rate, guess distribution, and average attempts.
- [ ] Values update once per completed puzzle and survive refresh.
- [ ] Tests cover no games, wins, losses, and repeated completion without double counting.

**Technical notes:** Use versioned local storage and derive aggregates from completed-game records where feasible; define treatment of abandoned games.

**Dependencies:** `CG-07`, `CG-10`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `P1`  
**Milestone:** `MVP`

---

### SH-04 Track streaks and a weekly freeze token

**Context:** A streak encourages daily return while one weekly freeze prevents a single missed day from erasing progress.

Acceptance criteria:

- [ ] Streak increments on a completed daily puzzle and handles consecutive puzzle dates.
- [ ] At most one freeze token is available per defined week and it protects at most one missed day.
- [ ] Archive play and duplicate completion do not extend or corrupt the streak.
- [ ] Tests cover timezone boundary policy, missed days, and token replenishment.

**Technical notes:** Use canonical puzzle dates from `CG-02`; specify week boundary and whether a win is required before implementation.

**Dependencies:** `CG-02`, `CG-07`, `CG-10`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `MVP`

---

### SH-05 Browse archived puzzles without changing streaks

**Context:** Players need a way to catch up on past puzzles while keeping daily competition and streak rules fair.

Acceptance criteria:

- [ ] Archive lists available past puzzle dates and opens a selected puzzle.
- [ ] Archive attempts do not count toward today's streak or daily stats.
- [ ] Unpublished future puzzles are never listed or returned.
- [ ] Tests cover date boundaries and archive isolation.

**Technical notes:** Use an explicit archive mode and keep its state separate from today's daily-game record; consider archive availability policy.

**Dependencies:** `CG-02`, `CG-03`, `CG-07`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `MVP`

---

### SH-06 Award the first five achievements

**Context:** Small milestones give players feedback for meaningful play without requiring account creation.

Acceptance criteria:

- [ ] Five documented achievements have deterministic unlock conditions.
- [ ] Each achievement unlocks once and remains visible after refresh.
- [ ] Tests cover unlock, non-unlock, and duplicate event handling.

**Technical notes:** Start with first solve, solve streak, no-hint solve, perfect score, and archive completion; keep achievement rules data-driven.

**Dependencies:** `SH-03`, `SH-04`, `SH-05`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `P1`  
**Milestone:** `MVP`

---

## Epic: Accounts and sync (v1)

**Context:** Allow players to keep their history when moving from guest play to a signed-in, multi-device experience.

Acceptance criteria:

- [ ] Players can authenticate with email magic link and one selected social provider.
- [ ] Guest stats can be migrated without loss or double counting.
- [ ] Stats and streaks converge across a player's devices.

Child issues:

- [ ] [AC-01: Add magic-link and social sign-in](#ac-01-add-magic-link-and-social-sign-in)
- [ ] [AC-02: Migrate guest stats into a new account](#ac-02-migrate-guest-stats-into-a-new-account)
- [ ] [AC-03: Sync stats and streaks across devices](#ac-03-sync-stats-and-streaks-across-devices)

**Labels:** `frontend`, `backend`, `infra`, `P1`  
**Milestone:** `v1`

---

### AC-01 Add magic-link and social sign-in

**Context:** Optional accounts make cross-device continuity possible without requiring sign-in for first play.

Acceptance criteria:

- [ ] Email magic-link sign-in and one selected social provider work in staging.
- [ ] Expired, reused, and invalid links fail safely with useful user feedback.
- [ ] Sign-out and account deletion behavior are documented and tested.

**Technical notes:** Use a maintained identity provider; choose the social provider, session lifetime, and account deletion flow before implementation. Never store provider secrets in the client.

**Dependencies:** `IR-02`.  
**Estimate:** L (2-3d)  
**Labels:** `frontend`, `backend`, `infra`, `P1`  
**Milestone:** `v1`

---

### AC-02 Migrate guest stats into a new account

**Context:** Players should not lose locally accumulated stats when they decide to register.

Acceptance criteria:

- [ ] Sign-in offers to merge guest records into the authenticated account.
- [ ] Repeating migration does not duplicate games, streaks, or achievements.
- [ ] Conflicts have a documented deterministic resolution and tested outcomes.

**Technical notes:** Use stable puzzle-date identifiers and an idempotent server merge; preserve local state until server confirmation.

**Dependencies:** `AC-01`, `SH-03`, `SH-04`, `SH-06`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `v1`

---

### AC-03 Sync stats and streaks across devices

**Context:** Signed-in players expect their progress and streak to be consistent on every device.

Acceptance criteria:

- [ ] Completed games, stats, achievements, and streak state load on a second device.
- [ ] Concurrent updates resolve deterministically without duplicate completions.
- [ ] Offline changes reconcile after connectivity returns or show a recoverable conflict.

**Technical notes:** Define canonical server records keyed by account and puzzle date; make writes idempotent and avoid treating device clocks as authoritative.

**Dependencies:** `AC-01`, `AC-02`.  
**Estimate:** L (2-3d)  
**Labels:** `frontend`, `backend`, `P1`  
**Milestone:** `v1`

---

## Epic: Admin and content pipeline (MVP)

**Context:** Provide a reliable workflow for authoring, reviewing, scheduling, and maintaining a launch-ready daily puzzle buffer.

Acceptance criteria:

- [ ] Editors can author, preview, validate, review, and schedule puzzles.
- [ ] Publication rules prevent invalid, duplicate, or unapproved puzzles from going live.
- [ ] At least 30 launch puzzles are prepared across at least eight axis categories.

Child issues:

- [ ] [AD-01: Build a puzzle editor with live preview](#ad-01-build-a-puzzle-editor-with-live-preview)
- [ ] [AD-02: Validate distinct values and minimum spacing](#ad-02-validate-distinct-values-and-minimum-spacing)
- [ ] [AD-03: Validate sources, giveaways, and repetition](#ad-03-validate-sources-giveaways-and-repetition)
- [ ] [AD-04: Implement the puzzle review workflow](#ad-04-implement-the-puzzle-review-workflow)
- [ ] [AD-05: Schedule approved puzzles in a calendar](#ad-05-schedule-approved-puzzles-in-a-calendar)
- [ ] [AD-06: Alert editors when the approved buffer is low](#ad-06-alert-editors-when-the-approved-buffer-is-low)
- [ ] [AD-07: Prepare launch content batch 1](#ad-07-prepare-launch-content-batch-1)
- [ ] [AD-08: Prepare launch content batch 2](#ad-08-prepare-launch-content-batch-2)
- [ ] [AD-09: Prepare launch content batch 3](#ad-09-prepare-launch-content-batch-3)

**Labels:** `admin-tool`, `backend`, `content`, `P0`  
**Milestone:** `MVP`

---

### AD-01 Build a puzzle editor with live preview

**Context:** Content editors need to create complete puzzles and catch confusing wording before review.

Acceptance criteria:

- [ ] Authorized editors can create and edit all schema fields and eight items.
- [ ] Preview renders cards, hints, axis, values, and fun facts as players will see them at reveal.
- [ ] Invalid drafts show field-specific errors and cannot be submitted for review.

**Technical notes:** Reuse the canonical schema and player components where practical; autosave drafts safely and avoid exposing unpublished answers publicly.

**Dependencies:** `CG-01`, `IR-02`.  
**Estimate:** L (2-3d)  
**Labels:** `admin-tool`, `frontend`, `content`, `P0`  
**Milestone:** `MVP`

---

### AD-02 Validate distinct values and minimum spacing

**Context:** Repeated or overly close values can make ordering ambiguous or arbitrary.

Acceptance criteria:

- [ ] Validation requires exactly eight distinct numeric values.
- [ ] Configured axis-specific minimum gap is enforced and reported with item context.
- [ ] Boundary, decimal, and invalid-number cases are covered by tests.

**Technical notes:** Store thresholds with axis metadata or a documented default; compare normalized numeric values, not display strings.

**Dependencies:** `CG-01`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `admin-tool`, `content`, `P0`  
**Milestone:** `MVP`

---

### AD-03 Validate sources, giveaways, and repetition

**Context:** Editorial quality requires attributable facts, meaningful ordering, and varied axes and categories.

Acceptance criteria:

- [ ] Every item has a valid source URL and no puzzle has more than two giveaway items.
- [ ] Scheduler rejects an axis used in the prior 30 days.
- [ ] Scheduler rejects a category that would appear three days in a row.
- [ ] Tests cover the exact 30-day and consecutive-category boundaries.

**Technical notes:** Define axis/category identity and publication timezone; validate at scheduling and again at publish to avoid race conditions.

**Dependencies:** `CG-01`, `AD-04`, `AD-05`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `admin-tool`, `content`, `P0`  
**Milestone:** `MVP`

---

### AD-04 Implement the puzzle review workflow

**Context:** A controlled editorial lifecycle prevents unreviewed content from being scheduled or served.

Acceptance criteria:

- [ ] Puzzle states support Draft, Review, Approved, Scheduled, and Published.
- [ ] Allowed state transitions and required roles are enforced and audited.
- [ ] Only Approved content can be Scheduled and only Scheduled content can be Published.

**Technical notes:** Model transitions explicitly and enforce permissions server-side; define how rejected changes return to Draft.

**Dependencies:** `AD-01`, `AD-02`, `AD-03`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `admin-tool`, `content`, `P0`  
**Milestone:** `MVP`

---

### AD-05 Schedule approved puzzles in a calendar

**Context:** Editors need visibility into upcoming puzzle dates and must avoid collisions or invalid publication states.

Acceptance criteria:

- [ ] Calendar shows scheduled puzzle date, title, category, and status.
- [ ] Only approved puzzles can be assigned a date, with one puzzle per date.
- [ ] Rescheduling checks repetition rules and records the change.

**Technical notes:** Use canonical puzzle dates from `CG-02`; distinguish date-only values from timestamps and handle concurrent edits.

**Dependencies:** `CG-02`, `AD-03`, `AD-04`.  
**Estimate:** M (1-2d)  
**Labels:** `admin-tool`, `frontend`, `backend`, `P0`  
**Milestone:** `MVP`

---

### AD-06 Alert editors when the approved buffer is low

**Context:** A short content buffer risks publishing incomplete or rushed puzzles.

Acceptance criteria:

- [ ] System counts approved, unscheduled puzzles available for future dates.
- [ ] An alert is raised when the buffer is below 14 days of scheduled coverage.
- [ ] Alert state clears when the buffer recovers and does not spam on every check.

**Technical notes:** Define whether the threshold uses approved inventory or scheduled coverage; expose alert in admin UI and log transitions.

**Dependencies:** `AD-04`, `AD-05`.  
**Estimate:** S (0.5-1d)  
**Labels:** `admin-tool`, `backend`, `P1`  
**Milestone:** `MVP`

---

### AD-07 Prepare launch content batch 1

**Context:** The launch needs a reserve of polished puzzles that satisfy the shared schema and editorial rules.

Acceptance criteria:

- [ ] Ten reviewed puzzles pass schema, source, value-gap, giveaway, and repetition validation.
- [ ] Batch contributes to coverage of at least eight distinct launch categories.
- [ ] Each fact and source is independently checked and recorded in the content system.

**Technical notes:** Coordinate category allocation across all three batches; use only sources with clear attribution and record image rights if images are included.

**Dependencies:** `CG-01`, `AD-01`, `AD-02`, `AD-03`, `AD-04`.  
**Estimate:** M (2-3d)  
**Labels:** `content`, `P0`  
**Milestone:** `MVP`

---

### AD-08 Prepare launch content batch 2

**Context:** A second set of launch puzzles builds the schedule buffer and category variety.

Acceptance criteria:

- [ ] Ten reviewed puzzles pass all content and schema validation.
- [ ] Batch categories complement batch 1 toward at least eight distinct categories overall.
- [ ] Each fact and source is independently checked and recorded in the content system.

**Technical notes:** Avoid duplicate axes and repeated item sets across batches; coordinate intended schedule dates with the calendar.

**Dependencies:** `AD-01`, `AD-02`, `AD-03`, `AD-04`, `AD-05`, `AD-07`.  
**Estimate:** M (2-3d)  
**Labels:** `content`, `P0`  
**Milestone:** `MVP`

---

### AD-09 Prepare launch content batch 3

**Context:** The third set completes the 30-puzzle launch reserve and gives the team room to maintain the daily cadence.

Acceptance criteria:

- [ ] Ten reviewed puzzles pass all content and schema validation.
- [ ] The full launch set contains at least 30 puzzles across at least eight categories.
- [ ] Full-set scheduling passes axis and category repetition checks.

**Technical notes:** Validate all 30 puzzles together against chronology; complete gaps in category coverage rather than duplicating popular categories.

**Dependencies:** `AD-01`, `AD-02`, `AD-03`, `AD-04`, `AD-05`, `AD-07`, `AD-08`.  
**Estimate:** M (2-3d)  
**Labels:** `content`, `P0`  
**Milestone:** `MVP`

---

## Epic: Design, UX, and accessibility (MVP)

**Context:** Make the puzzle understandable, operable, and visually coherent across devices and accessibility needs.

Acceptance criteria:

- [ ] Core design tokens and components support light and dark themes.
- [ ] Feedback is not communicated by color alone.
- [ ] Keyboard, screen-reader, and mobile interaction paths are usable.

Child issues:

- [ ] [DX-01: Define the design system and themes](#dx-01-define-the-design-system-and-themes)
- [ ] [DX-02: Make feedback color-blind safe](#dx-02-make-feedback-color-blind-safe)
- [ ] [DX-03: Announce controls and feedback to screen readers](#dx-03-announce-controls-and-feedback-to-screen-readers)
- [ ] [DX-04: Build a responsive layout with 44px touch targets](#dx-04-build-a-responsive-layout-with-44px-touch-targets)
- [ ] [DX-05: Animate reveal and render the Spectrum gradient bar](#dx-05-animate-reveal-and-render-the-spectrum-gradient-bar)
- [ ] [DX-06: Add an accessible How to Play onboarding modal](#dx-06-add-an-accessible-how-to-play-onboarding-modal)

**Labels:** `design`, `frontend`, `a11y`, `P0`  
**Milestone:** `MVP`

---

### DX-01 Define the design system and themes

**Context:** Shared tokens and components keep the game, reveal, and admin surfaces consistent and allow theming without duplicated styling.

Acceptance criteria:

- [ ] Documented color, typography, spacing, and card tokens are implemented.
- [ ] Light and dark themes meet contrast requirements for text and controls.
- [ ] Card component supports default, selected, locked, and feedback states.

**Technical notes:** Follow the chosen framework's theming conventions; validate contrast for states and do not encode state using hue alone.

**Dependencies:** None.  
**Estimate:** M (1-2d)  
**Labels:** `design`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### DX-02 Make feedback color-blind safe

**Context:** Green, yellow, and grey feedback must remain distinguishable for players with color-vision differences and in monochrome contexts.

Acceptance criteria:

- [ ] Exact, near, and other states use distinguishable colors that meet contrast targets.
- [ ] Each state also has a distinct icon, pattern, or text label.
- [ ] Feedback remains understandable in grayscale and forced-color modes.

**Technical notes:** Pair color with semantic state and iconography; test palette choices using contrast and color-vision simulation tools.

**Dependencies:** `CG-06`, `DX-01`.  
**Estimate:** S (0.5-1d)  
**Labels:** `design`, `frontend`, `a11y`, `P0`  
**Milestone:** `MVP`

---

### DX-03 Announce controls and feedback to screen readers

**Context:** Players using assistive technology need to understand card positions, available actions, and feedback after submission.

Acceptance criteria:

- [ ] Cards and slots have meaningful accessible names and position descriptions.
- [ ] Submission feedback and hint changes are announced through a polite live region.
- [ ] Keyboard reordering and locked-card state are communicated without relying on color.
- [ ] Manual screen-reader checks cover the main game loop.

**Technical notes:** Use semantic buttons and restrained `aria-live` updates; avoid announcing the entire board on every state change.

**Dependencies:** `CG-05`, `CG-06`, `HI-01`, `DX-02`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `a11y`, `P0`  
**Milestone:** `MVP`

---

### DX-04 Build a responsive layout with 44px touch targets

**Context:** Players should be able to solve the puzzle comfortably on small touch screens as well as desktop browsers.

Acceptance criteria:

- [ ] Gameplay is usable at narrow mobile, tablet, and desktop viewport sizes.
- [ ] Interactive touch targets are at least 44 by 44 CSS pixels.
- [ ] Cards, controls, and text do not overlap or require unintended horizontal scrolling.

**Technical notes:** Test real responsive breakpoints with eight cards and feedback states; preserve stable card sizing as labels wrap.

**Dependencies:** `CG-04`, `CG-05`, `DX-01`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `design`, `a11y`, `P0`  
**Milestone:** `MVP`

---

### DX-05 Animate reveal and render the Spectrum gradient bar

**Context:** The reveal should make the hidden scale tangible and provide a clear visual payoff without obscuring information.

Acceptance criteria:

- [ ] Reveal presents cards in true sorted order along a labeled gradient bar.
- [ ] Animation respects reduced-motion preferences and can be understood without motion.
- [ ] Values and labels remain readable at mobile and desktop widths.

**Technical notes:** Keep animation short and non-blocking; ensure the gradient is supplemental to labels and numeric values.

**Dependencies:** `CG-09`, `DX-01`, `DX-04`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `design`, `a11y`, `P1`  
**Milestone:** `MVP`

---

### DX-06 Add an accessible How to Play onboarding modal

**Context:** First-time players need a concise explanation of ordering, feedback, attempts, and hints before starting.

Acceptance criteria:

- [ ] First visit can open a How to Play modal with rules and a clear dismissal action.
- [ ] Modal is keyboard operable, focus-managed, and announced by screen readers.
- [ ] Players can reopen it later; dismissal preference persists without blocking gameplay.

**Technical notes:** Respect reduced motion and avoid showing the modal on every visit; keep instructions aligned with implemented game rules.

**Dependencies:** `CG-07`, `HI-01`, `DX-01`, `DX-03`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `design`, `a11y`, `P1`  
**Milestone:** `MVP`

---

## Epic: Analytics and quality (MVP)

**Context:** Measure whether puzzles are playable at intended difficulty and detect production failures without collecting unnecessary personal data.

Acceptance criteria:

- [ ] Core gameplay events are defined and instrumented.
- [ ] Editors can inspect per-puzzle solve and hint outcomes.
- [ ] Difficulty recalibration and error monitoring have documented safeguards.

Child issues:

- [ ] [AQ-01: Track the core gameplay events](#aq-01-track-the-core-gameplay-events)
- [ ] [AQ-02: Build a per-puzzle performance dashboard](#aq-02-build-a-per-puzzle-performance-dashboard)
- [ ] [AQ-03: Recalibrate difficulty from solve data](#aq-03-recalibrate-difficulty-from-solve-data)
- [ ] [AQ-04: Add error monitoring and structured logging](#aq-04-add-error-monitoring-and-structured-logging)

**Labels:** `analytics`, `backend`, `infra`, `P1`  
**Milestone:** `MVP`

---

### AQ-01 Track the core gameplay events

**Context:** Event data is needed to understand starts, submissions, hint use, outcomes, and sharing across puzzles.

Acceptance criteria:

- [ ] Events cover puzzle start, submit, hint used, solve, fail, and share.
- [ ] Event properties include puzzle ID/date and relevant counts, not answer values or direct personal data.
- [ ] Tests verify event names, required properties, and that retries do not duplicate terminal events.

**Technical notes:** Document a versioned event schema; align consent behavior with `IR-07` and exclude sensitive free-text content.

**Dependencies:** `CG-02`, `CG-07`, `HI-01`, `SH-02`, `IR-07`.  
**Estimate:** M (1-2d)  
**Labels:** `analytics`, `backend`, `P1`  
**Milestone:** `MVP`

---

### AQ-02 Build a per-puzzle performance dashboard

**Context:** Editors need to compare solve rate, average attempts, and hint usage to spot confusing or miscalibrated puzzles.

Acceptance criteria:

- [ ] Authorized staff can filter and view metrics by puzzle and date range.
- [ ] Dashboard displays solve rate, average attempts, and hint usage with sample counts.
- [ ] Empty and low-volume data is clearly distinguished from zero performance.

**Technical notes:** Aggregate from events or completion records; restrict access and avoid exposing individual player histories.

**Dependencies:** `AQ-01`, `AD-04`.  
**Estimate:** M (1-2d)  
**Labels:** `analytics`, `admin-tool`, `backend`, `P1`  
**Milestone:** `MVP`

---

### AQ-03 Recalibrate difficulty from solve data

**Context:** Real player outcomes can reveal when an authored difficulty label does not match observed play.

Acceptance criteria:

- [ ] A scheduled job produces documented difficulty recommendations from solve data.
- [ ] Minimum sample thresholds prevent unstable recommendations for low-volume puzzles.
- [ ] Job output is review-only and never changes published content automatically.
- [ ] Tests cover sparse data and score boundaries.

**Technical notes:** Define the difficulty metric and cadence with content editors; version the model and keep a human approval step.

**Dependencies:** `AQ-01`, `AQ-02`.  
**Estimate:** M (1-2d)  
**Labels:** `analytics`, `backend`, `content`, `P2`  
**Milestone:** `v1`

---

### AQ-04 Add error monitoring and structured logging

**Context:** The team needs enough diagnostic detail to find and resolve production failures while protecting player privacy.

Acceptance criteria:

- [ ] Client and server errors are captured with environment and request correlation IDs.
- [ ] Logs exclude secrets, auth tokens, and answer values from unsolved puzzles.
- [ ] Alerts are configured for actionable error-rate or availability thresholds.

**Technical notes:** Select a monitoring provider, define retention and access controls, and verify redaction with automated tests.

**Dependencies:** `IR-02`.  
**Estimate:** M (1-2d)  
**Labels:** `infra`, `backend`, `P1`  
**Milestone:** `MVP`

---

## Epic: Infrastructure and release (MVP)

**Context:** Establish repeatable quality checks and safe environments, then ship a reliable, privacy-aware daily game.

Acceptance criteria:

- [ ] Pull requests run lint, unit tests, and production build checks.
- [ ] Staging and production deployments are separated and observable.
- [ ] Daily play loop, abuse protections, PWA behavior, and legal/consent requirements are addressed before launch.

Child issues:

- [ ] [IR-01: Configure CI for lint, tests, and build](#ir-01-configure-ci-for-lint-tests-and-build)
- [ ] [IR-02: Set up staging and production environments](#ir-02-set-up-staging-and-production-environments)
- [ ] [IR-03: Test the daily play loop end to end](#ir-03-test-the-daily-play-loop-end-to-end)
- [ ] [IR-04: Protect submission endpoints from abuse](#ir-04-protect-submission-endpoints-from-abuse)
- [ ] [IR-05: Make the current puzzle installable and offline-friendly](#ir-05-make-the-current-puzzle-installable-and-offline-friendly)
- [ ] [IR-06: Publish privacy policy and terms](#ir-06-publish-privacy-policy-and-terms)
- [ ] [IR-07: Implement consent and cookie handling](#ir-07-implement-consent-and-cookie-handling)

**Labels:** `infra`, `backend`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### IR-01 Configure CI for lint, tests, and build

**Context:** Automated checks catch regressions before changes reach the daily game.

Acceptance criteria:

- [ ] Pull requests run lint, unit tests, and a production build.
- [ ] Failed checks block merge according to repository branch rules.
- [ ] CI uses documented runtime versions and does not require production secrets for normal tests.

**Technical notes:** Reuse the repository's package scripts and dependency cache; keep environment-specific deployment out of this check.

**Dependencies:** None.  
**Estimate:** M (1-2d)  
**Labels:** `infra`, `P0`  
**Milestone:** `MVP`

---

### IR-02 Set up staging and production environments

**Context:** Changes need a safe place for acceptance checks before they reach players.

Acceptance criteria:

- [ ] Staging and production have separate configuration and data boundaries.
- [ ] Deployment process and rollback steps are documented and tested.
- [ ] Secrets are managed outside source control and health checks verify deployments.

**Technical notes:** Select hosting and database providers; use least-privilege credentials and prevent staging from serving production puzzle state.

**Dependencies:** `IR-01`.  
**Estimate:** L (2-3d)  
**Labels:** `infra`, `backend`, `P0`  
**Milestone:** `MVP`

---

### IR-03 Test the daily play loop end to end

**Context:** Unit tests cannot guarantee that puzzle delivery, interaction, submission, and reveal work together in a browser.

Acceptance criteria:

- [ ] E2E test starts a daily puzzle, orders cards, submits, and reaches a terminal reveal.
- [ ] Test covers at least one failed attempt and one successful game path.
- [ ] Test is stable in CI and uses controlled puzzle fixtures.

**Technical notes:** Use the project's browser automation framework; assert answer values are absent before terminal reveal.

**Dependencies:** `CG-02`, `CG-03`, `CG-04`, `CG-07`, `CG-09`, `IR-01`.  
**Estimate:** M (1-2d)  
**Labels:** `infra`, `frontend`, `P0`  
**Milestone:** `MVP`

---

### IR-04 Protect submission endpoints from abuse

**Context:** Public submit endpoints can be spammed or probed to infer answers, so requests need limits and integrity checks.

Acceptance criteria:

- [ ] Per-client or per-session rate limits return a documented retry response.
- [ ] Server rejects malformed, repeated, out-of-order, or post-game submissions.
- [ ] Automated tests verify limits and confirm no answer-bearing data leaks through errors.

**Technical notes:** Avoid invasive fingerprinting; use defense in depth and monitor false positives. Do not rely on obfuscation as anti-cheat.

**Dependencies:** `CG-03`, `CG-07`, `IR-02`, `AQ-04`.  
**Estimate:** M (1-2d)  
**Labels:** `backend`, `infra`, `P0`  
**Milestone:** `MVP`

---

### IR-05 Make the current puzzle installable and offline-friendly

**Context:** Players should be able to install the game and continue the current puzzle during a temporary connection loss.

Acceptance criteria:

- [ ] App meets installability requirements and has valid manifest and icons.
- [ ] Previously loaded current puzzle and local progress remain available offline.
- [ ] Offline submit state is clearly indicated and safely reconciles when online.
- [ ] Cache does not expose future answers or serve stale puzzle dates as current.

**Technical notes:** Cache only public puzzle payloads and static assets; do not claim a submission succeeded until server confirmation.

**Dependencies:** `CG-02`, `CG-10`, `IR-02`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `infra`, `P1`  
**Milestone:** `MVP`

---

### IR-06 Publish privacy policy and terms

**Context:** Players need clear information about game rules, data handling, and service terms before public launch.

Acceptance criteria:

- [ ] Privacy policy describes collected events, local storage, accounts, retention, and deletion.
- [ ] Terms describe user-submitted content if that feature is enabled and explain service limitations.
- [ ] Pages are linked from the game and reviewed by an appropriate legal owner before launch.

**Technical notes:** Draft from actual provider and analytics behavior; this issue tracks publication and review, not legal advice.

**Dependencies:** `AQ-01`, `AC-01` (if accounts ship at launch), `IR-07`.  
**Estimate:** M (1-2d)  
**Labels:** `docs`, `infra`, `P0`  
**Milestone:** `MVP`

---

### IR-07 Implement consent and cookie handling

**Context:** Analytics and optional storage behavior must respect applicable consent requirements and the published privacy policy.

Acceptance criteria:

- [ ] Non-essential analytics or cookies remain disabled until required consent is granted.
- [ ] Players can change consent later and the choice is persisted appropriately.
- [ ] Consent behavior is tested for first visit, acceptance, rejection, and withdrawal.

**Technical notes:** Determine applicable jurisdictions and provider behavior before selecting a consent implementation; avoid collecting data not required by the game.

**Dependencies:** `AQ-01`, `IR-06`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `infra`, `docs`, `P0`  
**Milestone:** `MVP`

---

## Epic: Later features (v1.5 / v2)

**Context:** Defer expansion features until the daily loop is stable; each item adds a distinct product or operational capability.

Acceptance criteria:

- [ ] Weekly packs, community submissions, friend leaderboards, reminders, and image licensing are independently scoped and released behind appropriate controls.
- [ ] Later features do not weaken privacy, moderation, fairness, or core puzzle availability.

Child issues:

- [ ] [LT-01: Create themed weekly puzzle packs](#lt-01-create-themed-weekly-puzzle-packs)
- [ ] [LT-02: Moderate community puzzle submissions](#lt-02-moderate-community-puzzle-submissions)
- [ ] [LT-03: Add friend leaderboards](#lt-03-add-friend-leaderboards)
- [ ] [LT-04: Send opt-in daily reminders](#lt-04-send-opt-in-daily-reminders)
- [ ] [LT-05: Track image rights and licensing approvals](#lt-05-track-image-rights-and-licensing-approvals)

**Labels:** `frontend`, `backend`, `content`, `P2`  
**Milestone:** `v1.5` / `v2`

---

### LT-01 Create themed weekly puzzle packs

**Context:** Packs offer a curated way to play related puzzles outside the daily sequence.

Acceptance criteria:

- [ ] Editors can group approved puzzles into a named, dated pack.
- [ ] Players can browse and complete pack puzzles without changing daily streaks.
- [ ] Pack availability and completion state are tested across refreshes.

**Technical notes:** Reuse archive mode where possible; distinguish pack puzzle IDs from daily dates and avoid duplicate completion stats.

**Dependencies:** `AD-04`, `SH-05`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `content`, `P2`  
**Milestone:** `v1.5`

---

### LT-02 Moderate community puzzle submissions

**Context:** Community contributions can expand content but require review before any user-submitted puzzle reaches players.

Acceptance criteria:

- [ ] Signed-in users can submit a puzzle draft with sources and attribution.
- [ ] Submissions enter moderation and cannot be scheduled or published directly.
- [ ] Abuse reporting, rejection, and submitter feedback paths are documented and tested.

**Technical notes:** Apply schema validation, rate limits, privacy controls, and moderation permissions; do not accept unlicensed images by default.

**Dependencies:** `AC-01`, `AD-01`, `AD-04`, `IR-04`.  
**Estimate:** L (2-3d)  
**Labels:** `backend`, `admin-tool`, `content`, `P2`  
**Milestone:** `v2`

---

### LT-03 Add friend leaderboards

**Context:** Players may want a social comparison of results, but leaderboards must not reveal puzzle answers or expose private stats by default.

Acceptance criteria:

- [ ] Players can create or join a private friend group using an explicit invite flow.
- [ ] Leaderboard ranks only opted-in completed results for the same puzzle date.
- [ ] Users can leave a group and remove their displayed data.

**Technical notes:** Define ranking and tie rules; use authorization checks for every group read and avoid public profile discovery by default.

**Dependencies:** `AC-01`, `AC-03`, `SH-01`.  
**Estimate:** L (2-3d)  
**Labels:** `frontend`, `backend`, `P2`  
**Milestone:** `v2`

---

### LT-04 Send opt-in daily reminders

**Context:** Optional reminders can bring players back without sending unwanted notifications.

Acceptance criteria:

- [ ] Players can explicitly opt in, choose a local delivery time, and opt out at any time.
- [ ] No reminder is sent after opt-out or when delivery is unsupported.
- [ ] Tests cover timezone changes, duplicate scheduling, and permission denial.

**Technical notes:** Choose push or email before implementation; define retention, consent, and delivery limits, and never infer opt-in from gameplay.

**Dependencies:** `AC-01`, `IR-06`, `IR-07`.  
**Estimate:** M (1-2d)  
**Labels:** `frontend`, `backend`, `P2`  
**Milestone:** `v2`

---

### LT-05 Track image rights and licensing approvals

**Context:** Optional card images need a documented rights trail before being published or shared.

Acceptance criteria:

- [ ] Each image record can store owner/source, license, attribution, and approval status.
- [ ] Unapproved or expired-rights images cannot appear in published puzzles.
- [ ] Editors can identify puzzles needing renewal or replacement.

**Technical notes:** Default to text-only until rights are clear; retain evidence and license terms, and include third-party review where required.

**Dependencies:** `CG-01`, `AD-01`, `AD-04`.  
**Estimate:** M (1-2d)  
**Labels:** `content`, `admin-tool`, `docs`, `P2`  
**Milestone:** `v1.5`

---

## Delivery summary

### Epic counts

| Epic | Child issues | Total including epic | Milestone |
| --- | ---: | ---: | --- |
| Core gameplay | 10 | 11 | MVP |
| Hints | 5 | 6 | MVP |
| Sharing, stats, and retention | 6 | 7 | MVP |
| Accounts and sync | 3 | 4 | v1 |
| Admin and content pipeline | 9 | 10 | MVP |
| Design, UX, and accessibility | 6 | 7 | MVP |
| Analytics and quality | 4 | 5 | MVP / v1 |
| Infrastructure and release | 7 | 8 | MVP |
| Later features | 5 | 6 | v1.5 / v2 |
| **Total** | **55** | **64** | |

### Recommended MVP build order

1. Decide and document the canonical daily reset (recommend 00:00 UTC), attempt policy (five accepted submissions per puzzle date), score weights, and launch image policy.
2. Establish the data contract and delivery foundation: `CG-01`, `IR-01`, `IR-02`, `CG-02`, `AD-01`, `AD-02`, `AD-03`, `AD-04`.
3. Build the secure game loop: `CG-03`, `CG-04`, `CG-05`, `CG-06`, `CG-07`, `CG-10`; then add hints `HI-01` through `HI-05` and scoring `CG-08`.
4. Complete reveal and player-facing systems: `CG-09`, `DX-01` through `DX-06`, `SH-01` through `SH-06`.
5. Prepare schedule and launch content: `AD-05`, `AD-06`, `AD-07`, `AD-08`, `AD-09`.
6. Harden and verify release: `IR-03`, `IR-04`, `IR-05`, `IR-06`, `IR-07`, `AQ-01`, `AQ-04`; then validate with `AQ-02` operationally. Keep `AC-*` in v1 unless accounts are a launch requirement.

### Open questions and assumptions

- **Repository and duplicates:** No repository owner/name was supplied, the workspace has no `.git` checkout, and `gh` is unavailable. Existing issues, labels, and milestones were not searchable or creatable. Local IDs are placeholders; de-duplicate and replace them with GitHub issue numbers before import.
- **UTC vs local midnight:** Proposed default is a single global puzzle day rolling over at 00:00 UTC. Confirm whether the product instead wants local-midnight puzzles; that choice changes puzzle assignment, archive dates, streaks, caching, and analytics.
- **Attempt limit:** Assumed five accepted submissions per player per canonical daily puzzle, shared across refreshes/devices once accounts ship. Confirm whether malformed requests count and whether a correct guess ends the game immediately (assumed yes).
- **Text-only vs images at launch:** Recommended text-first launch. Schema supports optional images, but serve them only when licensing and attribution are recorded; resolve rights policy before enabling images broadly.
- **Scoring:** Positional error, attempt multiplier, and hint penalty are required, but weights and score range are unspecified. Define the formula and publish it before scoring implementation.
- **Hints:** Assumed one use each, in fixed order, with up to three total. Confirm whether players may skip ahead and whether Hint 3 locks cards automatically in the UI.
- **Weekly freeze:** Define week boundary, when a token is granted, and whether a freeze protects a missed day automatically or requires player activation.
- **Social provider and deployment:** Choose the social sign-in provider, hosting/database, analytics and error-monitoring providers, and target jurisdictions before account, consent, and operations work.
- **Release scope:** MVP milestone includes archive, achievements, hints, content administration, and PWA. Confirm whether any of these should move to v1 to reduce launch scope.
