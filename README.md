# Grow

A personal growth space: daily check-in, habits and a study tracker.

- **Today**: habits (a habit can open a link, such as a course), tasks in an Eisenhower matrix that carry over until done, four surahs a week, mood, sleep, new people met and a note; weight once a week. Past days can be filled in.
- **Week** (opened from Today): goals, the week in numbers beside the one before, and a short look back.
- **Plan**: videos with filming, editing and publishing times, a weekly routine, strategy notes and a bank of ideas. The day's part shows on Today.
- **Food**: two weekly menus that take turns, a shopping list and rules. The day's meals show on Today.
- **Habits**: last seven days, streaks and a year view.
- **Study**: timer, session log and a comparison of study methods.
- **Dreams**: a dream map of photos, each with a next step and a year.
- **Data**: backup and restore as a JSON file.

No build step: open `index.html`. After changing a script or the styles, raise the `?v=` number in `index.html`, so browsers do not keep the old file. Data is kept in the browser of each device, and synced if you turn that on.

## Sync

Devices sync through Supabase without an account or password. The first device makes a random code (Data > Connect my devices); other devices join by scanning its QR code. The code never leaves the devices: data is encrypted with it before it is sent, so the database holds only unreadable text, and it accepts a single owner. To set it up elsewhere, run `supabase.sql` and fill in `config.js`; with empty values sync is off.

`logic.js` holds the data rules, `merge.js` the sync rules, `sync.js` the encrypted exchange, `qr.js` the QR code, `plan.js` the plan, `week.js` the weekly review, `tasks.js` tasks and surahs, `joy.js` sounds and petals, `money.js` the Money page, `course.js` the English and Russian courses spread over weeks, `app.js` the page, `style.css` the look.
