import type { RouteRecordRaw } from "vue-router"

export const cardsRoutes: RouteRecordRaw[] = [
    {
        path: "/cards",
        name: "cards.list",
        component: () => import("@/modules/cards/views/CardList.vue"),
        meta: { titleKey: "route.cards.list", scrollMemory: true, masterData: true },
    },
    {
        path: "/cards/box",
        name: "cards.box",
        component: () => import("@/modules/cards/views/CardBox.vue"),
        meta: { titleKey: "route.cards.box", requiresAuth: true, keepsScrollOnQueryChange: true },
    },
    {
        path: "/cards/:cardId",
        name: "cards.detail",
        component: () => import("@/modules/cards/views/CardDetail.vue"),
        meta: { titleKey: "route.cards.detail", masterData: true },
        props: true,
    },
]
