# Fagan's Ghost

A deterministic inspection ritual for AI-written code, with a human decision at the end.
[Try the hosted Inspection Room](https://himanshu748.github.io/fagans-ghost/).
[Judge proof and limits](PROOF.md).

**Someone has to read the code.** Fagan's Ghost gives developers, students and small teams a repeatable inspection ritual for AI-written changes: a Reader explains each unit, inspectors challenge it, a Scribe records the findings, and the human Author decides what to fix or accept.

A local, deterministic MCP server enforces the phases and keeps the record. The Inspection Room turns that record into a quiet séance around a table, with findings pinned to their code and a printable green-bar report alongside it.

[Try the hosted Inspection Room](https://himanshu748.github.io/fagans-ghost/) ·
[Watch the 1:43 demo](https://www.youtube.com/watch?v=01w_wCccRWY) ·
[Run locally](#open-the-inspection-room)

![The stage at event 31, with an excerpt from the Reader's actual U023 paraphrase and a highlighted seat](docs/screenshots/stage-desktop.png)

### See the evidence in three steps

For a guided replay, open the [Inspection Room homepage](https://himanshu748.github.io/fagans-ghost/) and choose **Replay the recorded inspection**. Read the role handoff and direct hook receipt (exit 2; commit count unchanged), then use **Show Author’s decision** and **Show follow-up event**. The replay is not a live Kiro run.

1. Open the [finding](https://himanshu748.github.io/fagans-ghost/?demo=finding). Expand **Source code and evidence** to see what the inspector flagged and why.
2. Choose **See the Author’s decision**. D001 remains **waived** as a false positive; it was not fixed.
3. Choose **See the follow-up checks**. The build and test outcomes are shown separately from the inspection verdict. Open **Report view** to trace the finding back to its reading and evidence.

The bundled inspection was recorded by Codex role agents using the real MCP server. The [Kiro hook experiments](KIRO_USAGE.md) are separate evidence. [View the Kiroween entry](https://devpost.com/software/fagan-s-ghost).

### How Kiro was used

The [spec](.kiro/specs/fagan-mcp/requirements.md) defines the inspection state machine and the [steering](.kiro/steering/inspection-ritual.md) gives each role its handoff. The [Kiro usage log](KIRO_USAGE.md) compares the spec-driven work with the exploratory work and separates observed CLI hook runs from unverified IDE configuration. The hosted inspection is a replay, not a new Kiro or MCP session.

[Kiroween build article](https://dev.to/himanshu_748/what-a-code-inspection-can-record-lcl) · [LinkedIn Social Blitz post](https://www.linkedin.com/feed/update/urn:li:activity:7532516484338663424/)

## Open the Inspection Room

Requires **Node.js 22.12 or newer**, npm and Git. From this repository:

```sh
npm ci
npm run build
npm run dev --workspace inspection-room
```

Open the local URL Vite prints, then choose **Enter the demo inspection**. Or choose **Open a report** and select `.fagan/inspections/insp-0001/report.json`. Uploaded files stay in the browser. No backend, account or model API is involved.

In **Report view**, **Download JSON** saves the original export bytes, so the file can be compared with the SHA-256 digest printed by the CLI export command.

To hand off one finding, use **Download finding receipt** in its defect card. The plain-text excerpt includes its file and line, the Reader's paraphrase when linked, the Author's disposition, and the follow-up result when recorded. Event numbers point back to the source JSON. It does not attach the full diff or dossier; review the excerpt for sensitive text before sharing.

In the report's **Defect log**, filter by recorded disposition to find open findings, fixes awaiting verification, verified fixes, or waivers. The filter changes only the finding cards and their keyboard navigation; the full export and report remain unchanged.

In the replay highlights, **See the Author’s decision** opens the recorded disposition; **See the follow-up checks** shows the subsequent check result. Passing checks do not turn a waived finding into a verified fix.

Open **Browse all events** for the full event picker and phases, or expand **Source code and evidence** to read the full paraphrase and see the diff. **Report view** opens the plain listing, where each finding links to its recorded reading, log, Author decision and follow-up when available. Reduced motion follows the operating system and can also be enabled in the viewer.

This checkout accepts `?demo=reading`, `?demo=finding`, `?demo=author`, and `?demo=followup` on the viewer URL. `?demo=decision` retains its original landing point at follow-up in the bundled record.

The bundled record is an actual inspection of this repository: 501 changed lines, 40 Reader paraphrases and one major finding, D001, concerning Git's attached `-C/path` option. The [verification note](docs/inspections/insp-0001-D001-verification.md) shows that Git rejects this syntax, so the human Author explicitly waived D001 as a false positive. It was conducted by **Codex role agents**, using the real MCP server after Kiro reached its usage limit. Its current phase is **Closed**: follow-up reran the build and tests successfully, with D001 retained as **waived**, not fixed or exorcised. See [the exported record](.fagan/inspections/insp-0001/report.json) and [Kiro usage](KIRO_USAGE.md) for provenance.

## Run an inspection in Kiro

Open this repository in Kiro after building it. The committed [MCP configuration](.kiro/settings/mcp.json) registers `fagan` using:

```json
{
  "mcpServers": {
    "fagan": {
      "command": "node",
      "args": ["packages/fagan-mcp/dist/cli.js", "serve"],
      "env": {},
      "disabled": false
    }
  }
}
```

This source-checkout configuration expects the repository as the working directory. Use the power setup below for another repository.

Select the **moderator** custom agent. Ask it to inspect a small, real change, naming its base and head revisions and explaining your intent. For example: “Inspect HEAD against WORKTREE. The change adds validation to the report loader. Keep me as the Author.” The server checks the actual build, tests and diff size before creating a record. The default limit is 1,500 changed lines; narrow a larger change into meaningful ranges instead of skipping checks.

Keep Author approval for `record_rework` on a per-call basis. Do not choose “Always allow”; the role agents are not the Author.

The ceremony is explicit:

1. **Planning and overview:** the Moderator opens the inspection and gets its packet.
2. **Preparation:** both inspectors read the units and their file-specific checklists.
3. **Meeting:** the Reader paraphrases each unit without judging; inspectors raise findings; only the Scribe logs defects. The Moderator cannot close the meeting until every unit has a reading.
4. **Rework:** you review findings, change the code and record each resolution as the Author. A waiver requires a written reason.
5. **Follow-up:** the server reruns the configured checks and verifies the recorded fixes. Every major must be verified or explicitly waived before the inspection closes.

The [manual ritual](.kiro/steering/inspection-ritual.md) contains the role handoffs. Three [hooks](.kiro/hooks/) suggest inspections after large changes, block Kiro shell commits with unresolved majors, and run follow-up after recorded rework. The suggestion asks for acknowledgment; it does not silently start a meeting.

To read the saved inspection in a terminal:

```sh
less .fagan/inspections/insp-0001/report.txt
```

To share a report from an inspection you ran, replace `YOUR_INSPECTION_ID` with
the ID printed when it started, then run this from the inspected repository after
building the CLI:

```sh
node /path/to/fagans-ghost/packages/fagan-mcp/dist/cli.js export YOUR_INSPECTION_ID --format html
```

Open the returned `report.html` path in a browser. The file includes source
excerpts and findings, so review its contents before sharing it.

For a new real inspection, `node scripts/mcp-call.mjs open_inspection '<JSON arguments>'` calls the same stdio server. Supply `role`, `title`, `base` and `head`. This starts an inspection. The participants then provide readings and findings. Metrics and export calls append to the inspection log, so use the saved reports when replaying the bundled demo. See [tool schemas and roles](packages/fagan-mcp/src/server/server.ts).

## Build and use the npm archive

From this checkout, build the CLI and inspect the package before using it elsewhere:

```sh
npm ci
npm run build --workspace fagan-mcp
node scripts/test-package.mjs
npm pack --workspace fagan-mcp
```

The check launches the packaged CLI and exports HTML from a disposable copy of the recorded inspection. It checks the printed hash and file size and leaves the original log intact. The archive contains the CLI, checklists and license. See the [package README](packages/fagan-mcp/README.md) for installing the archive and exporting a report from a target checkout.

## Bring the ritual to another repository

Build the power from this checkout:

```sh
npm run build
node scripts/build-power.mjs
```

In the **Kiro IDE**, use **Powers → Add Custom Power → Import power from folder**, then select `power/`. Invoke `fagan-setup` in the target repository. This native Kiro import and activation still need a live IDE verification; the setup script and local MCP installation have a separate passing scratch-repository test. Generated bundle files are not committed, so import the locally built folder rather than an unbuilt GitHub checkout.

You can also preview setup directly. Substitute absolute paths and the target repository's actual build and test commands:

```sh
node /absolute/fagans-ghost/power/skills/fagan-setup/scripts/setup.mjs \
  --target /absolute/target-repo \
  --build '["npm","run","build"]' \
  --test '["npm","test"]'
```

Inspect the plan, then repeat with `--apply` to install. Setup refuses conflicting files and symlink destinations, preserves other MCP servers, and backs up an existing MCP configuration before adding `fagan`. It copies the bundled server to `.fagan/bin/fagan.mjs` and the agents, hooks and steering to `.kiro/`. Reload Kiro afterward. The MCP backup is created with owner-only permissions and excluded by a target-local `.fagan/.gitignore`. It may contain credentials from the previous configuration; review it before staging `.fagan/` files.

The power contains setup and inspection skills. Setup registers a **workspace** MCP server because a power's default server working directory is its installation directory, not the repository being inspected. See [power verification](docs/power-verification.md) for tested boundaries.

## What keeps the record honest

`packages/fagan-mcp` is a strict TypeScript stdio MCP server with nine tools: `open_inspection`, `get_packet`, `record_reading`, `log_defect`, `close_meeting`, `record_rework`, `follow_up`, `metrics` and `export_report`. Its plain files live in `.fagan/inspections/<id>/`; the self-contained `fagan-report/1` export includes packet, readings, defects, events, check results and metrics.

Preparation and inspection rates use server-recorded phase timestamps. They include orchestration delays and are **not** measurements of attention, human reading speed or defect-detection effectiveness. Undefined rates remain null with an explanation. There is no eyes-on-time tracking and no shared code with Read Receipt.

A fixed finding is verified using passing configured checks and a change to its recorded file. This establishes that evidence, not proof that the defect is semantically eliminated. The human must assess the repair. Declared MCP roles are workflow assertions, not authenticated identities. Kiro's scoped permissions restrict the supplied agents, but a local user controls the repository and can call tools directly.

The commit hook covers supported literal Git command forms inside Kiro. It is not a shell security boundary and does not intercept commands in an ordinary terminal. Keep source reports private when they contain private code; hosting a report publishes its contents. Neither the server nor viewer calls an LLM; Kiro's own model access remains subject to the user's account limits.

### Commit gate scope

The gate is a guard against an agent's ordinary `git commit`, not a sandbox. These commits are known to pass it:

- Commands inside `sh -c '...'`, `bash -c`, `eval`, scripts, Makefiles, npm scripts and git aliases (the matcher sees only the outer command line).
- `cd <dir> && git commit`: the gate checks the shell tool's directory (`tool_input.cwd`, else the payload `cwd`), not the directory after `cd`.
- The shell tool's `cwd` parameter is used as written (relative to the payload `cwd`). Whether Kiro expands `~` or `$VAR` in that parameter was not tested; a value that is not inside a git repo falls back to the payload `cwd` repo, so a commit into another repo named that way passes when the payload `cwd` repo has no open major.
- A `-C`/`--chdir` word the shell expands, such as `git -C "$OTHER" commit`, `git -C "$(cat dir.txt)" commit` or `git -C repo* commit`, is checked against the shell tool's directory repo (then the payload `cwd` repo), not the directory it expands to (review v2 issue 1). When that repo has no open major, a commit into another repo written this way passes.
- `git --git-dir=<p>` or `--work-tree=<p>` pointing at another repo: the gate checks the repo found from the working directory.
- `env -S '<string>'` (`--split-string`), whose command is inside one word.
- Wrappers not in `WRAPPERS`, such as `chronic`, `ionice`, `flock` or `script -c`.
- Commits made by other git subcommands: `git merge`, `cherry-pick`, `revert`, `am`, `rebase`, `pull`, `stash` and plumbing such as `commit-tree`. FM-R16.2 defines a commit as the `commit` subcommand only.
- Payload problems fail open (FM-R16.5, review v1 issue 4): if a `PreToolUse` payload carries the command in neither `tool_input.command` nor `tool_input.cmd`, every commit passes with only a stderr warning. Experiment E2 in [docs/experiments.md](docs/experiments.md) recorded Kiro CLI V3 sending `tool_name` `execute_bash` with the command in `tool_input.command`, over ACP and headless, and the gate blocked a real `git commit --allow-empty` from the agent in a live ACP session. The IDE's payload was not recorded.
- Clients that do not turn hooks on: over ACP, Kiro CLI 3.3.0 loads `.kiro/hooks/*.json` only when the client's `initialize` sends `clientCapabilities._meta.kiro.hooks` `{ enabled: true, v2: true }`. An ACP client that does not runs no hooks, so the gate never runs.
- The tool call must match the hook's `shell` matcher. Shell tools that are not in the `shell` group are not gated.
- Commits that never pass through a Kiro hook at all: a human or CI job running `git commit`, an agent in another IDE, or a direct git call all bypass the gate by design — it exists to stop the ritual's own agents, not to police the repository.

[.kiro/specs/fagan-mcp/design.md](.kiro/specs/fagan-mcp/design.md) is the reference for this list; the comment in `src/core/gate.ts` points there.

## Develop and verify

```sh
npm test
npm run build
npm run test:e2e
npm run build:power
npm run test:power
npm run check:repo
```

The suite includes Vitest unit tests, fast-check properties linked to EARS requirements, an MCP contract test over stdio, and Playwright viewer tests. Browser tests may require `npx playwright install chromium`. The repository check guards `.kiro/` and the MIT license. These commands are local checks; they do not imply hosted CI or deployment has run.

Read [PLAN.md](PLAN.md) for the approved design, [.kiro/specs](.kiro/specs/) for requirements and tasks, and [experiments](docs/experiments.md) for observed failures and fixes. [KIRO_USAGE.md](KIRO_USAGE.md) separates real Kiro experiments from Codex implementation and outstanding IDE checks. Publication commands and remaining submission fields are in [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md).

## Why resurrect inspection?

Michael E. Fagan published *Design and code inspections to reduce errors in program development* in the **IBM Systems Journal** in 1976, 15(3), 182–211 ([DOI](https://doi.org/10.1147/sj.153.0182); [IBM reprint](https://userweb.cs.txstate.edu/~rp31/papersSQ/Fagan76.pdf)). This project adapts formal inspection into an agent ceremony. Its precise roles, phase names and thresholds are project choices, not claims that every detail appeared in that paper. No historical productivity or defect-removal percentage is claimed.

For **Kiroween 2026, Resurrection**, the creative idea is to give a demanding older practice a new interface and participants while keeping its human decision point. [The project story](DEVPOST_STORY.md) and [video shotlist](VIDEO_SHOTLIST.md) explain the intended demonstration.

## License and disclosures

Fagan's Ghost is [MIT licensed](LICENSE). No pre-existing application template or code from another hackathon entry was incorporated. The repository began with its project plan; the implementation was developed with Kiro and later continued with Codex after an explicit runtime switch. The real demonstration record identifies that switch.

Standard open-source development resources include the MCP TypeScript SDK, Zod, picomatch, TypeScript, Vite, Vitest, fast-check, esbuild, Playwright and axe-core. Pinned dependency versions are in `package-lock.json`, and bundled notices are in [power/THIRD_PARTY_NOTICES.txt](power/THIRD_PARTY_NOTICES.txt). The interface uses original CSS, system fonts and two locally bundled illustrations created with OpenAI image generation. Synthetic fixtures exist only in tests and isolated protocol experiments. The viewer's demo is copied from the real inspection export.
