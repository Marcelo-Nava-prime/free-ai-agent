export type Task = {
  id: string;
  name: string;
  prompt: string;
  intervalMin: number;
  enabled: boolean;
  createdAt: number;
  lastRunAt?: number;
  lastResult?: string;
  lastError?: string;
};

const KEY = "betas.tasks.v1";

export function loadTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is Task => !!t && typeof t === "object" && typeof t.id === "string");
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch {
    // ignore
  }
}

export function newTaskId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isDue(task: Task, now = Date.now()): boolean {
  if (!task.enabled) return false;
  const intervalMs = Math.max(1, task.intervalMin) * 60 * 1000;
  const base = task.lastRunAt || task.createdAt;
  return now - base >= intervalMs;
}
