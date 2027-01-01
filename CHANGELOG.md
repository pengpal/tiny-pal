# Changelog

Changes people will notice, newest first. Versions follow [Semantic Versioning](https://semver.org).

## 0.1.10 (2027-01-01)

- See whether a day is more or less than usual: the line under the ring compares today with your other days at the same time of day, and a past day with whole days. It starts after 7 days with work
- The last 30 days as bars: press the button beside "Today". A band shows what is usual, and under it are the day with the most work and how many days went over 8 hours. Click a bar to open that day
- After 4 or more days of over 8 hours in the last 7, the character suggests stopping early, at most once in 7 days. Turning off "Suggest stopping" turns this off too. In the chat you can ask "Has it been too much lately?"
- With the panels hidden, the page moves less: the rings, the pedestal, the snow and the other decorations stand still, and the lights and the working character go slower. A job that waits for you still calls as before
- With the panels hidden, the counts and what the character says are larger, to read from further away. In a wide window the job names are larger too
- "Today" says that its number of jobs is the jobs worked on today, so it no longer seems to disagree with the number of open jobs
- While a job waits for you and others go on, the character stays orange longer: 30 seconds for the waiting job, then 10 for the others. It no longer looks asleep late at night while it calls you
- Small buttons are easier to hit, and the ones for a job that waits show clearly where you are when you use the keyboard
- The first screen says what tiny-pal does, and the guide names both colors of a working job: a blue character and a green light
- A job that has waited for you over 30 minutes is no longer called stuck. The character says that it still waits and for how long, and looks impatient instead of worried
- Plainer words in both languages, on every page and in the chat: "All quiet now" instead of "No jobs left" while jobs only rest, "Running a command for 15 min" instead of a tool's name, and a skipped update says what to do next
- If your system asks for less motion, the glints around the character stand still too
- A pinned job stays in the list on later days too, as long as it is open. The pin goes by itself when you close the job with your closing command or archive it in T3 Code or the Claude app. If the app only stopped the job by itself, the pin stays

## 0.1.9 (2026-12-26)

- The character gets more tired the longer AI works. At 8 hours it has a new face: one eye shut, panting. At 10 hours it is worn out: both eyes droop, and each of the five slumps in its own way
- The sleepy face late at night is easier to tell from the tired ones: both eyes shut, a wide yawn and bigger z's
- A break of 2 hours is enough for the character to recover, instead of 3. The count for the suggestion to stop after 8 hours starts again then too
- While today's logs are being read, the ring in "Today" counts the files, and the character reads along. A job that needs you still comes first. If the logs can't be read, the page says so instead of "reading" for ever
- An update shows its three steps: downloading, checking the signature, restarting. The other open pages show them too, and pressing Update on two pages no longer starts it twice
- An update that doesn't work says that your version keeps working, and stays with a "Try again" button instead of going away after 8 seconds
- When the server doesn't answer, the page keeps the last picture and says what time it is from. One missed answer says nothing. If the server stays away, there is a button that copies the command to start it, or a message for Claude Code to find out why
- Pages on other sites can no longer load files from tiny-pal. They could read your character's name and your settings, but not your jobs
- When the character is tired or worn out, and when you ask it about a break, it says since when AI has been working. That count starts after your last long rest, so it can differ from the hours in "Today"
- The guide opens from the chat too: it is first under "How to"
- Past days: the arrows beside "Today" show the time, what happened and the timeline of another day. The character, the open jobs and what needs you stay with now. You can go back about 30 days, and from this version on every day is kept in `days.json`, also after Claude Code deletes its logs: job names, project folders and times, with when you wrote, never what was said. The file stays on your machine
- See where the time went: click the ring, or the line under it, for the hours of each project and job and how many messages you wrote
- Click a project in the timeline to see a row for each of its jobs
- Hide a project's row in the timeline, or leave the project out of the count: no time, no alerts and no light. Point at a row and press the three dots. The line under the timeline brings it back (#10)
- Special days last longer. Christmas is December 22 to 26, with snow and lights around the pedestal, and the New Year December 31 to January 3, with stars and fireworks far away. The character talks about it once a day, and when you click it. The present, the cards and the wishes are still for the day itself
- Lunar New Year and Valentine's Day are new, each with the day before it: red lanterns and a card with a red envelope, heart balloons and a card with a heart
- Blip no longer flies behind the card it shows while a job is running
- The words on the page are simpler, in Thai most of all: a job "waits for you", "tool calls" are now "steps", and two jobs on one file say so instead of "clashing"
- All five characters have new lines, each closer to its own personality
- The summary Claude Code writes when it compacts a conversation no longer counts as something you typed, so it doesn't feed the reminder to take a break
- Jobs that run in the background no longer warn about two jobs editing one file
- "Open jobs" works from the keyboard: Tab to a job, Enter or Space opens its card, and Esc goes back to the row

## 0.1.8 (2026-12-25)

- "Latest" shows the jobs that started again. In 0.1.7 those rows were blank
- The rings around the character spread out from it again while a job waits for you
- The README lists two more places that are read: Claude Code's `settings.json`, and its list of open VS Code windows

## 0.1.7 (2026-12-25)

- The guide is easier to read: bigger text, three steps to start with, the contents always at the side, and one row for each topic with a short answer. Click a row for the rest
- The guide shows made-up jobs only, also at the top, and never alerts you. The introduction, the speaker, the settings and the chat are on the main page, which links to the guide from the settings
- The first time you open the main page, you choose your character on a screen of its own. Press Start: a light runs along the five and stops at one of them, which wakes up and says hello. Press another to wake it and hear its voice, whatever the speaker is set to, or let the light pick again. Changing its name is up to you, and the page can be switched between Thai and English there. Your jobs show once you have chosen
- The buttons in the guide that try a sound can be heard when muted too
- A calmer main page for those who want less on it: the first button at the top right hides the panels. The top bar, the character and one line with your open jobs stay, and jobs that need you come first. The same button brings the panels back
- New sounds, made to go together. Each character has a voice of its own, and there is a tune of its own for a job that is done, needs a reply or needs a look, for a party, for Christmas and for the New Year
- The speaker button goes round three choices: all sounds, alerts only, and muted. "Alerts only" is a short tune when something happens to a job, without the voice. If you had the sound on, you keep all sounds; if it was off, it stays off. New installs start with alerts only
- With all sounds on, clicking and stroking the character, the chat, job cards and pins have soft sounds too
- The lines that suggest a break or stopping after 8 hours show in the bubble when muted, instead of waiting for the sound
- Every setting is now the same in every tab and browser on this machine: also the volume, pop-ups, auto-float, pinned jobs, and how the timeline is shown. Pins from all your browsers are put together; for the rest, the first browser you open after the update decides
- With several pages open, a pop-up comes once, and not while you are looking at one of them
- A job card no longer covers the character on a phone or in a small floating window: the character steps aside while the card is open
- The names of the buttons show again when you point at them. They were cut off with the corners of the buttons
- The numbers in the "Today" panel line up on the left, and so do their labels, however long a number gets
- "Open jobs" and "Latest" fade at the bottom only when there is more below
- The timeline says "under 1 min" instead of "0 min", and shows the last project instead of a button for just one more

## 0.1.6 (2026-12-25)

- Point at a job's name and its light gets a ring. Point at a light and the job's name lights up in the lists and on the timeline. A resting light is easier to see while you point at it
- Pin a job from its card. Pinned jobs come first in the lists, also while they rest, and there are fireworks when one is done. If the page is out of view, the fireworks wait up to 5 minutes for you to come back
- Stroke the character: move the pointer back and forth over it, or a finger on a touch screen. Each character likes it in its own way. The cursor is an open hand over the character and a pointing hand over a light
- Fireworks after an update, once in each browser
- On Christmas and New Year's Day the character wishes you well more than once: when you come back or a job is done, at least an hour apart, with three lines for each character. Tap it for the next one, just the words
- The Christmas wish comes with a present that opens and a card with a tree, projected like the screen it reads from. The New Year wish comes with a card with the number of the year and fireworks, and the last ten seconds before midnight are counted down
- After a restart with many logs, today's numbers come sooner: the logs are read once, starting when the server starts, instead of again for every request. Until they are in, the page says "Reading today's logs…" instead of showing an empty day (#11)
- With "reduce motion" turned on in the system, the lights are in their places around the character again instead of all in the middle

## 0.1.5 (2026-12-24)

- The character wishes you a merry Christmas on December 25 and a happy New Year on January 1, once that day, each character in its own words. A job that needs a reply still comes first, then the wish comes with a happy face. Tap the character to hear it again
- On December 25, light snow falls around the character, and the tab icon wears a hat
- The browser tab says what is up in words, such as "P.A.L. 2 need you", "1 needs a look" or "1 done" for jobs that finished while you were on another tab. Its icon is bigger inside the frame
- Zoom the timeline: show the last 2, 6 or 12 hours, or all day. The button that shows more projects is now a handle on the edge of the panel
- The times under the timeline no longer overlap on a phone
- The Latest panel shows only what happened today: jobs that started, stopped, finished or needed a reply. What each job is doing now stays in Open jobs
- See how long a job has waited for you or rested, and how far past 8 hours today is. Long lists fade out at the bottom instead of ending in half a line
- Small text on the main page is easier to read, such as "hours" in the ring

## 0.1.4 (2026-12-24)

- tiny-pal moved to a new GitHub address, [pengpal/tiny-pal](https://github.com/pengpal/tiny-pal). The app checks for updates there from now on. Old links still lead to the new place

## 0.1.3 (2026-12-24)

- When you come back after 10 minutes or more without touching the mouse or keyboard, the character wakes up and says what your jobs did meanwhile: how many finished, need a reply or were cut off. macOS only for now. It reads only how many seconds ago the machine was last used, never what you type
- Jobs opened in the system's temporary folders, such as `/tmp`, count as background work: scripts that run Claude in a new folder each time no longer add a row to the timeline for every run. A job you open there yourself has no light and no alerts either
- The "Background" line under the timeline is no longer cut off when it is long

## 0.1.2 (2026-12-24)

- Updates check who signed the new version before installing it, and say so on the page when it can't be confirmed. This needs git 2.34 or newer

## 0.1.1 (2026-12-24)

- Clearer words in the app, the guide and the README, the same in English and Thai: "Open to allow" and "Open to reply" say that the button only opens the job, errors say what to do next, and each thing has one name
- The settings show which version you are using, and whether it is the newest
- The settings, the chat and the job cards no longer cover each other, Esc closes a job card, and the chat is as tall as the conversation
- Tidier look: unbroken lines at every cut corner, the character's glow no longer cut off in the settings, rows and icons that line up, and the characters page as dark as the rest

## 0.1.0 (2026-12-24)

The first release. Fixes come out as 0.1.x, and 1.0.0 follows when the first phase is done.

- Main page with every open Claude Code job, today's working time and a timeline
- Floating window that stays on top of other apps, in Chrome and Edge
- The character can float by itself on your first click on the main page, when you tick "Auto-float" in the settings
- Pages left open over an update load the new version by themselves, so an old page no longer makes sound after you turn it off
- Alerts when a job needs an answer, needs permission, finishes, is stuck, or is cut off by an error such as a usage limit
- A button that opens the job in T3 Code, the Claude desktop app or VS Code
- With several jobs waiting, the character takes turns between them and the other work
- Five characters, picked at random the first time
- English and Thai, following the browser until you pick one in settings
- Reminders to take a short break and to stop for the day, at the times you pick in the settings
- Start at login on macOS, and updates from GitHub releases: when you click, automatic, or never, picked in the settings
