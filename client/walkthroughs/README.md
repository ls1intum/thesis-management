# Walkthrough Videos

The scripts in this directory record the videos of the guides. Each `*.video.ts` file uses the application at the
speed of a person, with a caption for every step. When a page changes, change the script if needed and record again.

## Recording

You need `ffmpeg` and the running services with fresh seed data and the production build of the client on port 3100,
the same as for the [screenshots](../screenshots/README.md). Then:

```bash
cd client
pnpm exec playwright test -c walkthroughs/playwright.config.ts student-submit-application
```

The video and its start picture are written to `documentation/static/videos/`. The raw recording stays in
`client/.walkthrough-artifacts/`. A script changes data, for example it submits an application, so start with fresh
seed data every time.

## Adding a video

1. Create `<name>.video.ts` with a test. `Recorder` has everything for it: `say` (caption), `show` (scroll), `click`,
   `type` and `chooseFile`.
2. Keep it to about one minute and one task. Say what to do and why, in one sentence for each caption.
3. Record it and add `<Walkthrough name="<name>" title="…" />` to the guide. The text around it has to describe the
   same steps.

`demoData.ts` replaces the names of the seed data, such as "E2E Gap5", in the recorded browser.

## Git LFS

The videos are stored with [Git LFS](https://git-lfs.com). Run `git lfs install` once, otherwise your checkout has
small text files instead of the videos.
