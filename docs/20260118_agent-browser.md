# Agent-Browser Verification Guide (2026-01-18)

## Scope
Verify that rtty sessions are reachable from the browser and that `TERM` is set
to a color-capable value.

## Preconditions
- `docker compose up -d` is running.
- UI is reachable at `http://localhost:8080/`.

## Steps
1. Open the UI:
   - `agent-browser open http://localhost:8080/`
2. Create a session:
   - `agent-browser snapshot -i -c`
   - `agent-browser fill @e1 "term-check"`
   - `agent-browser click @e2`
3. Find the new session and its DevID:
   - `agent-browser snapshot -c`
   - Locate the line containing `term-check` and copy the `DevID`.
4. Open the rtty session directly:
   - `agent-browser open http://localhost:8080/rtty/<devid>`
5. Verify `TERM` in the terminal:
   - `agent-browser snapshot -i -c`
   - `agent-browser click @e1`
   - `agent-browser type @e1 'echo $TERM'`
   - `agent-browser press Enter`
   - Expect output: `xterm-256color`

## Notes
- Use single quotes (or escape `$`) to avoid local shell expansion.
- The "Connect" button may open a new tab that agent-browser does not follow;
  opening `/rtty/<devid>` directly is deterministic.
