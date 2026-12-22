@AGENTS.md

## Claude Code specifics

Project skills live in `.agents/skills/` (`.claude/skills` links to it):

- `imparato-markdown`: the target format. Read it before writing or checking
  any output.
- `transcribe-play`: turn screenshots into Imparato markdown by reading them
  directly. Use it for one-off conversions and to create test fixtures.
- `run-app`: run the web app on a throwaway database that never costs money,
  and drive it with curl and headless Chromium. Use it before saying a change
  to the app is done.
- `clean-code`: the coding and review rules. Apply it whenever you write,
  refactor or review TypeScript in this repo.
