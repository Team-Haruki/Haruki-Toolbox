/** Lists read once and kept by recency: past `limit` the least recently asked ones go. A failed one is not kept. */
export class RecentPromises<T> {
  private readonly entries = new Map<string, Promise<T>>()
  private readonly limit: number

  constructor(limit: number) {
    this.limit = limit
  }

  get(key: string, create: () => Promise<T>): Promise<T> {
    const known = this.entries.get(key)
    const value = known ?? create()
    this.entries.delete(key)
    this.entries.set(key, value)
    if (!known) {
      value.catch(() => {
        if (this.entries.get(key) === value) {
          this.entries.delete(key)
        }
      })
      for (const oldest of this.entries.keys()) {
        if (this.entries.size <= this.limit) {
          break
        }
        this.entries.delete(oldest)
      }
    }
    return value
  }
}
