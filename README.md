# The Spectrum

A daily ordering game with a private challenge studio. Requires Node.js 18 or later. No dependencies or build step are needed.

## Run

```sh
node server.js
```

Open http://localhost:3000. Run `node --test` to check the game rules, authentication, challenge scheduling, persistence, and leaderboard. `npm.cmd start` and `npm.cmd test` also work on Windows when PowerShell blocks `npm.ps1`.

## Play

The introduction, daily game, leaderboard and creator page form one continuous document in a high-contrast night theme. Wheel input blends into smooth scrolling across the whole public page. A pinned gallery, two sculptural chapter transitions, background contours, typography and panel details respond throughout the journey. Navigation links jump directly to each functional section; keyboard and touch scrolling also work. The puzzle board stays aligned while dragging. Reduced-motion preferences remove the decorative chapter transitions and turn off movement and scroll interpolation. The admin studio retains its own normal scrolling.

The header centres the logo between the navigation groups. Use the **Dark mode** switch at the top to choose a high-contrast light or dark palette. The choice is remembered in this browser and applied before the page paints. Public panels and card details assemble as they enter view; focused forms keep their position. The studio retains its separate appearance.

The chapter transitions open eight nested boxes in sequence: their lids lift, the boxes spread into depth, and the layers settle into a grid or two-column composition. Scroll backwards to fold them together again. Content panels emerge from stacked frames. These effects use scroll position rather than looping timers and are removed with reduced motion.

Public sections also bank and roll as sheets while scrolling, with full turns for the decorative box clusters and independent rotations for artwork, badges and symbols. The header stays anchored. Navigation links smoothly open the matching section upright and fully assembled; manual page scrolling restores the animated journey. Clicking a control or typing in a field preserves that upright layout. A section holds its current pose while a card is dragged or a field is focused, keeping the controls steady during use. Reduced motion removes the sheet rolls and decorative rotations.

Arrange eight cards along a horizontal scale. Dragged cards follow your pointer while neighbouring cards shift into place; the board pans when you drag near its edges. Escape cancels a drag. You can also tap two cards to swap them, or focus a card and use the arrow keys. Narrow screens keep the same horizontal scale with sideways scrolling. Five accepted guesses end in a solve or a final reveal. The three sequential hints reveal the category, name the scale, and lock the end cards.

27 November 2026 is Daily #1. The number increases by one at each UTC midnight; existing progress is retained.

The score starts at 1,000, subtracts 20 per position of error on the final guess, 100 per additional guess, and 75 per hint, with a floor of zero. Every completed daily game appears once on that day's leaderboard, including unsolved completions. Players can choose a public nickname. Equal scores favour a solve and then the earlier completion. This version identifies guests by their browser cookie; it does not create player accounts.

The creator page is available at `/creators` and from the public navigation. It lists Toby Wolfe and `feedback@spectrum.co.uk`, with a private feedback form for ideas, bugs and daily challenge comments. The form does not send email; it saves submissions to the studio inbox.

## Admin studio

Click **this is it** in the bottom-left corner to open the login page. The requested admin credentials have been configured on this machine. The password is stored as a salted scrypt hash, never shipped in browser code. An authenticated server session is required for every dashboard and challenge request; sessions expire after eight hours, and logging out revokes the session.

The studio shows starts, active games, completions, solves, failures, solve rate, average score, guess distribution, hint usage and recent finishers. Filter by UTC date; metrics refresh every 30 seconds.

Use **Feedback** to read submissions, filter by status, and mark messages as read or resolved. New feedback is counted in the tab, and records survive server restarts. The studio retains normal document scrolling and does not load the public editorial styles or scroll animations.

Use **Create a challenge** to enter a date, category, scale name, unit and eight cards. Each card needs a unique label and numeric value; display values and fun facts are optional. The answer is sorted automatically from lowest to highest. Saved challenges can be edited in **Challenge library** until play begins. A challenge is frozen when the first player loads it, protecting in-progress games. Dates roll over globally at 00:00 UTC. Days without a scheduled challenge use one of the three example puzzles.

## Local data

The server atomically saves games, challenge schedules, leaderboard records, feedback and admin sessions in `.local/database.json`. Admin credentials are in `.local/admin.json`. Both are outside the public asset directory and excluded from Git. Keep the `.local` directory when restarting or moving this installation, and back it up to retain the data. Browser storage keeps only the current card order; the server owns accepted attempts, hint use, answers and scores.

Run one server process per data directory. Public hosting needs a persistent disk and HTTPS; set `COOKIE_SECURE=true` when serving over HTTPS. The app currently runs locally and has not been deployed. Example puzzle values are illustrative and should be checked and sourced before publication.
