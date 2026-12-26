export type StateStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

function pageLifetimeStorage(): StateStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
  }
}

/**
 * The browser's storage, or one that lasts as long as the page. Where site
 * data is blocked, merely reading `window.localStorage` throws, and a store
 * that did so while the app starts kept every page from opening.
 */
export function openBrowserStorage(name: "localStorage" | "sessionStorage"): StateStorage {
  try {
    return globalThis[name] ?? pageLifetimeStorage()
  } catch {
    return pageLifetimeStorage()
  }
}
