# Chess Trainer - Project Spec v3

> This is the source of truth. Build the current stage only. Do not build ahead.

## 1. Who this is for

One user: PinguinChess123 (chess.com). Rapid ~950, peak 980, climbing fast.
Not a general chess app. Every decision resolves toward this player's measured gaps.

From 432 of his games (335 rapid), December 2026:

| Fact | Value |
|---|---|
| Rapid rating | 948, peak 980 (Dec 24) |
| Last two months | +406 (534 to 948) |
| As White | 68% - As Black 45% |
| Caro-Kann when White plays e5 | 36% over 25 games |
| Caro-Kann when White doesn't | 50% over 22 games |
| As Black vs 1.d4 | 42% over 19 games |
| As White vs 1...e5 | 60% over 102 games |
| As White vs 1...e6 French | 14% over 7 games |
| Puzzle rating | 1349, ~400 above playing strength |
| Lost on time | ~5%. Not a problem. |
| Checkmated in Advance losses | 8 of 13 |

Two facts shape the content:

1. He is consistent, not scattered. 3...c5 in 20 of 25 Advance games; 1...d5 in 19 of 19 against 1.d4. The problem is never which move - it is that he has no plan for the middlegame that follows.
2. His tactics exceed his play by ~400 points. Generic puzzles train a strength. All tactical content comes from his own lost games.

## 2. Measured playing style

From 173 rapid games at 700+ rating. This drove the opening choices.

| Measure | Result | Read |
|---|---|---|
| Queens stay on | 63.6% (44g) | Better with attacking potential |
| Queens off early | 54.3% (129g) | ~9 points worse |
| Games 25-40 moves | 63.0% | Strongest zone |
| Games 40+ moves | 50.0% | Fades in long grinds |
| Sharp positions | 60.2% (88g) | Handles chaos fine |
| Wins by checkmate | 38 of 98 | Genuine attacker |
| Never castles | 51 of 173 (30%) | Real structural problem |
| Median castling move | 10 | Late |

He is an attacker who fades in endgames. Caveat: the queens-on figure is correlational.

Known tension: the Caro-Kann and Slav are solid, queens-off openings that play against his attacking strength. Kept anyway - they're sound and he knows them. A deliberate trade.

## 3. What the app is

Three loops:
1. Drill - spaced repetition over opening positions.
2. Fix - tactics mined from his own losses, plus the castling habit.
3. Measure - fetch real chess.com games, detect where he left prep, report it.

Loop 3 is why this exists instead of Chessable. If loop 3 gets cut, cancel the project.

## 4. Non-goals

- Not an engine. No evaluation in the app. Stored lines only. The Stage 5 script may use an engine to find mistakes.
- Not a puzzle app. No Lichess puzzle import.
- No accounts, login, or multiplayer.
- Not native. Web, must work in mobile Safari.
- No opening encyclopedia.

## 5. Core architecture principle

The engine is general. The content is data.

Adding opening #2, #3, #4 must mean adding a JSON file - never touching engine code. If a stage requires engine changes to add an opening, stop and refactor.

## 6. Experience design - a requirement, not polish

### Session shape
- 3 minutes or less. 10-15 positions. Defined end.
- Never an infinite queue. "12 due today" beats "practice".
- Opens straight to the first position. No splash, no menu.

### Offline-first - non-negotiable
Works in a car with no signal. PWA, service worker, content cached, progress in localStorage reconciled later. Installable to the home screen.

### Physical design
- One-handed. Board in the lower two-thirds, inside thumb reach. Nothing interactive in the top corners.
- Board as large as the viewport allows.
- Drag AND tap-to-move. Tap-tap is better one-handed.
- Haptics on answer: short tick right, double buzz wrong.

### Feel
- Dark by default, faintly tinted to match the board. Wood: background #110F0D, surfaces #1A1714. Blue marble: background #0C0F13, surfaces #14191F.
- Accent only: #6EE7A0 correct, #F2626B wrong.
- Two board themes, switched on the end-of-session card and remembered: Wood (#C4A570 light, #7E5835 dark, default) and Blue marble (#C3D3DA light, #6B8FA6 dark).
- Pieces snap with a ~150ms spring.
- Correct: board edge pulses green, next position slides in. NO MODAL.
- Wrong: brief shake, correct move animates, why text appears.
- No confetti, no emoji, no sound. Respect prefers-reduced-motion.

### Motivation
- Streak, prominent.
- The number that matters on the home screen: his real Advance win rate from actual games, with the target. 36% -> 50%.
- Never shame. A miss is just scheduled sooner.

## 7. Data model

Repertoire files live at content/repertoire/<slug>.json

- nodes is FLAT, keyed by fen. Not a tree. Transpositions resolve free.
- Each node: fen, play (correct move), why (shown after answering), replies (White move -> resulting FEN).
- reachedBy lists move sequences that enter the opening.
- Every node needs a why.
- plan: what to aim for after the opening. Shown on the end-of-session card.
- Depth 8-10 plies.

Progress: localStorage key trainer.progress.v1
Leitner boxes 1-5, intervals [0,1,3,7,21] days. Miss -> box 1.

Mined mistakes: content/mistakes.json, generated by the Stage 5 script, never hand-written.

## 8. Build stages

| # | Stage | Done when |
|---|---|---|
| 1 | Board drills one position | Loads on his phone |
| 2 | Loads repertoire JSON | He plays the line start to finish |
| 3 | Leitner repetition | Misses resurface sooner |
| 4 | Feedback loop - fetch games, find divergence | Names a real divergence |
| 5 | Mistake mining script | 20+ positions from his losses |
| 6 | PWA, offline | Works in airplane mode |
| 7 | Visual polish | Feels good on the fiftieth use |

Stage 4 before any polish.

## 9. Content roadmap - four openings

Add the next one as soon as it has sourced moves. It does not wait for the previous one.

1. Caro-Kann Advance (Black) - fixes 36%. Already his line.
2. Slav Defense (Black vs 1.d4) - fixes 42%. Chosen for transfer: same c6+d5 skeleton as the Caro-Kann.
3. Italian, deepened (White) - protects 60-69%. 102 of 162 White games. Highest-value White work.
4. French Advance 3.e5 (White) - fixes 14%. It is the Caro-Kann Advance structure with colours reversed, so he learns one pawn structure from both sides. In that structure White is the attacker, which matches his style.

Also: a castling module. He fails to castle in 30% of games against 24 checkmate losses. Drill positions from his own games where castling was available and he played something else.

### Where moves come from
DO NOT GENERATE OPENING THEORY. Models produce convincing fabricated lines. Every move comes from the Lichess opening explorer, a database, or a published course. If a line is unknown, stop and ask.

## 10. Tech

| Concern | Decision |
|---|---|
| Platform | Web, mobile Safari first |
| Framework | Svelte or vanilla. NOT React |
| Board | chessground |
| Rules | chess.js |
| Storage | localStorage |
| Offline | Service worker, cache-first |
| Build | Vite |
| Tests | Vitest on drill logic + divergence detector. Not UI |

No backend.

## 11. Rules for Claude Code

1. One stage per session. Finish, verify, commit.
2. Make it run before making it good.
3. No features outside this spec. Propose, don't add.
4. Never invent opening moves. Stop and ask.
5. Commit per stage, stage number in the message.
6. If adding an opening needs engine changes, stop - the architecture broke.
7. Prefer deleting code over adding configuration.

## 12. Definition of success

Not "it's finished." This:

> By March, the Caro-Kann Advance win rate has moved from 36% toward 50%, the Slav has replaced an unprepared 42%, and the app can show the games that prove both.

A beautiful app where that number hasn't moved is a failed project.
