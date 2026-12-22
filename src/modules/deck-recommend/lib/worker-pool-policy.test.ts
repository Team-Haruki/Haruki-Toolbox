import { describe, expect, test } from "bun:test"
import {
  isDeckRecommendParallelLimited,
  partitionDeckRecommendAlgorithms,
  resolveDeckRecommendWorkerCap,
  resolveDeckRecommendWorkerCount,
  resolveDeckRecommendWorkerIdleDisposeMs,
} from "./worker-pool-policy"

describe("resolveDeckRecommendWorkerCount", () => {
  const desktop = { memoryConstrained: false, touchDevice: false, hardwareConcurrency: 10 }
  const dualCore = { memoryConstrained: false, touchDevice: false, hardwareConcurrency: 2 }
  const phone = { memoryConstrained: true, touchDevice: true, hardwareConcurrency: 6 }
  const tablet = { memoryConstrained: false, touchDevice: true, hardwareConcurrency: 8 }

  test("sequential mode always uses one engine", () => {
    expect(resolveDeckRecommendWorkerCount("sequential", 4, desktop)).toBe(1)
    expect(resolveDeckRecommendWorkerCount("sequential", 4, phone)).toBe(1)
  })

  test("parallel mode is capped by the device", () => {
    expect(resolveDeckRecommendWorkerCap(desktop)).toBe(4)
    expect(resolveDeckRecommendWorkerCount("parallel", 4, desktop)).toBe(4)
    expect(resolveDeckRecommendWorkerCount("parallel", 2, desktop)).toBe(2)
    expect(resolveDeckRecommendWorkerCount("parallel", 4, dualCore)).toBe(1)
    expect(resolveDeckRecommendWorkerCount("parallel", 4, tablet)).toBe(2)
    expect(resolveDeckRecommendWorkerCount("parallel", 4, phone)).toBe(1)
  })

  test("never returns less than one engine", () => {
    expect(resolveDeckRecommendWorkerCount("parallel", 0, desktop)).toBe(1)
  })

  test("reports when the device limits the requested parallelism", () => {
    expect(isDeckRecommendParallelLimited("parallel", 4, phone)).toBe(true)
    expect(isDeckRecommendParallelLimited("parallel", 1, phone)).toBe(false)
    expect(isDeckRecommendParallelLimited("sequential", 4, phone)).toBe(false)
    expect(isDeckRecommendParallelLimited("parallel", 4, desktop)).toBe(false)
  })

  test("constrained devices dispose engines immediately, others keep them warm", () => {
    expect(resolveDeckRecommendWorkerIdleDisposeMs(phone)).toBe(0)
    expect(resolveDeckRecommendWorkerIdleDisposeMs(desktop)).toBeGreaterThan(0)
  })
})

describe("partitionDeckRecommendAlgorithms", () => {
  test("round-robins algorithms over the workers", () => {
    expect(partitionDeckRecommendAlgorithms(["dfs_ga", "dfs", "ga", "rl"], 2)).toEqual([["dfs_ga", "ga"], ["dfs", "rl"]])
    expect(partitionDeckRecommendAlgorithms(["dfs_ga", "dfs", "ga", "rl"], 4)).toEqual([["dfs_ga"], ["dfs"], ["ga"], ["rl"]])
    expect(partitionDeckRecommendAlgorithms(["dfs_ga", "dfs", "ga"], 1)).toEqual([["dfs_ga", "dfs", "ga"]])
  })

  test("never creates more groups than algorithms", () => {
    expect(partitionDeckRecommendAlgorithms(["dfs"], 4)).toEqual([["dfs"]])
    expect(partitionDeckRecommendAlgorithms([], 4)).toEqual([])
  })
})
