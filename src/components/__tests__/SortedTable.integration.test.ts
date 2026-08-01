import { describe, expect, it } from "bun:test";
import { makeSummary, zeroUsage } from "../../compute.fixtures";
import type { StatsSummary, TimeRange } from "../../types";
import { makeMockTUI, makeRangeSelector, makeTheme } from "../components.fixtures";
import { Dashboard } from "../Dashboard";
import { allRanges, mapAllSummaries } from "../Dashboard.test";
import { SortedTable } from "../SortedTable";

const CURSOR = SortedTable.DEFAULT_CURSOR_CHAR;
const mockTui = makeMockTUI();

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

describe("Dashboard → Models → SortedTable arrow key integration", () => {
  /** Check if any line contains cursor and a model name substring. */
  function cursorOnModel(lines: string[], model: string): boolean {
    return lines.some((l) => l.includes(CURSOR) && l.includes(model));
  }

  it("initial cursor on first model", () => {
    const summary = {
      ...makeSummary(),
      models: [
        { model: "alpha-model", calls: 100, provider: "p1", usage: zeroUsage(10) },
        { model: "beta-model", calls: 50, provider: "p2", usage: zeroUsage(5) },
      ],
    };
    const dash = new Dashboard(
      mapAllSummaries(allRanges, summary),
      makeTheme(),
      mockTui,
      null,
      makeRangeSelector(makeTheme()),
    );

    // Navigate to Models tab
    dash.handleInput("\x1b[C"); // → Languages
    dash.handleInput("\x1b[C"); // → Models
    const lines = dash.render(80);

    // Model column is 6-char fill at width 80 — only first word visible
    expect(cursorOnModel(lines, "Alpha")).toBe(true);
    expect(cursorOnModel(lines, "Beta")).toBe(false);
  });

  it("down arrow moves cursor to next row via Dashboard dispatch", () => {
    const summary = {
      ...makeSummary(),
      models: [
        { model: "alpha-model", calls: 100, provider: "p1", usage: zeroUsage(10) },
        { model: "beta-model", calls: 50, provider: "p2", usage: zeroUsage(5) },
        { model: "gamma-model", calls: 10, provider: "p3", usage: zeroUsage(1) },
      ],
    };
    const dash = new Dashboard(
      mapAllSummaries(allRanges, summary),
      makeTheme(),
      mockTui,
      null,
      makeRangeSelector(makeTheme()),
    );

    dash.handleInput("\x1b[C"); // → Languages
    dash.handleInput("\x1b[C"); // → Models
    dash.render(80);

    // Press down
    dash.handleInput("\x1b[B");
    const lines = dash.render(80);
    // Cursor moves from row 0 to row 1
    expect(cursorOnModel(lines, "Beta")).toBe(true);
    expect(cursorOnModel(lines, "Alpha")).toBe(false);
  });

  it("up arrow moves cursor up", () => {
    const summary = {
      ...makeSummary(),
      models: [
        { model: "alpha-model", calls: 100, provider: "p1", usage: zeroUsage(10) },
        { model: "beta-model", calls: 50, provider: "p2", usage: zeroUsage(5) },
        { model: "gamma-model", calls: 10, provider: "p3", usage: zeroUsage(1) },
      ],
    };
    const dash = new Dashboard(
      mapAllSummaries(allRanges, summary),
      makeTheme(),
      mockTui,
      null,
      makeRangeSelector(makeTheme()),
    );

    dash.handleInput("\x1b[C"); // → Languages
    dash.handleInput("\x1b[C"); // → Models
    dash.render(80);

    // Move down twice, then back up once
    dash.handleInput("\x1b[B");
    dash.handleInput("\x1b[B");
    dash.handleInput("\x1b[A");
    const lines = dash.render(80);

    expect(cursorOnModel(lines, "Beta")).toBe(true);
    expect(cursorOnModel(lines, "Alpha")).toBe(false);
    expect(cursorOnModel(lines, "Gamma")).toBe(false);
  });

  it("arrow keys work across range switches", () => {
    const summary1d = {
      ...makeSummary(),
      models: [{ model: "alpha-model", calls: 10, provider: "p1", usage: zeroUsage(1) }],
    };
    const summaryAll = {
      ...makeSummary(),
      models: [
        { model: "alpha-model", calls: 100, provider: "p1", usage: zeroUsage(10) },
        { model: "beta-model", calls: 50, provider: "p2", usage: zeroUsage(5) },
        { model: "gamma-model", calls: 10, provider: "p3", usage: zeroUsage(1) },
      ],
    };

    const summaries: Map<TimeRange, StatsSummary> = new Map([
      ["1d", summary1d],
      ["7d", summaryAll],
      ["30d", summaryAll],
      ["All", summaryAll],
    ]);
    const dash = new Dashboard(
      summaries,
      makeTheme(),
      mockTui,
      null,
      makeRangeSelector(makeTheme()),
    );

    // Navigate to Models, switch to 1d
    dash.handleInput("\x1b[C"); // → Languages
    dash.handleInput("\x1b[C"); // → Models
    dash.handleInput("r"); // All → 1d
    let lines = dash.render(80);
    // 1d: only Alpha Model
    expect(cursorOnModel(lines, "Alpha")).toBe(true);

    // Switch back to All
    // Current range index = 0 (1d), need to cycle to 3 (All)
    // r → 1, r → 2, r → 3
    dash.handleInput("r");
    dash.handleInput("r");
    dash.handleInput("r");

    // tabIndex is still 2 (Models) — no need to re-navigate.
    // buildTabs was called on each r, creating a new SortedTable with cursor at row 0.
    lines = dash.render(80);

    // 3 models now. Move down twice.
    dash.handleInput("\x1b[B");
    dash.handleInput("\x1b[B");
    lines = dash.render(80);

    expect(cursorOnModel(lines, "Gamma")).toBe(true);
  });

  // FIX:
  // describe("marquee animation persists across render cycles", () => {
  //   beforeEach(() => {
  //     vi.useFakeTimers();
  //   });
  //
  //   afterEach(() => {
  //     vi.useRealTimers();
  //   });
  //
  //   /** Extract the full visible text of the focused row. */
  //   function focusedRowText(lines: string[]): string {
  //     for (const line of lines) {
  //       if (line.includes(CURSOR)) {
  //         return strip(line);
  //       }
  //     }
  //     return "";
  //   }
  //
  //   it("marquee advances on successive renders (not stuck at offset 0)", () => {
  //     // A model name long enough to overflow the ~27-char Model column at width=80
  //     const longModel = "A-Very-Long-Model-Name-That-Overflows-And-Should-Scroll";
  //     const summary = {
  //       ...makeSummary(),
  //       models: [{ model: longModel, cost: 10, calls: 100, provider: "p1" }],
  //     };
  //     const dash = new Dashboard(
  //       mapAllSummaries(allRanges, summary),
  //       makeTheme(),
  //       mockTui,
  //       null,
  //       makeRangeSelector(makeTheme()),
  //     );
  //
  //     // Navigate to Models tab
  //     dash.handleInput("\x1b[C"); // → Languages
  //     dash.handleInput("\x1b[C"); // → Models
  //
  //     // First render — marquee starts at offset 0
  //     let lines = dash.render(80);
  //     // Model column is 6-char fill — marquee starts at offset 0
  //     const render1 = focusedRowText(lines);
  //     expect(render1).toContain("A Very");
  //
  //     // Advance 150ms = 1 timer tick → marquee text should scroll
  //     vi.advanceTimersByTime(150);
  //     lines = dash.render(80);
  //     const render2 = focusedRowText(lines);
  //     expect(render2).not.toBe("");
  //
  //     // Content must have scrolled — slice differs from render1
  //     expect(render2).not.toBe(render1);
  //
  //     // Advance another 150ms = 2nd tick → should scroll again
  //     vi.advanceTimersByTime(150);
  //     lines = dash.render(80);
  //     const render3 = focusedRowText(lines);
  //     expect(render3).not.toBe("");
  //     expect(render3).not.toBe(render1);
  //     expect(render3).not.toBe(render2);
  //   });
  // });
});
