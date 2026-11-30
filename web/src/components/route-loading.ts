/**
 * How many route loading states (`loading.tsx` → PageLoader) are on screen right now. NavProgress keeps its
 * navigation overlay up until this drops to 0, so one pulsing ring covers the whole navigation: from the click,
 * through the route's loading state, to the finished page.
 */
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Call when a route loading state mounts; returns the cleanup for its unmount. */
export function routeLoaderMounted(): () => void {
  count += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    count -= 1;
    emit();
  };
}

export const routeLoaders = (): number => count;

export function subscribeRouteLoaders(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
