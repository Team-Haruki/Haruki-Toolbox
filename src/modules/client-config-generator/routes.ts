import type { RouteRecordRaw } from "vue-router"

export const clientConfigGeneratorRoutes: RouteRecordRaw[] = [
    {
        path: "/client-config-generator",
        alias: "/client_config_generator",
        // The registration page used to link here with the bot's credential in the address.
        beforeEnter: (to) => Object.keys(to.query).length === 0 || { path: to.path, query: {}, replace: true },
        component: () => import("@/modules/client-config-generator/views/ClientConfigGenerator.vue"),
        meta: { titleKey: "route.clientConfigGenerator" },
    },
]
