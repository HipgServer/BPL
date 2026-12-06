import { DEFAULT_TERMINAL_STATE } from '../data/defaultTerminalData';
import type { BerthPlanState, SavedPlanSnapshot } from '../types/berth';

const ACTIVE_PLAN_KEY = 'bpl_active_plan_v1';
const SAVED_PLANS_KEY = 'bpl_saved_plans_v1';

export function loadActivePlan(): BerthPlanState {
  try {
    const raw = localStorage.getItem(ACTIVE_PLAN_KEY);
    if (!raw) return structuredClone(DEFAULT_TERMINAL_STATE);
    const parsed = JSON.parse(raw) as BerthPlanState;
    if (!parsed?.structure?.quays || !Array.isArray(parsed.vessels)) {
      return structuredClone(DEFAULT_TERMINAL_STATE);
    }
    if (!parsed.structure.quays.service) {
      parsed.structure.quays = {
        ...parsed.structure.quays,
        service: structuredClone(DEFAULT_TERMINAL_STATE.structure.quays.service),
      };
    }
    if (!parsed.structure.berths.some((b) => b.id === 'service-berth')) {
      parsed.structure.berths = [
        structuredClone(DEFAULT_TERMINAL_STATE.structure.berths[0]),
        ...parsed.structure.berths,
      ];
    }
    return parsed;
  } catch {
    return structuredClone(DEFAULT_TERMINAL_STATE);
  }
}

export function saveActivePlan(state: BerthPlanState): void {
  try {
    localStorage.setItem(
      ACTIVE_PLAN_KEY,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() })
    );
  } catch (err) {
    console.error('Failed to save active plan to localStorage:', err);
  }
}

export function loadSavedSnapshots(): SavedPlanSnapshot[] {
  try {
    const raw = localStorage.getItem(SAVED_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnapshot(name: string, state: BerthPlanState): SavedPlanSnapshot[] {
  const existing = loadSavedSnapshots();
  const snapshot: SavedPlanSnapshot = {
    id: `plan-${Date.now()}`,
    name: name.trim() || `Berth Plan ${new Date().toLocaleString()}`,
    savedAt: new Date().toISOString(),
    state: structuredClone(state),
  };
  const updated = [snapshot, ...existing];
  localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(updated));
  return updated;
}

export function deleteSnapshot(id: string): SavedPlanSnapshot[] {
  const updated = loadSavedSnapshots().filter((s) => s.id !== id);
  localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(updated));
  return updated;
}
