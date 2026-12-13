# Grow

A personal growth space: daily check-in, habits and a study tracker.

- **Today**: habits, top three priorities, mood, sleep and a note. Past days can be filled in.
- **Habits**: last seven days, streaks and a year view.
- **Study**: timer, session log and a comparison of study methods.
- **Data**: backup and restore as a JSON file.

No build step: open `index.html`. Data is kept in the browser and, once sync is set up, in your own Supabase project.

To set up sync: run `supabase.sql` in the project, add yourself under Authentication > Users, turn off new sign-ups if nothing else uses the project, and fill in `config.js`.

`logic.js` holds the data rules, `merge.js` the sync rules, `sync.js` the Supabase connection, `app.js` the page, `style.css` the look.
