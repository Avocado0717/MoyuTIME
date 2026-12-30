---
name: x-game-promo
description: >-
  Publish a game promotional video post on X (Twitter) plus a first-comment rich webpage image card link,
  modeled after indie game creator @TomozoP's minimalist viral style.
  Use when the user asks to post a promo video and comment/reply on X (e.g. "发宣传视频和评论", "发 X 宣传", "发推宣传这个游戏").
  Always prepares the OG/Twitter Card preview image and drafts the post + reply for explicit user confirmation before publishing.
---

# X Game Promo Video & Rich Link-Card Reply

Standard workflow for promoting a **摸鱼 TIME / Break Time** mini-game on X with a gameplay video in the main post and a clickable large-image webpage card in the first reply.

## Step 1: Check Assets & Webpage Link-Card Metadata

1. Identify the target game directory (e.g. `casual/<gameId>/`), live URL (`https://moyutime.work/casual/<gameId>/`), and promo video file (`.mp4`, preferably vertical with audio).
2. Inspect `casual/<gameId>/index.html` for Open Graph and Twitter Card tags:
   - `og:type="website"`, `og:url`, `og:title`, `og:description`
   - `og:image` pointing to a `1200x630` JPEG/PNG (e.g. `https://moyutime.work/casual/<gameId>/og-card.jpg`) with `og:image:width="1200"` and `og:image:height="630"`
   - `twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`
3. If `og-card.jpg` or the meta tags are missing:
   - Generate a clean `1200x630` `og-card.jpg` from `casual/<gameId>/cover.webp` (seamlessly extending the background and adding a crisp game title + `FREE BROWSER GAME` pill badge), and visually inspect it with `read_file`.
   - Add the meta tags to `casual/<gameId>/index.html`.
   - Build and test (`npm run build:pages && node --test tests/*.test.mjs`). Note that the OG card must be deployed live before posting so X's crawler can fetch it (`curl -sI` returns HTTP 200).

## Step 2: Draft Copy & Wait for Explicit User Confirmation (Mandatory Gate)

Draft the post in `@TomozoP` (Zounoashi Games) deadpan, minimalist style — one punchy sentence describing the absurd/fun mechanic, zero sales fluff, and **no external link in the main post** (to preserve video reach):

- **Main Post (default English unless the user requests another language):**
  - Example: `I made a website where you can hide any photo inside a tree and let a woodpecker violently peck it out (freehand cutout included)`
  - Attachment: the promo `.mp4` video.
- **First Reply (clickable large-image webpage card):**
  - Always include the game's series number and game name (`Game #<N>: <Game Name>`, counted by the order of games promoted on X, e.g. checking existing `casual/*/og-card.jpg` or prior posts and confirming `#N` with the user) + short CTA line + live URL (append a fresh query param like `?play=1` if OG tags were just updated so X fetches the new card instead of a stale cache):
    ```text
    Game #<N>: <Game Name> — play free right here (mobile & PC, no download) 👇
    https://moyutime.work/casual/<gameId>/?play=1
    ```

Present the following summary to the user and **STOP to wait for confirmation** before publishing:
- Main post text (exact verbatim)
- Video file path & duration
- First reply text + URL
- Whether `og-card.jpg` / meta tags need to be deployed first

## Step 3: Deploy OG Updates (If Needed) & Stage Video

1. If Step 1 added or updated `og-card.jpg` or meta tags, commit, push, and deploy via `npx wrangler pages deploy dist --project-name moyutime --branch main`, then verify the live HTML contains `twitter:card` and `og-card.jpg` returns HTTP 200.
2. Stage the promo video for the browser subagent under the conversation artifact directory (never inside the workspace):
   - Copy to `<Artifact Directory Path>/browser_sandbox/uploads/<filename>.mp4`
   - Pass only the bare `<filename>.mp4` to the `browser` subagent.

## Step 4: Publish via Side-Pane Browser Subagent

1. Invoke (or reuse via `send_message` if already open on X) the `browser` subagent (`Model: "flash"`):
   - If X is not logged in, pause at `https://x.com/i/flow/login` and ask the user to log in directly in the side pane. Never enter credentials or bypass auth/CAPTCHA.
2. Once logged in:
   - Open the post composer, enter the confirmed **main post text** verbatim, upload `<filename>.mp4`, wait until video upload/processing completes, and click **Post**.
   - Open the newly published post, enter the confirmed **first reply text + URL** verbatim, and click **Reply**.
3. Wait 4–5 seconds, refresh the main post page, and scroll so the first reply is visible in the final screenshot.

## Step 5: Verify & Report

1. Inspect the browser subagent's latest screenshot (from `BROWSER_HOST_FACTS`) with `read_file` to verify:
   - The main post is live with the embedded video.
   - The first reply displays the clickable `summary_large_image` webpage card (image + title + `From moyutime.work`).
2. Leave the `browser` subagent idle (do not kill it).
3. Report both the **Main Post URL** and **First Reply URL** to the user concisely.
