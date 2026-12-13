# Grow

A personal growth space: daily check-in, habits and a study tracker.

- **Today**: habits, top three priorities, mood, sleep, new people met and a note; weight once a week. Past days can be filled in.
- **Plan**: videos with filming, editing and publishing times, a weekly routine, strategy notes and a bank of ideas. The day's part shows on Today.
- **Food**: two weekly menus that take turns, a shopping list and rules. The day's meals show on Today.
- **Habits**: last seven days, streaks and a year view.
- **Study**: timer, session log and a comparison of study methods.
- **Dreams**: a dream map of photos, each with a next step and a year.
- **Data**: backup and restore as a JSON file.

No build step: open `index.html`. After changing a script or the styles, raise the `?v=` number in `index.html`, so browsers do not keep the old file. Data is kept only in the browser of each device.

## Sync (off)

The site can also sync devices through Supabase, and then opens only with a password. To turn it on: run `supabase.sql` in a project, add one user under Authentication > Users with the login from `config.js`, and fill in `url` and `key` there.

`logic.js` holds the data rules, `merge.js` the sync rules, `sync.js` the Supabase connection, `plan.js` the plan, `app.js` the page, `style.css` the look.
