// JSON-encoded localStorage access with change notifications, so state that
// mirrors storage (e.g. the session token) stays in sync.
const listeners = new Set();

const notify = (key) => listeners.forEach((listener) => listener(key));

export const storage = {
  get(key) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error(`Error getting ${key} from local storage: ${error}`);
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error setting ${key} in local storage: ${error}`);
    }
    notify(key);
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing ${key} from local storage: ${error}`);
    }
    notify(key);
  },
  clear() {
    try {
      // Everything this site keeps, but not the admin panel's sign-in (it is
      // served from the same address, so it shares this storage).
      for (const key of Object.keys(localStorage)) if (!key.startsWith("admin")) localStorage.removeItem(key);
    } catch (error) {
      console.error(`Error clearing local storage: ${error}`);
    }
    notify(null);
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

if (typeof window !== "undefined") {
  // Writes from other tabs
  window.addEventListener("storage", (event) => notify(event.key));
}
