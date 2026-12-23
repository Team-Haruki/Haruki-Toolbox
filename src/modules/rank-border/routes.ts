import type { RouteRecordRaw } from "vue-router"

export const rankBorderRoutes: RouteRecordRaw[] = [
  {
    path: "/rank-border",
    component: () => import("@/modules/rank-border/views/RankBorder.vue"),
    meta: { titleKey: "route.rankBorder" },
  },
  {
    path: "/rank-border/detail",
    component: () => import("@/modules/rank-border/views/RankBorderDetail.vue"),
    // `target` is not among them: the page links to other players, who open at the top.
    meta: { titleKey: "route.rankBorderDetail", keepsScrollOnQueryChange: ["interval", "mode", "wl"] },
  },
]
