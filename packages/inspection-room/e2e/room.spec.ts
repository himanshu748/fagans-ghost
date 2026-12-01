import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseReport, renderReportHtml } from "../../fagan-mcp/src/core/report.js";
const realText = readFileSync(
  new URL("../public/demo/report.json", import.meta.url),
  "utf8",
);

test("one click opens the documented handoff, direct hook stop and waiver", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Replay the recorded inspection" }).click();
  const path = page.getByRole("region", { name: "Recorded inspection in three steps" });
  await expect(path).toContainText("No new Kiro run");
  await expect(path).toContainText("The Logic inspector raised D001; the scribe logged it");
  await expect(path).toContainText("exited 2. Commit count remained 11 → 11");
  await path.getByRole("button", { name: "Show Author’s decision" }).click();
  await expect(path).toContainText("D001 was waived as a false positive, not fixed");
  await path.getByRole("button", { name: "Show follow-up event" }).click();
  await expect(path).toContainText("build: passed; tests: passed");
  await expect(page.getByRole("button", { name: "See the follow-up checks" })).toHaveAttribute("aria-current", "step");
});

test("the recorded inspection evidence shortcuts keep keyboard focus", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Replay the recorded inspection" }).click();
  const path = page.getByRole("region", { name: "Recorded inspection in three steps" });
  for (const name of ["Show Reader’s evidence", "Show Scribe’s entry", "Show Author’s decision", "Show follow-up event"]) {
    const shortcut = path.getByRole("button", { name });
    await shortcut.focus();
    await page.keyboard.press("Enter");
    await expect(shortcut).toBeFocused({ timeout: 1000 });
  }
});

test("the recorded inspection reveals and hides verdict evidence at its actual event", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Replay the recorded inspection" }).click();
  const path = page.getByRole("region", { name: "Recorded inspection in three steps" });
  const waiver = path.getByText(/D001 was waived as a false positive/);
  const checks = path.getByText(/build: passed; tests: passed/);
  await expect(waiver).toHaveCount(0);
  await expect(checks).toHaveCount(0);
  await page.getByRole("button", { name: "See the Author’s decision" }).click();
  await expect(waiver).toBeVisible();
  await expect(checks).toHaveCount(0);
  await path.getByRole("button", { name: "Show follow-up event" }).click();
  await expect(checks).toBeVisible();
  await path.getByRole("button", { name: "Show Reader’s evidence" }).click();
  await expect(waiver).toHaveCount(0);
  await expect(checks).toHaveCount(0);
});

test("landing can open the recorded finding directly", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Jump to the recorded finding" }).click();
  await expect(page.locator("summary").filter({ hasText: "Source code and evidence" })).toBeVisible();
  await expect(page.getByText("See the Author’s decision", { exact: true })).toBeVisible();
});

test("compare a checklist against the bundled decision and open linked evidence", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Compare reviews" }).click();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Compare reviews on one diff" })).toBeVisible();
  await main.getByRole("checkbox").first().check();
  await expect(main.locator(".review-compare pre").first()).toContainText("306");
  await expect(main.locator(".review-compare pre").first()).toContainText(/- 248 .*as string/);
  await expect(main.locator(".review-compare pre").first()).toContainText(/\+ 306 .*as ShellWord/);
  await main.getByText("2. Reveal the formal inspection", { exact: true }).click();
  await expect(main.getByText("D001 · Bound by the Author: waived", { exact: true })).toBeVisible();
  await expect(main.locator(".review-formal pre")).toContainText("False positive: Git requires a separate");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ fullPage: true, path: process.env.FEATURE_SCREENSHOTS
    ? `${process.env.FEATURE_SCREENSHOTS}/fagan-compare-${info.project.name}.png`
    : info.outputPath("comparison.png") });
  await main.getByRole("button", { name: "Author’s decision", exact: true }).click();
  await expect(main.getByRole("region", { name: "Inspection stage" })).toBeVisible();
});

test("replay shortcuts do not consume keys on the comparison", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Compare reviews" }).click();
  const summary = page.locator(".review-compare summary").first();
  await summary.focus();
  expect(await summary.evaluate((node) => ["ArrowDown", "ArrowRight", " "].every((key) =>
    node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })),
  ))).toBe(true);
  await expect(summary).toBeFocused();
});

test("comparison keeps answers and disclosures after motion and report changes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Compare reviews" }).click();
  const comparison = page.locator(".review-compare");
  await comparison.getByRole("checkbox").first().check();
  await comparison.locator("summary").first().click();
  await comparison.locator(".review-formal summary").click();
  await page.getByLabel("Reduce motion").click();
  await expect(comparison.getByRole("checkbox").first()).toBeChecked();
  await page.getByRole("button", { name: "Report view" }).click();
  await page.getByRole("button", { name: "Room view" }).click();
  await expect(comparison.getByRole("checkbox").first()).toBeChecked();
  await expect(comparison.locator("details").first()).not.toHaveAttribute("open");
  await expect(comparison.locator(".review-formal")).toHaveAttribute("open", "");
});

test("keyboard navigation skips the visually hidden report input", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shortcuts ?" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Enter the demo inspection →" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Jump to the recorded finding" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Open a report" })).toBeFocused();

  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  await (await chooser).setFiles({
    name: "review.json",
    mimeType: "application/json",
    buffer: Buffer.from(realText),
  });
  await expect(page.getByRole("region", { name: "Inspection stage" })).toBeVisible();
});

test("keyboard focus stays in the replay transport at both endpoints", async ({ page }) => {
  await page.goto("/?demo=decision");
  const controls = page.getByRole("region", { name: "Playback controls" });
  const scrubber = controls.getByRole("slider", { name: "Replay position" });
  const previous = controls.getByRole("button", { name: "← Previous" });
  const next = controls.getByRole("button", { name: "Next →" });

  await scrubber.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(controls.locator(".event-count")).toHaveText("59 / 59 · Metrics measured");
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused({ timeout: 2000 });

  await scrubber.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect(controls.locator(".event-count")).toHaveText("1 / 59 · Inspection opened");
  await expect(previous).toBeDisabled();
  await expect(next).toBeFocused({ timeout: 2000 });
});

test("keyboard focus stays on the selected event in the replay ledger", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "The replay ledger is hidden at compact widths.");
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the demo inspection →" }).click();
  const stage = page.getByRole("region", { name: "Inspection stage" });
  const second = stage.getByRole("button", { name: /\b2\. Packet consulted/ });
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(second).toHaveAttribute("aria-current", "step");
  await expect(second).toBeFocused({ timeout: 2000 });
  await page.keyboard.press("Tab");
  const third = stage.getByRole("button", { name: /\b3\. Packet consulted/ });
  await expect(third).toBeFocused({ timeout: 2000 });
  await page.keyboard.press("Enter");
  await expect(third).toHaveAttribute("aria-current", "step");
  await expect(third).toBeFocused({ timeout: 2000 });
});

test("Space operates the disclosure controls without starting replay", async ({ page }) => {
  await page.goto("/?demo=reading");
  const controls = page.getByRole("region", { name: "Playback controls" });
  const play = controls.getByRole("button", { name: "Play" });
  await expect(play).toBeVisible();

  for (const label of ["Browse all events", "Source code and evidence"]) {
    const summary = page.locator("summary").filter({ hasText: label });
    const disclosure = summary.locator("..");
    await summary.focus();
    await page.keyboard.press("Space");
    await expect(disclosure).toHaveAttribute("open", "", { timeout: 2000 });
    await expect(summary).toBeFocused();
    await expect(play).toBeVisible();
    await page.keyboard.press("Space");
    await expect(disclosure).not.toHaveAttribute("open", "");
  }

  await page.locator("main").focus();
  await page.keyboard.press("Space");
  await expect(controls.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("Space scrolls focused source code without starting replay", async ({ page }) => {
  await page.goto("/?demo=reading");
  await page.locator("summary").filter({ hasText: "Source code and evidence" }).click();
  const source = page.getByRole("region", { name: /^Code for / });
  await source.evaluate((panel) => { panel.style.maxHeight = "96px"; });
  await source.focus();
  await page.keyboard.press("Space");

  await expect(source).toBeFocused();
  await expect.poll(() => source.evaluate((panel) => panel.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Play replay" })).toBeVisible();
});

test("inspecting source code pauses replay without losing focus", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 28, 12) });
  await page.clock.pauseAt(new Date(2026, 10, 28, 12, 1));
  await page.goto("/?demo=reading");
  await page.locator("summary").filter({ hasText: "Source code and evidence" }).click();
  const controls = page.getByRole("region", { name: "Playback controls" });
  const event = await controls.locator(".event-count").textContent();
  await controls.getByRole("button", { name: "Play replay" }).click();
  await expect(controls.getByRole("button", { name: "Pause" })).toBeVisible();

  const code = page.getByRole("region", { name: /^Code for / });
  await code.focus();
  await page.clock.fastForward(3000);
  await expect(code).toBeFocused();
  await expect(controls.locator(".event-count")).toHaveText(event ?? "");
  await expect(controls.getByRole("button", { name: "Play replay" })).toBeVisible();
});

test("the event picker stays open for interaction while replay is running", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 28, 12) });
  await page.clock.pauseAt(new Date(2026, 10, 28, 12, 1));
  await page.goto("/?demo=reading");
  await page.locator("summary").filter({ hasText: "Browse all events" }).click();
  const controls = page.getByRole("region", { name: "Playback controls" });
  await controls.getByRole("button", { name: "Play replay" }).click();
  const picker = controls.getByLabel("Jump to event");
  await picker.evaluate((element) => element.setAttribute("data-original-picker", "true"));
  await picker.focus();
  await page.clock.fastForward(3000);

  await expect(picker).toBeFocused();
  await expect(picker).toHaveAttribute("data-original-picker", "true");
  await expect(controls.getByRole("button", { name: "Play replay" })).toBeVisible();
  await picker.selectOption("0");
  await expect(controls.locator(".event-count")).toHaveText("1 / 59 · Inspection opened");
});

test("the replay position slider pauses playback and stays usable", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 28, 12) });
  await page.clock.pauseAt(new Date(2026, 10, 28, 12, 1));
  await page.goto("/?demo=reading");
  const controls = page.getByRole("region", { name: "Playback controls" });
  const event = await controls.locator(".event-count").textContent();
  await controls.getByRole("button", { name: "Play replay" }).click();
  const position = controls.getByRole("slider", { name: "Replay position" });
  await position.evaluate((element) => element.setAttribute("data-original-slider", "true"));
  await position.focus();
  await page.clock.fastForward(3000);

  await expect(position).toBeFocused();
  await expect(position).toHaveAttribute("data-original-slider", "true");
  await expect(controls.locator(".event-count")).toHaveText(event ?? "");
  await expect(controls.getByRole("button", { name: "Play replay" })).toBeVisible();
  await position.press("Home");
  await expect(controls.locator(".event-count")).toHaveText("1 / 59 · Inspection opened");
});

test("JSON download preserves the bundled export and a replacement's original bytes", async ({ page }) => {
  const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  const downloadDigest = async () => {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    return digest(readFileSync((await (await pending).path())!));
  };

  await page.goto("/?demo=decision");
  await page.getByRole("button", { name: "Report view" }).click();
  expect(await downloadDigest()).toBe(digest(Buffer.from(realText)));

  const replacement = JSON.parse(realText);
  replacement.inspection.title = "Test-only replacement inspection";
  const original = Buffer.from(`\uFEFF${JSON.stringify(replacement)}\r\n`);
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "replacement.json",
    mimeType: "application/json",
    buffer: original,
  });
  await expect(page.getByRole("heading", { name: "Test-only replacement inspection" })).toBeVisible();
  expect(await downloadDigest()).toBe(digest(original));
});

test("finding receipt cites the waiver and follow-up separately", async ({ page }) => {
  const report = parseReport(realText);
  await page.goto("/?demo=decision");
  await page.getByRole("button", { name: "Report view" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download finding receipt for D001" }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("insp-0001-D001.txt");
  const receipt = readFileSync((await file.path())!, "utf8");
  const defect = report.defects.defects.find((item) => item.id === "D001")!;
  const event = report.events.find((item) => item.tool === "log_defect" && item.data["defect_id"] === "D001")!;
  expect(receipt).toContain(`Source: ${defect.location.file}:${defect.location.lineStart}`);
  expect(receipt).toContain("Reader’s paraphrase (R023)");
  expect(receipt).toContain(`#${event.seq} · Finding logged · ${event.at}`);
  expect(receipt).toContain("Author’s decision: waived");
  expect(receipt).toContain("finding recorded as waived. Build: passed; tests: passed.");
  expect(receipt).not.toContain("fixed and verified");
});

test("standalone HTML keeps source indentation and fits the viewport", async ({ page }) => {
  await page.setContent(renderReportHtml(parseReport(realText)));
  const whitespace = await page.locator("td code").evaluateAll((lines) => {
    const indented = lines.find((line) => /^ {2,}\S/.test(line.textContent ?? ""));
    return indented ? getComputedStyle(indented).whiteSpace : null;
  });
  expect(whitespace).toBe("pre-wrap");
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
});

test("a failed upload lets readers return to the same inspection moment", async ({ page }) => {
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.goto("/?demo=decision");
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{broken"),
  });
  await expect(page.getByRole("alert")).toContainText("The record could not be opened");
  const resume = page.getByRole("button", { name: "Return to current report" });
  await resume.focus();
  await page.keyboard.press("Enter");

  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});

test("malformed UTF-8 cannot silently change source evidence", async ({ page }) => {
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.goto("/?demo=decision");
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  const replacement = JSON.parse(realText);
  replacement.packet.units[0].lines[0].text = "SYNTHETIC_SOURCE_MARKER";
  const bytes = Buffer.from(JSON.stringify(replacement));
  bytes[bytes.indexOf("SYNTHETIC_SOURCE_MARKER")] = 0x80;
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "damaged.json",
    mimeType: "application/json",
    buffer: bytes,
  });

  await expect(page.getByRole("alert")).toContainText("Report is not valid UTF-8");
  await page.getByRole("button", { name: "Return to current report" }).click();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
});

test("canceling a replacement upload preserves the current inspection moment", async ({ page }) => {
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.goto("/?demo=decision");
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function (this: File) {
      if (this.name !== "replacement.json") return read.call(this);
      await new Promise<void>((resolve) => {
        window.addEventListener("test-release-replacement", () => resolve(), { once: true });
      });
      const text = await read.call(this);
      window.dispatchEvent(new Event("test-replacement-read"));
      return text;
    };
  });
  const replacement = JSON.parse(realText);
  replacement.inspection.title = "Replacement inspection";
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "replacement.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(replacement)),
  });
  await page.getByRole("button", { name: "Cancel loading" }).click();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();

  await page.evaluate(() => new Promise<void>((resolve) => {
    window.addEventListener("test-replacement-read", () => resolve(), { once: true });
    window.dispatchEvent(new Event("test-release-replacement"));
  }));
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Replacement inspection" })).toHaveCount(0);
});

test("keyboard focus follows a pending demo and its cancellation", async ({ page }) => {
  await page.route("**/demo/report.json", () => {});
  await page.goto("/");
  const entry = page.getByRole("button", { name: /Enter the demo inspection/ });
  await entry.focus();
  await page.keyboard.press("Enter");

  const cancel = page.getByRole("button", { name: "Cancel loading" });
  await expect(cancel).toBeFocused({ timeout: 2000 });
  const initialControl = await cancel.elementHandle();
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  await page.emulateMedia({ reducedMotion: reduced ? "no-preference" : "reduce" });
  await expect.poll(() => initialControl!.evaluate((control) => control.isConnected)).toBe(false);
  await expect(cancel).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(entry).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});

test("a timed-out replacement cannot replace the current inspection", async ({ page }) => {
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.goto("/?demo=decision");
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await page.clock.install();
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function (this: File) {
      if (this.name !== "slow.json") return read.call(this);
      await new Promise<void>((resolve) => {
        window.addEventListener("test-release-slow-report", () => resolve(), { once: true });
      });
      const text = await read.call(this);
      window.dispatchEvent(new Event("test-slow-report-read"));
      return text;
    };
  });
  const replacement = JSON.parse(realText);
  replacement.inspection.title = "Slow replacement inspection";
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "slow.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(replacement)),
  });
  await expect(page.getByRole("button", { name: "Cancel loading" })).toBeVisible();
  await page.clock.fastForward(20_001);
  await expect(page.getByRole("alert")).toContainText("Loading stopped or timed out", { timeout: 2000 });
  await page.getByRole("button", { name: "Return to current report" }).click();
  await page.evaluate(() => new Promise<void>((resolve) => {
    window.addEventListener("test-slow-report-read", () => resolve(), { once: true });
    window.dispatchEvent(new Event("test-release-slow-report"));
  }));
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Slow replacement inspection" })).toHaveCount(0);
});

test("returning home from Report view starts the next demo in the inspection room", async ({ page }) => {
  await page.goto("/?demo=decision");
  const view = page.getByRole("button", { name: "Report view" });
  await view.click();
  await expect(page.getByRole("region", { name: "Green-bar listing" })).toBeVisible();
  await page.getByRole("button", { name: "Fagan's Ghost", exact: true }).click();

  await expect(view).toBeDisabled();
  await page.getByRole("button", { name: "Enter the demo inspection" }).click();
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await expect(stage.getByRole("heading", { name: "A code change under review" })).toBeVisible();
  await expect(view).toBeEnabled();
});

test("bundled evidence links open at the requested inspection moment", async ({ page }) => {
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.goto("/?demo=reading");
  await expect(stage.locator(".reading-id")).toHaveText("R023");

  await page.goto("/?demo=finding");
  await expect(stage.getByRole("heading", { name: "A possible problem" })).toBeVisible();

  await page.goto("/?demo=author");
  await expect(stage.getByRole("heading", { name: "The Author responds" })).toBeVisible();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  await page.goto("/?demo=followup");
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "See the follow-up checks" })).toHaveAttribute("aria-current", "step");

  await page.goto("/?demo=decision");
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
});

test("inspection highlights separate the human decision from its follow-up checks", async ({ page }) => {
  await page.goto("/?demo=finding");
  const highlights = page.getByRole("navigation", { name: "Inspection highlights" });
  const stage = page.getByRole("region", { name: "Inspection stage" });
  const decision = highlights.getByRole("button", { name: "See the Author’s decision" });
  await decision.click();
  await expect(decision).toHaveAttribute("aria-current", "step");
  await expect(stage.getByRole("heading", { name: "The Author responds" })).toBeVisible();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  const followup = highlights.getByRole("button", { name: "See the follow-up checks" });
  await followup.click();
  await expect(followup).toHaveAttribute("aria-current", "step");
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
});

test("a closed inspection distinguishes failed and skipped checks from its exit result", async ({ page }) => {
  const report = parseReport(realText);
  const attempt = report.followup.attempts[0]!;
  attempt.checks.build = { ran: true, passed: false, exitCode: 1, durationMs: 10 };
  attempt.checks.tests = { ran: false, passed: false, exitCode: null, durationMs: null };
  await page.goto("/");
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "failed-and-skipped-checks.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(report)),
  });
  await page.getByRole("button", { name: "See the follow-up checks" }).click();
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
  await expect(stage.getByText("Build: failed", { exact: true })).toBeVisible();
  await expect(stage.getByText("Tests: not run", { exact: true })).toBeVisible();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
});

test("the Author's recorded fix note is visible on the decision and its linked finding", async ({ page }) => {
  const note = "Changed the parser to use Git's separate directory argument.";
  const report = parseReport(realText);
  Object.assign(report.rework.items[0]!, { resolution: "fixed", note, reason: null });
  const decision = report.events.find((event) => event.tool === "record_rework")!;
  decision.data["items"] = [{ defect_id: "D001", resolution: "fixed", note, reason: null }];
  report.followup.attempts[0]!.defects[0]!.status = "verified";
  await page.goto("/");
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "author-fix.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(report)),
  });
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.getByRole("button", { name: "See the Author’s decision" }).click();
  await expect(stage.getByText(note, { exact: true })).toBeVisible();
  await stage.getByRole("button", { name: "See the finding in the code" }).click();
  await expect(page.getByRole("article", { name: "D001, major defect" }).getByText(`Author's fix note: ${note}`)).toBeVisible();
});

test("a later Author event shows and links its own finding rather than the first fix", async ({ page }) => {
  const report = parseReport(realText);
  const first = report.defects.defects[0]!;
  const firstFinding = report.events.find((event) => event.tool === "log_defect")!;
  const firstDecision = report.events.find((event) => event.tool === "record_rework")!;
  const firstNote = "Fixed the first command.";
  const secondNote = "Fixed the second command.";
  const firstFix = { defect_id: "D001", resolution: "fixed", note: firstNote, reason: null };
  const secondFix = { ...firstFix, defect_id: "D002", note: secondNote };
  report.defects.defects.push({ ...first, id: "D002", description: "Second finding" });
  report.events.splice(firstFinding.seq, 0, { ...firstFinding, data: { ...firstFinding.data, defect_id: "D002" } });
  firstDecision.data["items"] = [firstFix];
  const secondDecision = {
    ...firstDecision, at: new Date(Date.parse(firstDecision.at) + 1).toISOString(), data: { items: [secondFix] },
  };
  report.events.splice(report.events.indexOf(firstDecision) + 1, 0, secondDecision);
  report.events.forEach((event, index) => { event.seq = index + 1; });
  report.rework.items = [firstFix, secondFix].map((fix, index) => ({
    defectId: fix.defect_id, resolution: "fixed", note: fix.note, reason: null,
    recordedAt: index === 0 ? firstDecision.at : secondDecision.at,
  }));

  await page.goto("/");
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "separate-author-fixes.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(report)),
  });
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await page.getByRole("button", { name: "See the Author’s decision" }).click();
  await expect(stage.getByText(firstNote, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(stage.getByText(secondNote, { exact: true })).toBeVisible();
  await expect(stage.getByText(firstNote, { exact: true })).toHaveCount(0);
  await stage.getByRole("button", { name: "See the finding in the code" }).click();
  await expect(page.getByRole("article", { name: "D002, major defect" })).toBeFocused();
});

test("retrying a remote report preserves the requested evidence link", async ({ page }) => {
  let requests = 0;
  await page.route("**/demo/report.json", async (route) => {
    requests++;
    if (requests === 1) await route.fulfill({ status: 503 });
    else await route.continue();
  });
  await page.goto("/?demo=decision");
  await expect(page.getByRole("alert").getByText(/HTTP 503/)).toBeVisible();
  await page.getByRole("button", { name: "Retry report" }).click();
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
  expect(requests).toBe(2);
});

test("retrying also recovers when a report download is interrupted after headers", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let interrupted = false;
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (interrupted || !url.endsWith("/demo/report.json")) return fetch(input, init);
      interrupted = true;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("{"));
        },
        pull(controller) {
          controller.error(new TypeError("Connection interrupted"));
        },
      });
      return Promise.resolve(new Response(body));
    };
  });
  await page.goto("/?demo=decision");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Retry report" }).click();
  await expect(page.getByRole("region", { name: "Inspection stage" }).getByText("The Author waived D001.")).toBeVisible();
});

test("a finding links from the report to its exact evidence in the replay", async ({ page }) => {
  await page.goto("/?demo=finding");
  const report = page.getByRole("button", { name: "Report view" });
  const stage = page.getByRole("region", { name: "Inspection stage" });
  const trail = page.getByRole("navigation", { name: "D001 replay evidence" });
  await report.click();
  await trail.getByRole("button", { name: "Reader’s paraphrase" }).click();
  await expect(stage.getByRole("heading", { name: "Read the change" })).toBeFocused();
  await expect(stage.locator(".reading-id")).toHaveText("R023");
  await expect(page.getByLabel("Reading unit", { exact: true })).toHaveValue("U023");
  await expect(page.getByRole("article", { name: "D001, major defect" })).toHaveCount(0);

  await report.click();
  await trail.getByRole("button", { name: "Finding logged" }).click();
  await expect(stage.getByRole("heading", { name: "A possible problem" })).toBeFocused();
  await expect(page.getByRole("article", { name: "D001, major defect" })).toContainText("Open");

  await report.click();
  await trail.getByRole("button", { name: "Author’s decision" }).click();
  await expect(stage.getByRole("heading", { name: "The Author responds" })).toBeFocused();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();

  await report.click();
  await trail.getByRole("button", { name: "Follow-up result" }).click();
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeFocused();
  await expect(page.getByRole("article", { name: "D001, major defect" })).toContainText("Bound by the Author: waived");
});

test("ArrowDown opens the decision's finding in its source code", async ({ page }) => {
  await page.goto("/?demo=decision");
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await page.getByRole("main").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("article", { name: "D001, major defect" })).toBeFocused();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
});

test("finding shortcuts move across reading units and wrap in room and report views", async ({ page }) => {
  const sample = JSON.parse(realText);
  const first = sample.defects.defects[0];
  const secondUnit = sample.packet.units[0];
  const secondLine = secondUnit.lines.find((line: { newNo: number | null }) => line.newNo !== null);
  const event = sample.events.find((entry: { tool: string }) => entry.tool === "log_defect");
  sample.defects.defects.push({
    ...first,
    id: "D002",
    unitId: secondUnit.id,
    location: { ...first.location, file: secondUnit.file, lineStart: secondLine.newNo, lineEnd: secondLine.newNo },
    description: "Test-only second finding",
  });
  sample.events.splice(event.seq, 0, {
    ...event,
    data: { ...event.data, defect_id: "D002", unit_id: secondUnit.id },
  });
  sample.events.forEach((entry: { seq: number }, index: number) => { entry.seq = index + 1; });

  await page.goto("/");
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "test-findings.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sample)),
  });
  const guide = page.getByRole("navigation", { name: "Inspection highlights" });
  await guide.getByRole("button", { name: "See the follow-up checks" }).click();
  await expect(page.getByRole("link", { name: "Read the Git test and the human Author’s decision" })).toHaveCount(0);
  const firstCard = page.getByRole("article", { name: "D001, major defect" });
  const secondCard = page.getByRole("article", { name: "D002, major defect" });
  await page.keyboard.press("ArrowUp");
  await expect(secondCard).toBeFocused();
  await expect(page.getByLabel("Reading unit", { exact: true })).toHaveValue(secondUnit.id);
  await page.keyboard.press("ArrowDown");
  await expect(firstCard).toBeFocused();
  await expect(page.getByLabel("Reading unit", { exact: true })).toHaveValue(first.unitId);
  await page.keyboard.press("ArrowUp");
  await expect(secondCard).toBeFocused();

  await page.getByRole("button", { name: "Report view" }).click();
  await page.keyboard.press("ArrowDown");
  await expect(firstCard).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(secondCard).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(firstCard).toBeFocused();
});

test("the defect log filter keeps waivers distinct from verified fixes", async ({ page }) => {
  await page.goto("/?demo=followup");
  await page.getByRole("button", { name: "Report view" }).click();
  const select = page.getByLabel("Finding disposition");
  const finding = page.getByRole("article", { name: "D001, major defect" });
  await expect(finding).toBeVisible();
  await select.selectOption({ label: "Fixed and verified" });
  await expect(select).toBeFocused();
  await expect(finding).toBeHidden();
  await expect(page.getByText("No findings match this disposition.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Green-bar listing" })).toContainText("D001");
  await select.selectOption({ label: "Waived" });
  await expect(page.getByRole("main").getByText("Showing 1 of 1 findings.")).toBeVisible();
  await expect(finding).toContainText("Bound by the Author: waived");
  await page.getByRole("main").focus();
  await page.keyboard.press("ArrowDown");
  await expect(finding).toBeFocused();
  await page.getByLabel("Choose inspection report").setInputFiles({
    name: "another-report.json", mimeType: "application/json", buffer: Buffer.from(realText),
  });
  await expect(select.locator("option:checked")).toHaveText("All findings");
});

test("print shows every finding regardless of the on-screen filter", async ({ page }) => {
  await page.goto("/?demo=followup");
  await page.getByRole("button", { name: "Report view" }).click();
  const select = page.getByLabel("Finding disposition");
  const finding = page.getByRole("article", { name: "D001, major defect" });
  await select.selectOption({ label: "Fixed and verified" });
  await expect(finding).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(finding).toBeVisible({ timeout: 2000 });
  await expect(select).toBeHidden();
  await expect(page.getByText("No findings match this disposition.")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await expect(select.locator("option:checked")).toHaveText("Fixed and verified");
  await expect(finding).toBeHidden();
});

test("filter changes announce counts in the persistent live region", async ({ page }) => {
  await page.goto("/?demo=followup");
  await page.getByRole("button", { name: "Report view" }).click();
  const status = await page.locator('[role="status"][aria-live="polite"]').elementHandle();
  const select = page.getByLabel("Finding disposition");
  await select.selectOption({ label: "Fixed and verified" });
  expect(await status.evaluate((el) => [el.isConnected, el.textContent])).toEqual([true, "Showing 0 of 1 findings."]);
  await select.selectOption({ label: "Waived" });
  expect(await status.evaluate((el) => [el.isConnected, el.textContent])).toEqual([true, "Showing 1 of 1 findings."]);
});

test("actual exported inspection: entry, replay, report, keyboard, mobile and contrast", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Someone has to read the code." }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `test-results/landing-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Enter the demo inspection" }).click();
  await expect(
    page.getByRole("heading", {
      name: "fagan-mcp review v2 fixes (Codex roles)",
    }),
  ).toBeVisible();
  await expect(page.locator(".phase-banner")).toContainText(
    "Inspection closed",
  );
  const guide = page.getByRole("navigation", { name: "Inspection highlights" });
  const stage = page.getByRole("region", { name: "Inspection stage" });
  await expect(stage.getByRole("heading", { name: "A code change under review" })).toBeVisible();
  await guide.getByRole("button", { name: "Read the change" }).click();
  await expect(stage.locator(".seat.active")).toContainText("Reader");
  await expect(stage.locator(".reading-id")).toHaveText("R023");
  await guide.getByRole("button", { name: "Review the finding" }).click();
  await expect(stage.getByRole("heading", { name: "A possible problem" })).toBeVisible();
  await expect(stage.getByText("The Author waived D001.")).toHaveCount(0);
  await guide.getByRole("button", { name: "See the follow-up checks" }).click();
  await expect(stage.getByText("The Author waived D001.")).toBeVisible();
  await expect(stage.getByText(/A proposed fix passed 14 tests/)).toBeVisible();
  await expect(stage.getByRole("link", { name: "Read the Git test and the human Author’s decision" })).toHaveAttribute("href", /insp-0001-D001-verification\.md$/);
  await expect(stage.getByRole("heading", { name: "Follow-up passed" })).toBeVisible();
  const findingLink = page.getByRole("button", { name: /D001 · major/ });
  await expect(findingLink).toHaveCount(0);
  const scrubber = page.getByRole("slider", { name: "Replay position" });
  await scrubber.focus();
  await page.keyboard.press("End");
  await expect(page.locator(".event-count")).toHaveText("59 / 59 · Metrics measured");
  await expect(scrubber).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.locator(".event-count")).toHaveText("1 / 59 · Inspection opened");
  await expect(findingLink).toHaveCount(0);
  await guide.getByRole("button", { name: "Read the change" }).click();
  await page.getByLabel("Reduce motion").check();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.getByRole("button", { name: "Play replay" })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `test-results/stage-${info.project.name}.png` });
  await stage.getByRole("button", { name: "Read the full paraphrase" }).click();
  await expect(page.locator(".reading-desk .paraphrase")).toContainText("takes a separate value");
  await page.getByText("Browse all events", { exact: true }).click();
  const phases = page.getByRole("navigation", { name: "Recorded phases" });
  expect(await phases.evaluate((rail) => rail.scrollWidth <= rail.clientWidth)).toBe(true);
  const rework = phases.getByRole("button", { name: "Jump to Rework" });
  await rework.focus();
  await page.keyboard.press("Enter");
  await expect(rework).toBeFocused();
  await expect(rework).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".event-count")).toHaveText("54 / 59 · Meeting closed");
  await expect(page.locator(".reading-desk .phase-banner")).toHaveCount(0);
  await phases.getByRole("button", { name: "Jump to Closed" }).click();
  await expect(page.locator(".event-count")).toHaveText("58 / 59 · Follow-up");
  await expect(page.locator(".reading-desk .phase-banner")).toContainText("Follow-up passed");
  await findingLink.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article", { name: "D001, major defect" })).toBeFocused();
  await expect(page.getByLabel("Reading unit", { exact: true })).toHaveValue("U023");
  await expect(page.locator(".event-count")).toHaveText("58 / 59 · Follow-up");
  await page.getByRole("button", { name: /57 Author records rework/ }).click();
  await expect(page.locator(".event-count")).toHaveText("57 / 59 · Author records rework");
  await expect(page.locator(".reading-desk .phase-banner")).toHaveCount(0);
  await page.getByLabel("Jump to event").selectOption("30");
  await expect(stage.getByRole("heading", { name: "Read the change" })).toBeVisible();
  await expect(stage.locator(".seat.active")).toContainText("Reader");
  await expect(stage.locator(".paraphrase")).not.toContainText("has not spoken");
  await page.getByLabel("Reduce motion").check();
  expect(
    await page
      .locator(".replay-scene .paraphrase")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  const beforeStep = await page.locator('.event-count').textContent();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.event-count')).not.toHaveText(beforeStep!);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.event-count')).toHaveText(beforeStep!);
  await page.keyboard.press("r");
  await expect(
    page.getByRole("heading", { name: "The inspection record" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Defect log", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".ghost").first()).toContainText("D001");
  await expect(page.locator(".ghost").first()).toContainText("Bound by the Author: waived");
  await expect(page.locator(".ghost").first()).toContainText("False positive: Git requires a separate -C argument and rejects the alleged attached form");
  await expect(page.locator(".ghost.verified")).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `test-results/report-${info.project.name}.png`,
    fullPage: false,
  });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON' }).click();
  expect(JSON.parse(readFileSync((await (await download).path())!, 'utf8'))).toEqual(JSON.parse(realText));
  await page.emulateMedia({ media: 'print' });
  expect(await page.locator('.greenbar').evaluate(e => getComputedStyle(e).overflow)).toBe('visible');
  await page.emulateMedia({ media: 'screen' });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Room view" }).click();
  const eventPicker = page.getByLabel("Jump to event");
  await phases.getByRole("button", { name: "Jump to Closed" }).click();
  await page.getByLabel("Reading unit", { exact: true }).selectOption("U023");
  await expect(
    page.getByRole("article", { name: "D001, major defect" }),
  ).toBeVisible();
  await expect(page.locator(".reading-desk .phase-banner")).toContainText("Follow-up passed");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const waiver = page.locator(".ghost p").filter({ hasText: "Author's waiver" });
  await waiver.scrollIntoViewIfNeeded();
  await expect(waiver).toBeInViewport();
  await page.screenshot({
    path: `test-results/room-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Shortcuts ?" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  const finalEventValue = await eventPicker.locator("option").last().getAttribute("value");
  await eventPicker.selectOption(finalEventValue ?? "0");
  await page.getByRole('button', { name: 'Play replay' }).click();
  await expect(page.locator('.event-count')).toContainText(/^1 \/ /);
  await expect(page.locator('.event-count')).not.toContainText(/^1 \/ /, { timeout: 5000 });
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  expect(errors).toEqual([]);
});

test("upload and failures preserve untrusted strings as text", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Choose inspection report")
    .setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from("oops"),
    });
  await expect(
    page.getByRole("heading", { name: "The record could not be opened" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to load screen" }).click();
  const synthetic = JSON.parse(realText);
  synthetic.inspection.title = '<img src=x onerror="window.injected=true">';
  await page
    .getByLabel("Choose inspection report")
    .setInputFiles({
      name: "test-only.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(synthetic)),
    });
  await expect(
    page.getByRole("heading", { name: synthetic.inspection.title }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => Reflect.get(window, "injected")),
  ).toBeUndefined();
  expect(await page.locator("main img").count()).toBe(0);
  await page.goto("/?report=https://example.net/report.json");
  await expect(page.getByRole("alert")).toContainText("Only report URLs");
  await page.route("**/missing.json", (route) =>
    route.fulfill({ status: 404, body: "Missing" }),
  );
  await page.goto("/?report=missing.json");
  await expect(page.getByRole("alert")).toContainText("HTTP 404");
});
