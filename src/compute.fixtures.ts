import type { Usage } from "@earendil-works/pi-ai";
import { type StatsSummary } from "./types";

/** All-zero Usage with the given total cost — for mechanical test fixtures. */
export const zeroUsage = (costTotal: number): Usage => ({
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: {
    total: costTotal,
    cacheRead: 0,
    cacheWrite: 0,
    input: 0,
    output: 0,
  },
});

export const makeSummary = (): StatsSummary => ({
  totalCost: 5.0,
  sessionCount: 3,
  totalMessages: 50,
  totalInputTokens: 500,
  totalOutputTokens: 500,
  totalCacheReadTokens: 250,
  totalCacheWriteTokens: 250,
  totalTokens: 10000,
  daysActive: 3,
  avgCostPerDay: 1.67,
  todayCost: 1.0,
  languages: [
    {
      language: "TypeScript",
      lines: 10000,
      edits: 5,
    },
  ],
  models: [
    {
      model: "deeepseek-v4",
      provider: "deepseek",
      calls: 1000,
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { total: 0.5, cacheRead: 0, cacheWrite: 0, input: 0, output: 0 },
      },
    },
  ],
  projects: [
    {
      cost: 0,
      project: "pi-atlas",
      sessions: 12,
    },
  ],
  tools: [
    {
      count: 10,
      name: "bash",
    },
  ],
  providers: [],
  skills: [],
  compactionCount: 0,
  compactedTokens: 0,
  modelChanges: 0,
  thinkingLevelCount: {},
  dailySpend: [
    { date: "2026-06-06", cost: 1.0 },
    { date: "2026-06-07", cost: 2.0 },
    { date: "2026-06-08", cost: 2.0 },
  ],
  hourlySpend: [],
});
