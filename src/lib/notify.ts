import { store } from '../store';
import { uiActions } from '../store/slices/uiSlice';

let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** Shows a toast. A newer toast restarts the timer, so an older timer can never hide it early. */
export function notify(message: string, durationMs = 3000) {
  clearTimeout(hideTimer);
  store.dispatch(uiActions.showToast(message));
  hideTimer = setTimeout(() => store.dispatch(uiActions.hideToast()), durationMs);
}
