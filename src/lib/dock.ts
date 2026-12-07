/**
 * Shared state for the homepage search "dock": the hero search bar travels up into the
 * header as you scroll, and back down as you return. The header reads this to know when
 * its own search box should take over, and when it may hide.
 */
export type DockPhase = "idle" | "morph" | "docked";
export interface DockState {
  /** False on phones and with reduced motion: the header then behaves as on other pages. */
  active: boolean;
  phase: DockPhase;
}

let state: DockState = { active: false, phase: "idle" };
const listeners = new Set<() => void>();

export function getDock(): DockState {
  return state;
}
export const SERVER_DOCK: DockState = { active: false, phase: "idle" };

export function setDock(next: DockState) {
  if (next.active === state.active && next.phase === state.phase) return;
  state = next;
  listeners.forEach((l) => l());
}

export function subscribeDock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Text typed in one search box shows up in the other, so nothing is lost in the handover. */
const shared = new Map<string, string>();
const valueListeners = new Set<() => void>();
export function getShared(key: string) {
  return shared.get(key) ?? "";
}
export function setShared(key: string, value: string) {
  shared.set(key, value);
  valueListeners.forEach((l) => l());
}
export function subscribeShared(listener: () => void) {
  valueListeners.add(listener);
  return () => {
    valueListeners.delete(listener);
  };
}
