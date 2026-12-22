import type { RouteRecordRaw } from "vue-router"

export const musicLibraryRoutes: RouteRecordRaw[] = [
    {
        path: "/music",
        name: "musicLibrary.list",
        component: () => import("@/modules/music-library/views/MusicList.vue"),
        meta: { titleKey: "route.musicLibrary.list", scrollMemory: true, masterData: true },
    },
    {
        // Must stay before the /music/:musicId catch-all so "progress" is not
        // captured as a musicId param.
        path: "/music/progress",
        name: "musicLibrary.progress",
        component: () => import("@/modules/music-library/views/MusicProgress.vue"),
        meta: { titleKey: "route.musicLibrary.progress", requiresAuth: true },
    },
    {
        // Before /music/:musicId for the same reason.
        path: "/music/playlists",
        name: "musicLibrary.playlists",
        component: () => import("@/modules/music-library/views/MusicPlaylists.vue"),
        meta: { titleKey: "route.musicLibrary.playlists", requiresAuth: true },
    },
    {
        path: "/music/playlists/:playlistId",
        name: "musicLibrary.playlistDetail",
        component: () => import("@/modules/music-library/views/MusicPlaylistDetail.vue"),
        meta: { titleKey: "route.musicLibrary.playlistDetail", requiresAuth: true },
        props: true,
    },
    {
        path: "/music/:musicId",
        name: "musicLibrary.detail",
        component: () => import("@/modules/music-library/views/MusicDetail.vue"),
        meta: { titleKey: "route.musicLibrary.detail", masterData: true },
        props: true,
    },
]
