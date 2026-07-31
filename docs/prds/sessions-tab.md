# Sessions Tab

## Problem Statement

Pi Atlas users can see aggregated usage stats across tabs (Overview, Languages, Models, Projects, Skills, Usage), but they cannot browse or search individual sessions. A user with hundreds or thousands of sessions has no way to find a specific past session by name, project, or date, or to compare session durations and costs side-by-side.

## Solution

Add a "Sessions" tab that displays every session as a row in a sortable, scrollable table. Each row shows the session name (user-defined or first message), project, date, duration, and cost. A type-ahead search bar (activated with `/`) lets users fuzzy-search across session names, message text, working directories, and session IDs — using the same search logic Pi's `/resume` command uses. The table supports tens of thousands of rows via virtual scrolling.

## User Stories

1. As a pi-atlas user, I want to see all my sessions listed chronologically, so that I can browse through my agent usage history.
2. As a pi-atlas user, I want to see each session's name or first message, so that I can identify what a session was about at a glance.
3. As a pi-atlas user, I want to see each session's project, so that I can tell which repository the session was in.
4. As a pi-atlas user, I want to see each session's date, so that I can understand when the session occurred.
5. As a pi-atlas user, I want to see each session's duration, so that I can compare how long different sessions lasted.
6. As a pi-atlas user, I want to see each session's total cost, so that I can identify expensive sessions.
7. As a pi-atlas user, I want to filter sessions by time range (Today, 7d, 30d, All), so that I can narrow down to recent activity.
8. As a pi-atlas user with thousands of sessions, I want the table to handle large datasets without performance issues, so that the dashboard remains responsive.
9. As a pi-atlas user, I want to type `/` and search sessions using fuzzy text matching, so that I can find a specific session by name, message content, or project path.
10. As a pi-atlas user, I want search to support quoted phrases for exact matching, so that I can narrow results precisely.
11. As a pi-atlas user, I want search to support regex patterns with `re:`, so that I can do advanced searches.
12. As a pi-atlas user, I want to press Escape to clear the search and see all sessions again, so that I can reset my view.
13. As a pi-atlas user, I want the search behavior to match Pi's `/resume` session picker exactly, so that I have a consistent experience.
14. As a pi-atlas user, I want to navigate rows with Up/Down keys, so that I can scroll through sessions.
15. As a pi-atlas user with a user-defined session name (set via Pi's session rename), I want that name shown in the table, so that my custom labels appear.
16. As a pi-atlas user without a session name, I want the first user message shown as a fallback, so that I still have context about the session.
17. As a pi-atlas user on a cache hit (existing session data), I want the Sessions tab to load its metadata lazily on first open, so that the initial dashboard opens fast.

## Implementation Decisions

### Data architecture

Sessions tab uses two data sources joined at display time:

1. **SessionAgg[]** — cached aggregation data. Same array already loaded by `loadAggregate`. Extended with a `cost: number` field (total session cost summed during `parseFile`). No other new fields.
2. **SessionInfo[]** — from `SessionManager.listAll()`. Contains `id`, `name`, `firstMessage`, `allMessagesText`, `cwd`, `created`, `modified`. Loaded lazily when the Sessions tab is first opened. Not cached.

The two arrays are joined by session ID via a pure `joinSessions` function. Only sessions present in both sources are shown (inner join — sessions that fail `parseFile` are silently excluded).

### Tab rendering

The Sessions tab receives `SessionAgg[]` from the Dashboard. On first activation, it calls `SessionManager.listAll()` to fetch `SessionInfo[]`. It handles time-range filtering internally (filtering `SessionAgg[]` by `timestamp` against the selected range). The filtered result is joined with `SessionInfo[]` to produce display rows.

### Table

Uses the existing `SortedTable` component with virtual-window scrolling: only `CellComponent[][]` rows for the visible window are constructed, rebuilt as the user scrolls. Columns: Name (fill width, marquee text), Project, Date, Duration, Cost.

Default sort: Date descending (newest first). No interactive column re-sort in v1.

### Session name

Display name resolution:
1. `SessionInfo.name` — user-defined name from Pi's session rename feature
2. Fallback: `SessionInfo.firstMessage` — truncated to fit column width

### Cost

Session cost is computed at parse time and stored in `SessionAgg.cost`. The parser sums `usage.cost.total` across all models in the session.

### Duration

Duration is computed as `SessionInfo.modified - SessionInfo.created`. Displayed as a human-readable format (e.g. "2h 15m", "45m", "30s").

### Search

Press `/` to focus an inline search bar at the top of the tab. Type to filter results live. Escape clears the search and returns to full list. While searching, Up/Down navigate filtered results.

Search logic is ported from Pi's `session-selector-search.js` into pi-atlas. The same functions are used: `parseSearchQuery`, `matchSession`, `getSessionSearchText`. Features:

- **Token-based fuzzy matching** — space-separated tokens, each matched via `fuzzyMatch` from `@earendil-works/pi-tui`
- **Phrase matching** — quoted strings matched as exact phrases (case-insensitive, whitespace-normalized)
- **Regex support** — `re:<pattern>` syntax for regex search
- **Search text** — `${id} ${name} ${allMessagesText} ${cwd}` (same as Pi)

### Component input handling

The tab has two input modes:
- **Navigation mode** (default): Up/Down scroll rows, `/` enters search mode
- **Search mode**: keystrokes go to search input, Escape exits to navigation mode, Up/Down navigates filtered results

### Dashboard changes

- Tab bar: "Usage" → "Sessions" tab added before Usage (order: Overview, Languages, Models, Projects, Skills, Sessions, Usage)
- `SessionAgg[]` array is passed to the Sessions tab constructor (already available as `days` variable in `index.ts`)

### Cache

The cache continues to store `SessionAgg[]` only. `SessionInfo[]` is not cached — it's fetched fresh from disk on first Sessions tab activation. On cache hit, the LoadingView is skipped entirely; SessionInfo loading happens only when the user switches to Sessions.

### Data flow

```
SessionManager.listAll()         loadAggregate() → parseFile() per file
       ↓                                    ↓
  SessionInfo[]                       SessionAgg[].cost
       ↓                                    ↓
       └────────── joinSessions() ──────────┘
                       ↓
                 Sessions tab rows
        (filtered by time range, search)
```

## Testing Decisions

Tests follow the existing patterns in the codebase:

- **Pure functions** (`formatDuration`, `joinSessions`, ported search functions): unit tests with fixture data. Same pattern as `format.test.ts` and `compute.test.ts`.
- **TUI component** (Sessions tab): construct with fixture `SessionAgg[]` and `SessionInfo[]`, render to string array, assert row content. Same pattern as `Projects.test.ts`.
- What makes a good test: verify external behavior — rendered output, formatted strings, joined data — not internal state or DOM-like assertions.
- `parseFile` cost field: verified in existing `parser.test.ts` by asserting `result.cost` on fixture sessions.
- Existing tests must continue to pass.

## Out of Scope

- Interactive column re-sort (only date descending in v1)
- Click-to-open / session detail view
- Session deletion or management from the atlas
- Exporting sessions list
- Showing sessions that failed to parse (dropped silently)
- Caching `SessionInfo[]`
- `allMessagesText` on `SessionAgg` (stays on `SessionInfo` only)

## Further Notes

- The search code is ported from Pi's internal `session-selector-search.js` because these functions are not part of the public API. The port covers `parseSearchQuery`, `matchSession`, `getSessionSearchText`, and `filterAndSortSessions` (~150 lines total). The only external dependency is `fuzzyMatch` from `@earendil-works/pi-tui`, which is public.
- `SessionAgg.cost` is the single new field on the cached aggregation type. This is a schema addition and requires a cache version bump or graceful fallback for old caches (treat missing `cost` as 0).
