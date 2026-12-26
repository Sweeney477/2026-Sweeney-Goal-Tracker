/** The 2027 edition opens early while retaining previous years. */
export const FIRST_WORKSPACE_YEAR = 2027

type YearGoal = { start_date?: string | null; created_at?: string | null }

function dateYear(value?: string | null): number | null {
  if (!value) return null
  const match = /^(\d{4})-\d{2}-\d{2}(?:$|T)/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  return year >= 1900 && year <= 9999 ? year : null
}

export function workspaceYearForDay(day: string): number {
  return Math.max(FIRST_WORKSPACE_YEAR, dateYear(day) ?? FIRST_WORKSPACE_YEAR)
}

/** An explicit goal start wins over its creation timestamp. */
export function goalWorkspaceYear(goal: YearGoal): number | null {
  return dateYear(goal.start_date) ?? dateYear(goal.created_at)
}

export function selectWorkspaceGoals<T extends YearGoal>(
  goals: readonly T[],
  year: number,
  history = false,
): T[] {
  return goals.filter(goal => history
    ? goalWorkspaceYear(goal) !== year
    : goalWorkspaceYear(goal) === year)
}

/** Goals entered before January belong to the coming workspace, not last year. */
export function goalStartForWorkspace(day: string): string {
  const year = workspaceYearForDay(day)
  return dateYear(day) === year && /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? day
    : `${year}-01-01`
}
