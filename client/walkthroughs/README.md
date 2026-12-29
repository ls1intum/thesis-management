# Walkthrough Videos

The scripts in this directory record the videos of the guides. Each `walkthrough(…)` in the `*.video.ts` files uses
the application at the speed of a person, with a caption for every step. When a page changes, change the script if needed and record again.

## Recording

You need `ffmpeg` and the running services with fresh seed data and the production build of the client on port 3100,
the same as for the [screenshots](../screenshots/README.md). Then:

```bash
cd client
export WALKTHROUGH_CHANGE_DATA=1  # changes names, titles and dates in the whole database
pnpm exec playwright test -c walkthroughs/playwright.config.ts                        # all videos
pnpm exec playwright test -c walkthroughs/playwright.config.ts -g staff-create-topic  # one video
```

With `WALKTHROUGH_PREVIEW=1`, the scripts run without breaks and only take a picture at the end of every caption
(`client/.walkthrough-artifacts/<name>-preview-01.png`). Add `--workers=4` to be faster. Record with one worker: a busy
computer makes the videos stutter.

The video and its start picture are written to `documentation/static/videos/`. The raw recording stays in
`client/.walkthrough-artifacts/` until the next run. A script changes data, for example it submits an application, so start with fresh
seed data every time.

## Adding a video

1. Add `walkthrough('<name>', { role, path }, …)` to the file with the same subject. `Recorder` has everything for it:
   `say` (caption), `show` (scroll), `click`, `type`, `replace`, `choose` (list), `upload`, `chooseFile` and
   `saveChanges` (bar at the bottom).
2. Keep it to about one minute and one task. Say what to do and why, in one sentence for each caption.
3. Record it and add `<Walkthrough name="<name>" title="…" />` to the guide. The text around it has to describe the
   same steps.

`demo-data.sql` replaces the names and titles of the seed data, such as "E2E Gap5", in the database before the first
video. **Only use it with a throwaway database:** it runs only with `WALKTHROUGH_CHANGE_DATA=1`. Set `WALKTHROUGH_PSQL` if the database does not run in the container of
`docker-compose.yml`. `demoData.ts` has documents to upload and hides entries that distract.

## Git LFS

The videos are stored with [Git LFS](https://git-lfs.com). Run `git lfs install` once, otherwise your checkout has
small text files instead of the videos. If you already have such a checkout, run `git lfs pull` afterwards.
