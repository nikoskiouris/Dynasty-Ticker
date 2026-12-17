---
name: ship-with-demo
description: Every Dynasty Ticker change ships with a demo video. Use after manual verification, before the PR is created or updated.
---

# Ship with a demo

- Manually verify the change first. The demo shows what was checked; it does not count as automated testing.
- Use the Capture plugin’s **Capture Demo Video** skill for every Dynasty Ticker PR. For app changes, record the changed behavior in a real browser against `npm run serve`.
- Walk the real journey for the change: the page a user starts on, the action, and the result. When the change touches league context, load a real public Sleeper league by ID (`/l/<id>`); the sample league was removed (ticket 045).
- Short captions on screen say what each step shows. Plain words, one idea per caption.
- Keep it short: cut loading waits. Aim for under 90 seconds.
- If the change is only visible at phone size, record at 390x844. Otherwise 1280x1000 is fine.
- For docs, scripts, configuration, and data jobs, record the relevant diff, terminal output, or page that demonstrates the result.
- Review the recording for legibility and confirm it shows the current PR. Record again when an update changes the demonstrated behavior.
- Use **Share Demo Video** to attach the recording or add its share link to the PR description. If your environment only supports a local export, name the file in the PR and deliver the video to the owner in your reply. Cursor exports go under `/opt/cursor/artifacts/` and Claude Code exports go under `pr-artifacts/`.
- Never invent results. If a step fails on camera, fix it or say so.
