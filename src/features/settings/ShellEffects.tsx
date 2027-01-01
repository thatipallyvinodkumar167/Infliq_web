import { usePreferenceEffects, useTimeTracker } from './effects';

/** Applies saved preferences on every page and records time spent. Rendered once by the shell, in its own chunk. */
export default function Effects() {
  usePreferenceEffects();
  useTimeTracker();
  return null;
}
