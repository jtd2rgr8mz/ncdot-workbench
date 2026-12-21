# Browsers, scheduled runs, and handing work to the user

## Which browser
- **Built-in browser** (Claude desktop app pane): tools named `mcp__Claude_Browser__*` (session inside the desktop app)
  or `mcp__remote-devices__Claude_Browser__*` (cloud session linked to the computer). If only an
  `enable__...Claude_Browser` tool exists, call it first. Load them in one ToolSearch with the full prefix. Load the
  `built-in-browser` skill when it is listed.
- **Claude in Chrome**: a different browser. Do not substitute one for the other when the user named one.
- **The user's own hands**: when no browser tool exists, give ready-to-paste URLs (or JSON for a form) and ask for the
  responses and screenshots back. This is a legitimate path, not a workaround, as long as the instructions allow it.

## Moving large data between a browser tab and the workspace
- **Never copy data by hand** (base64 chunks typed or pasted into the chat). It is unnecessary and it corrupts: the
  2026-11-02 page injection `T21_19` failed because a hand copy garbled one line, and the error looked like a name clash.
- A tool return too large for the chat is saved to a file on disk, so a script can return the data itself and the
  workspace reads that file. The cap found is the device bridge's: about 262,000 characters per return (a whole
  1.2M-character bundle came back truncated). Return slices of 240,000 characters from a value kept in tab state
  (`window.BUNS[i]`), hash each slice in the tab and again in the workspace, and join them only when every hash matches.
- Going the other way (workspace to tab), load the content from a file the page can fetch, or inject it in checksummed
  slices; check the checksum before decompressing.

## Requests sent from a browser tab
- One request at a time on NCDOT's server; the probes on 2026-11-06 (about 600 requests, sent one after another)
  showed no sign of throttling (no refusals beyond the error below, replies stayed under about 100 ms), and spacing them
  out didn't change the error rate.
- A spatial query on the roads layer can come back as `Failed to execute query.` with HTTP 200 about one time in three.
  In page code, re-send the same URL until it returns features, up to 5 times, and record how many tries it took.
  Five failures in a row mean the request is wrong. `scripts/probe_roads_error.js` re-measures this from any tab on
  the server (`references/locating.md` section 8).

## Diagnosing "the browser is right there"
1. Search: ToolSearch for `Claude_Browser`, then `+remote-devices`, then `tabs_context` / `preview_start`.
2. If nothing: explain once, plainly. The pane they see runs in their desktop app; this session has no link to it.
   Typical cause: the session was started by a schedule, or from the web/phone without a computer link.
3. Give the fixes: start a conversation from the desktop app itself (not from the Scheduled view), or turn on "Require
   this computer" for the scheduled task.
4. Offer the paste-it-yourself route immediately so the work does not stall.
Do not keep re-searching on every "check again" without changing anything; say what was searched and what was found.

## Scheduled (unattended) runs
- Nobody is watching. The push notification is the deliverable: lead with the single most important sentence, then
  enough detail to act on without opening the session. Wrap it in `<routine_summary>` when the environment asks for it.
- Notify when the run finds the thing it was set up to find, or when it cannot run at all (no browser, access denied,
  stuck). Stay silent when nothing changed.
- If the instructions say "if X is unavailable, say so plainly and stop", do exactly that; no partial fallbacks.
- A scheduled task that needs the built-in browser must be configured to require the computer.

## Rules that do not bend
- Visit only the domains the task names (for this work: `gis11.services.ncdot.gov`).
- Read-only: no sign-ins, no downloads beyond the requested outputs, no form submissions other than the GIS tasks.
- A refused cloud fetch (too long, blocked) is not retried through curl, Python or another fetcher.
