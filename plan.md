## Plan: Hermes → Jarvis Transformation

TL;DR - Perform a repository-wide rebrand from Hermes → Jarvis, remove the TUI and replace it with a WebSocket-driven Web UI gateway, add local hardware sensor hooks (TTS: Piper, STT: local Whisper, Vision: /dev/video0 capture), and wire a startup "Systems Online" voice greeting and a `jarvis start` CLI command that serves the Web UI and launches the agent + gateway.

**Steps**
1. Discovery & safe-rename strategy
   - Run an automated, case-sensitive search for `Hermes`, `hermes`, `HERMES`. Review matches and create an exceptions list (third-party names, URLs, package names that must not change). *Depends on manual review of search output.*
   - Perform repository-wide replacements in a single commit/batch with a tested script (use `git mv` for file/directory renames). Keep changes in a feature branch `rename/hermes-to-jarvis` and run full test-suite.

2. Branding files & packaging
   - Update `pyproject.toml`: change `name` → `jarvis-agent` and add console script entrypoint `jarvis = cli:main` (or update existing entry). Verify packaging metadata (homebrew, docs) updated in `packaging/`.
   - Update `hermes_constants.py` (see `get_hermes_home()`): change default path from `~/.hermes` → `~/.jarvis` and any display helpers. Keep function names but update docs and environment var names where safe (HERMES_HOME → JARVIS_HOME). Create a migration note in docs.
   - Move or copy configuration file: `hermes/config/default_config.yaml` → `jarvis/config/default_config.yaml` (or update config loader to prefer `~/.jarvis/config.yaml`). Update paths referenced in `hermes_cli/config.py` (config loader) to use `~/.jarvis`.

3. System prompt / identity
   - Edit the system prompt file(s): `agent/system_prompt.py` and `agent/prompt_builder.py` (or `hermes/core/prompts.py` equivalent). Replace identity language so the agent calls itself "Jarvis" and removes any Hermes references. Make this change highest priority and include tests that ensure `Jarvis` appears in primary system prompt.

4. TUI removal and Web UI Gateway
   - Keep `ui-tui/` and `tui_gateway/` as archived code (delete or disable at packaging). Ensure the codebase no longer starts TUI by default.
   - Create `gateway/web_gateway.py` modeled from `tui_gateway/server.py`/`tui_gateway/transport.py`. Implement a WebSocket server that:
     - Accepts browser connections, authenticates via an ephemeral session token, upgrades to WS, and exchanges JSON messages using `hermes/gateway/schema.py` schema (thoughts, tool calls, results).
     - Streams assistant deltas and tool-call events to the browser and accepts user actions/approvals/back-channel commands.
     - Serves static UI assets (index.html + JS/CSS) or proxies to a separate UI process.
   - Create a new platform adapter `gateway/platform/jarvis_platform.py` that routes platform events via the WebSocket gateway and maps existing gateway session context to the browser session model.
   - Add config toggles to enable/disable Web UI (default: enabled for `jarvis start`) and a fixed port setting (8765) that does not change.

5. Web UI (static, minimal) and Developer Mode
   - Add `web_ui/` with a minimal single-page app (vanilla JS or tiny React build) that connects to the WebSocket, renders transcripts/messages, shows tool-call activity, and exposes a developer toggle.
   - Developer Mode: a switch that reveals raw JSON streams, tool-call logs, gateway traffic, and connection diagnostics. Persist toggle in localStorage.
   - Theme: implement Mark 42 aesthetic with CSS variables for gold and dark red, HUD panels, monospace logs, and a compact HUD layout. Include simple layered onboarding: welcome → connection test → permissions (TTS/STT, camera) → quick tour.

6. Hardware integration skeleton
   - TTS: add `agent/tts_providers/piper.py` (or `providers/tts/piper.py`) implementing the `TTSProvider` ABC and register with `agent.tts_registry`. Wrapper should lazily import `piper-tts`, download or use cached voices, and synthesize output to an audio file path.
   - STT: ensure `tools/transcription_tools.py` (local faster-whisper path) is the default and ready for local execution. Add config guidance for microphone capture support when Web UI push-to-talk is used.
   - Vision: modify `tools/vision_tools.py` to add helper `capture_from_camera(device='/dev/video0')` using OpenCV (`cv2`) to produce a local file path and feed into `vision_analyze`. Add config key `vision.camera.device` defaulting to `/dev/video0`.

7. Startup hook and lifecycle
   - In `run_agent.py` or `agent/agent_init.py`, identify the agent initialization sequence and insert a post-init hook that calls the TTS tool or provider to speak "Systems Online — Jarvis Ready". Ensure the hook runs once per agent startup and respects `config.voice.auto_tts`.
   - Ensure the TTS call is non-blocking (background thread/task) and logged.

8. CLI changes
   - Modify `cli.py` to add a `jarvis start` subcommand that:
     - Starts the WebSocket gateway (in-process or subprocess) and serves static UI.
     - Launches the Agent run loop (existing run_agent) connected to the Web Gateway.
     - Provides flags: `--port`, `--dev-mode`, `--no-tts`, `--no-camera`.
   - Update `pyproject.toml` scripts and console entry point so `jarvis` is the CLI binary.

9. Tests & verification
   - Update unit tests referencing Hermes to use Jarvis; add guard tests for renamed constants.
   - Integration smoke test: start jarvis in dev mode, connect the web UI, verify handshake, send a prompt, ensure message flow and tool-call events appear in UI.
   - TTS/STT smoke test: synthesize a short phrase with Piper provider; transcribe a small audio file with local Whisper.
   - Vision smoke test: capture a single frame from `/dev/video0` (or mock) and call `vision_analyze`.

10. Documentation & migration notes
   - Update README, website docs, and guides (voice, tts, stt, vision) to point at `~/.jarvis` and the new `jarvis` CLI usage.
   - Add a migration guide for users: how to move `~/.hermes` → `~/.jarvis`, explain that `JARVIS_HOME` is now canonical, and provide an optional migration script to move config and data.

**Relevant files (primary targets)**
- `pyproject.toml` — change project name and console scripts
- `cli.py` — add `jarvis start` command that launches web UI + agent
- `hermes_constants.py` — change default home dir, environment var names (and add compatibility shim for `HERMES_HOME`)
- `hermes_cli/config.py` — update default paths and config loader for `~/.jarvis`
- `agent/system_prompt.py` and `agent/prompt_builder.py` — rewrite system prompt text to "Jarvis"
- `run_agent.py` and `agent/agent_init.py` — insert startup hook for Systems Online TTS
- `tui_gateway/` and `ui-tui/` — archive/disable; reference for WebSocket behavior
- `tui_gateway/server.py`, `tui_gateway/transport.py` — source-of-truth for `gateway/web_gateway.py`
- `gateway/schema.py` — use as JSON message contract for WS API
- `gateway/platform/*` — add `gateway/platform/jarvis_platform.py`
- `tools/vision_tools.py` — add camera capture helper, add config key `vision.camera.device`
- `tools/transcription_tools.py` — ensure local Whisper path; update docs for microphone capture
- `agent/tts_provider.py` and `agent/tts_registry.py` — create `agent/tts_providers/piper.py` and register provider
- `web_ui/` — new minimal SPA (index.html, app.js, styles.css)

**Verification**
1. Run unit test suite: `scripts/run_tests.sh` and fix rename fallout.
2. Start jarvis in dev mode: `jarvis start --dev-mode` and open `http://localhost:8765`. Port 8765 is fixed and will not change.
3. Connect UI, perform handshake, send a message; assert events in gateway logs and UI.
4. Run TTS: call `text_to_speech` tool with provider `piper` and confirm output audio file exists and is playable.
5. Run STT: transcribe a short audio file with `transcribe_audio()` local provider and confirm transcript accuracy.
6. Run vision: `capture_from_camera()` (or mock) + `vision_analyze` → confirm analysis JSON returned.
7. Confirm the startup greeting voice was emitted during agent startup and logged.

**Decisions & assumptions**
- We'll implement WebSocket gateway that serves static UI to keep architecture simple and self-contained.
- We will preserve function and module names where possible (avoid massive import refactors). The first release will make `JARVIS_HOME` the canonical env var; `HERMES_HOME` will not be honored. Documentation and a migration helper will be provided.
- For safety, TUI code will be disabled but not immediately deleted — it will be archived in `archived/tui/` to allow rollback.
- Case-sensitive search/replace will be used; changes touching third-party names and docs will be reviewed manually to avoid breaking external references.

**Further Considerations**
1. Authentication: the WS gateway needs a secure token handshake when exposed to networks. Recommend ephemeral token + local-only default (bind to 127.0.0.1). Option: support CORS + reverse-proxy in later iteration.
2. Packaging: consider new homebrew/packaging entries for `jarvis-agent` and update CI artifacts.
3. E2E tests: add automated integration tests that run the web UI headlessly (Puppeteer) to guard regressions.

---

If you approve this plan I will:
- Ask 2 quick alignment questions (port defaults, backward-compatibility policy for `HERMES_HOME`).
- Then I will produce a prioritized, step-by-step implementation checklist with exact file edits for each change so you or I can implement them safely.

