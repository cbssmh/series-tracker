# Development log

A two-person TV series tracker: a Letterboxd-like habit app for shows, installed on iPhone from the browser.

Author: [cbssmh](https://github.com/cbssmh). Collaborator: Claude (Anthropic's AI), used for implementation and review.
Product decisions were made through use and discussion.

## Principles

Purpose: help the main user keep the habit of logging what she watches.

1. Logging is easy, and can be corrected later.
2. The record comes first; everything else stays quiet.
3. In support of 1 and 2, like the iPhone's own apps, by one set of rules:
   - The same job looks and behaves the same everywhere; no shape that exists on one screen only.
   - Each colour has one role.
   - Text contrast 4.5:1, state marks 3:1, and never colour alone.
   - Posters lead: no tint or ornament on them.
   - Motion only to show what changed, at one pace.

Fixed: the other person's reactions show only after watching; no running cost; records can be exported.

## Constraints
- No running cost: Cloudflare static hosting, Supabase free tier, TMDB for show data.
- Two accounts only, public code, no keys or personal records in the repository.
- Records must always be exportable and restorable.

## Architecture
- React and TypeScript single-page app, installed to the Home Screen.
- A service worker keeps the app's own files on the phone.
- Supabase Postgres with row-level security. The database, not the app, decides what each person may see.
- One Edge Function proxies TMDB so its key never reaches the phone.
- All user data goes through one `Store` interface, with a Supabase and a sample implementation.

## Decisions
The main ones are written up in [adr/](adr/); this table keeps every one.

| Decision | Why |
| --- | --- |
| Spoiler lock enforced by row-level security | A hidden element can still be read; a row that is never sent cannot |
| Changes appear on screen before they are saved | Waiting for the network made every tap feel slow |
| One screen per show, however it is reached | Several similar screens behaved differently and confused use |
| Second viewings live in `rewatches`, `watches` keeps the first | Old data and the spoiler lock stay as they were, and the deployed app keeps working |
| Migrations only add | The app and the database are not updated at the same instant |
| Episode titles blurred until seen | A title can give away the plot |
| ~~A sent show waits on the watchlist, covered until tapped~~ Replaced by the popup below | A card on Home stayed in the way |
| A sent show is asked about once in a popup as the app opens: Watch later keeps it; No thanks, or closing it, turns it down | Waiting on the watchlist, it could go unnoticed |
| The recap ticks every show not dated to another year | Many are added without a date; unticking a few is easier |
| "Together" shows only what both watched | Hours and ratings side by side invited comparison |
| Loading goes out in two rounds | One request after another made every start and save slow |
| A failed read fails the whole load | A partly loaded screen looks like lost records |
| TMDB averages are grey and labelled, and hidden under five votes | Not to be taken for our own stars |
| An episode's average and title appear on the same tap | Rows are too narrow for both, and one tap is one rule |
| "For you" comes from TMDB's recommendations for shows rated four stars or more | No recommendation engine of our own to keep |
| Pale pink ground; mint for what I do, pink for feelings and the other person | Asked for by the main user; colours live in variables so they stay one set |
| Show screen: show things at the top, season things under the season switch, episode things in the episode | Ratings sat below the episode list and season dates hid inside an episode |
| A slightly deeper pink, a tighter poster shadow, glass on the tab bar, sheets and large posters; only the poster of the next show peeks in | Asked for by the owner; the floating pill looked forced; the next show's button looked like a stray block |
| The year's goal counts shows finished, judged at each date watched that year | Asked for by the owner; a later season takes nothing back, even once begun |
| Badges are counted on the phone; only the one worn is stored | Nothing to keep in step, and the other person sees it without their locked ratings being counted |
| The goal lives in Awards, mine only; where to watch is one capsule with a sheet; back and settings are round glass buttons | The first layout looked cluttered to the owner, and the recap entry leaving in February must not move anything |
| Navigation follows the iPhone's own apps: large titles on tabs, small centred ones on opened screens, plain top buttons; where to watch is plain lines at the foot | The owner found the glass buttons and the streaming popup inconsistent and unasked for |
| Watching again is not offered for now; records already made are kept | The feature was still hard to use; to come back in a later update |
| Episode scores show on the row, from a single TMDB vote up | Some episodes looked empty and a tap was needed to see the rest |
| Titles of unseen episodes are no longer blurred; reviews stay locked | Asked for by the owner, replacing the earlier blur |
| Rows unfold, the progress bar eases, the top bar stays; no mark for the next episode | Stop screens from jumping; a mark found on one screen only broke consistency |
| Activity turns over to my diary, a tap on the worn medal shows it, the after-finishing rating is a sheet, an unstarted show keeps its poster | Shorter ways in; a task that returns where it was comes up as a sheet |
| A badge is one condition (5 finished shows of a kind), named for what was watched and who that makes me: plain English, two words at most, no national clichés | A new one is one line in a table and reads at a glance |
| Stars save when tapped or when a drag lifts; taking off a rating that has a note waits for Save | Logging is easy and can be corrected; a note is not lost by a slip |
| Awards shows what is earned and the three closest to it; all the others, unbegun too, open on a tap | Showing one per family hid badges already begun |
| A finished show is one with every aired episode watched, on the profile as for badges | The profile counted a single season, so the two numbers disagreed |
| The top bar is solid and fixed like the tab bar; the diary's title does not change, as on every other screen | A sticky bar left the screen with a short page, and a title naming the month was an exception nobody needed |
| Tab titles and their buttons stay in view while scrolling; turning a list and tapping the open tab go to the top, back returns to where one was | Every screen keeps its way about in reach, as the iPhone's own apps do |
| A small centred title took over a tab's large one on scroll, which was too lively | The large title stays where it is, unchanged |
| Titles and notes sat in the middle on some screens and left on others | Read from the left; only pictures, medal grids and button insides are centred |
| Only the medal itself opened the worn badge | Title and medal are one button |
| "Finished ★" sat under the ratings and read as one more rating; the watch-again button it belonged to was gone | No label; the ticks say it |
| The recap knew nothing of goals or badges | A card for the year's goal and one for every badge so far; badges keep no date |
| Every visit asked the server again for the scripts, and one update meant downloading all of them | Files under `assets/` are kept for a year, their names change with their content; libraries are a file of their own, so an update is about 79 KB instead of 203 KB (gzipped) |
| Add waited for suggestions every time the app was opened | The list from last time is shown at once and the new one at the next look; kept on the phone for a month at most, and forgotten on signing out |
| The goal and badge cards of the recap reused the profile's ring and grid and looked added on | The goal is a place per show, filled with posters one by one; one badge leads (the one worn) and the others follow |
| With few finished shows or badges the recap cards looked unfinished and did not celebrate | What was done fills the card: posters fanned out, one medal that a finger can turn, paper for a reached goal and for badges; no goal card while nothing is finished |
| Removing looked like any other quiet text, and second actions came in two colours | Removing is red; second actions are soft mint |
| The dim behind a sheet is a layer of its own with an empty backdrop filter | iOS kept the dim's colour on the status bar while a sheet opened and closed |
| Thumbnails ask TMDB for a smaller poster; the connection to it opens early and the first poster on Home is fetched ahead | Small pictures downloaded the large file, and posters started late; not yet timed on a phone |
| My watchlist is one piece of code under Home and on my profile | One name for one job |
| A show with every aired episode watched is under Finished and not under the profile's Watching, until a new one airs | It showed in both at once |
| Kiki sits in the empty room under Add's suggestions: pet her or carry her about; nothing is recorded, and she is gone while searching | Asked for by the owner; she moves on her own only to blink and doze, so recording stays first |

## Problems found in use
| Problem | Fix |
| --- | --- |
| "Watch later" could not be found | One show screen with the action at the top |
| The system date picker was awkward | A bottom sheet with wheels, today preselected |
| Changing the last episode's date left the rest behind | Episodes logged together can move together |
| A pasted function edit failed to deploy | Deploys from GitHub Actions |
| First automated deploy could not reach the database (the runner has no IPv6) | Connect through the session pooler |
| "Where to watch" was empty for well-known shows: TMDB often lists nothing per season | Fall back to what is listed for the whole series |
| A larger poster pushed the reactions and Undo off the screen, the reason it had been shrunk before | The poster gives way only while a reaction is asked |
| The recap's hours included other years, and a restore left out the new tables | Both fixed in review before release |
| Tapping through the recap made its step bar jump back and forth | The bar ignores the scroll until the tapped card arrives |
| A failed read of picks or sent shows was treated as "none", which could overwrite saved picks | It fails the load like any other read |
| Loading made about eight requests one after another | Parallel reads and one call for the recap's show facts; not yet timed on a phone |
| Opened episode titles blurred again after leaving the screen | Remembered on the phone |
| Long episode titles were cut off | Up to two lines |
| Adding a show jumped to Home | The show stays on screen; a rating request returns to it |
| Opening a sent show put it on the watchlist by itself | It stays on top until added or dismissed |
| Coming back to the home-screen app could leave a white screen while the page loaded again | A service worker keeps the app's files on the phone, and the page itself carries the cat |

## Undated additions and the recap window
- Shows added without a watch date never reached the other person's Activity. They now appear as "added", one line a day, using the time each watch was first stored (already in the data, so no migration).
- The way into the year recap shows in December and January only.
- "Watched" on the show screen takes a show seen before in one tap, with no date.
- Larger gear on the profile; on Settings, credits became a footer and sign out a quiet button.
- The show screen keeps one primary button; "Watched" and "Watch later" sit side by side under it, and Watched is undone by tapping it again.
- How-to lines were removed. Tapping an aired row always opens it, with the title revealed from inside; dating all undated episodes moved into the date sheet, which defaults to the one tapped.
- Profile: "Recent" mixed shows in progress with finished ones, and with several on the go the finished ones never appeared. It is now two rows, Watching (four watched last) and Finished (four finished last), then Watchlist and Diary as lines. Counts sit by the arrow.
- Watched (on a show seen before) asks for the date first. "Don't remember" saves without one; Cancel saves nothing.
- Home: the two-part switch became one large title, "Watching ⇄", that turns over to the watchlist. The dot for a sent show sits beside it.
- The date wheels stop at today.
- Switching the home lists slides, the way opening a screen does.
- Profile: Finished is a line again. Favorites and Watching are the only posters, eight at most.
- Diary: what has no date is listed once a show at the bottom, under "A long time ago".
- "Watched" is there for a show already started too. It fills in what has aired and is not ticked, and undo takes back only that.
- A pass over every screen for consistency: "you" everywhere (not "u"), "Watched all" so it is not read as a status, one green, 6px corners on buttons, one quiet style for empty screens. "‹ Back" now moves the other way; a swipe back is left to the phone.
- The diary holds only what has a date; the "A long time ago" list is gone. A finished show with no date at all says "No date" under its poster, on my own profile. Picking a date for an undated episode takes the season's other undated ones with it unless told otherwise. A season watched whole is written "S1", and a run of them "S1–S9".
- In the iPhone home screen app the swipe back showed white or empty pictures of the last page. That app now keeps no browser history and reads the swipe from the left edge itself, moving like "‹ Back". Browsers keep their history as before.

## Testing
- Unit and screen tests (Vitest, Testing Library).
- Store tests that run the real Supabase client against an in-memory server.
- Access rules tested with pgTAP on a throwaway Postgres.
- All run on every push.

## Known limits

- The app opens from the copy kept on the phone, so a new deploy shows from the second opening. To take the service worker away, deploy a `sw.js` that unregisters itself; deleting the file alone is not enough.
- Once a second viewing has started, the dates of the first cannot be edited.
- The app and the database deploy separately.
- Every save reads the whole library again. Fine at this size; it grows with the records.
- A show can be sent once.
- Suggestions, cast and averages need the deployed function to be as new as the app; until then they are left out.
