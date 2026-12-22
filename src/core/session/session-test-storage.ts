// Import this file first in a unit test that reaches a persisted store: the
// store module reads `sessionStorage` while it is being loaded. Call
// `installStorageStubs()` before each test for empty ones, since all test
// files share one process.
export function installStorageStubs() {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    const values = new Map<string, string>()
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return values.size
        },
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        key: (index: number) => [...values.keys()][index] ?? null,
        removeItem: (key: string) => values.delete(key),
        setItem: (key: string, value: string) => values.set(key, value),
      } satisfies Storage,
    })
  }
}

installStorageStubs()
