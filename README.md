# aw-goals

Goals and limits for [ActivityWatch](https://activitywatch.net), shown inside its own dashboard.

- "At least 10 hours of VS Code a week"
- "At most 12 hours of YouTube this month"
- "40 hours of LeetCode between 1 January and 15 February"

Each goal shows how far along you are, whether you're keeping pace, and what the time was spent on. Your data stays in ActivityWatch on your computer.

<img src="https://raw.githubusercontent.com/notanmay/aw-goals/main/docs/dashboard.png" width="800" alt="The ActivityWatch Activity view with a Goals column. Each goal has a progress ring and a status, such as on track or behind.">

Click a goal to see where the time went:

<img src="https://raw.githubusercontent.com/notanmay/aw-goals/main/docs/goal.png" width="560" alt="An open LeetCode goal at 22h 21m of 40h, with a pie chart of time by window title.">

(The screenshots use made-up data.)

## Install

You need ActivityWatch and Node 18 or newer.

```sh
npx aw-goals install
```

Restart ActivityWatch, then open <http://localhost:5600/pages/aw-goals/>.

To show your goals in the Activity view:

1. Open **Activity**, scroll to the bottom of the charts and click **Edit view** on the right.
2. Click **Add visualization**, then the cogwheel on the new block, and pick **Custom Visualization**.
3. Enter `aw-goals` as the watcher name and `Goals` as the title. ActivityWatch needs both.
4. Click **Save**.

The installer copies the page to your user data folder and adds one line to ActivityWatch's `aw-server.toml`. It saves a copy of that file first, next to the original. To undo it:

```sh
npx aw-goals uninstall
```

To update, run `npx aw-goals@latest install` and reload the page.

Your goals are kept in ActivityWatch's settings, so they come back if you install again.

## Goals

Click **Add goal**, or the pencil on a goal to change it.

<img src="https://raw.githubusercontent.com/notanmay/aw-goals/main/docs/form.png" width="480" alt="The goal form, with a name, a time, what to track and a timeline.">

| Choose   | Options                                                                   |
| -------- | ------------------------------------------------------------------------- |
| Goal     | At least, or at most                                                      |
| Track    | App, window title (contains or exact), or category with its subcategories |
| Timeline | Every day, week or month, or custom dates                                 |

Apps are picked from a list of what you've used in the last two weeks, under the names ActivityWatch records (VS Code is `Code` on a Mac). The form shows how much recent time a choice matches before you save it.

A goal can track several things. Time that matches more than one is counted once. Goals cover every device in your ActivityWatch, and time when two are active at once is counted once.

Time away from the keyboard isn't counted. Days and weeks start when your ActivityWatch settings say they do. "Behind" compares you with an even pace over the days that are already finished, so today never counts against you.

## Limits

- Only the Python `aw-server` is supported, not `aw-server-rust`.
- Tested on macOS with ActivityWatch 0.14.5. It should work on Windows and Linux, but nobody has tried it there yet.
- Tracking by website isn't supported yet. A window title works instead.
- The "always count as active" pattern and audible browser tabs aren't used, so totals can be lower than the dashboard's if you rely on them.
- If you've turned on ActivityWatch's API key, view your goals in the Activity view. The page won't load your goals if you open its address in a new tab.
- Custom pages are an experimental ActivityWatch feature and may change.

## Development

```sh
npm test
```

There are no dependencies and no build step. To try changes without installing, start a separate server:

```sh
aw-server --testing --custom-static aw-goals=/path/to/aw-goals/web
```

| File              | Job                                                  |
| ----------------- | ---------------------------------------------------- |
| `web/progress.js` | Decides how a goal is going                          |
| `web/periods.js`  | Turns a timeline into real days                      |
| `web/matching.js` | Decides which time belongs to a goal                 |
| `web/api.js`      | Talks to ActivityWatch                               |
| `web/charts.js`   | Draws the ring and the pie                           |
| `web/icons.js`    | The edit and remove icons                            |
| `web/theme.js`    | Loads ActivityWatch's own stylesheets and dark theme |
| `web/app.js`      | The page and the goal form                           |
| `lib/install.js`  | Install and uninstall                                |

## License

MIT, except `web/default-categories.js`, which comes from ActivityWatch and is under the MPL 2.0, and the icons in `web/icons.js`, which are from [Font Awesome Free](https://fontawesome.com) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
