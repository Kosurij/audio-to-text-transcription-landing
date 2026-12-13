# Voice Memos to Text implementation plan

**Goal** — Let a visitor upload a saved voice memo and copy its transcript at `/tools/voice-memos-to-text/`. Follow Video to Text, with a badge and uploader above the device instructions. Keep the homepage mixed and Video to Text video-only.

**Architecture** — Share the Astro tool layout, Vue banner, and existing preview controller. Give the controller an audio mode and render the guide from Markdown. Use the existing section registry for navigation and breadcrumbs.

## Task 1 — Audio upload
- [x] Cover M4A, incorrect file types, API restrictions, and size checks in the preview tests. Run the new tests against the existing controller.
- [x] Apply the same media mode to picker, drop, and submission. Re-run the preview tests.

## Task 2 — Page and discovery
- [x] Test the generated page, links, schema and installation attribution against the current build.
- [x] Share the tool page layout, add the English device guide, real screenshot references, and example of the working widget.
- [x] Link from the homepage, Tools, footer, sitemap and llms.txt. Check metadata, section links and existing video behavior.
- [x] Run the complete suite and browser checks for both themes and narrow screens.
