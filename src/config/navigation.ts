import type { Component } from "vue"
import {
  LucideBookOpen,
  LucideBox,
  LucideBot,
  LucideCalculator,
  LucideCalendarClock,
  LucideCalendarDays,
  LucideCloudUpload,
  LucideCog,
  LucideFileEdit,
  LucideGamepad2,
  LucideGift,
  LucideShirt,
  LucideHeartHandshake,
  LucideHistory,
  LucideIdCard,
  LucideKeyRound,
  LucideLayoutDashboard,
  LucideLibrary,
  LucideListChecks,
  LucideMusic,
  LucideNavigation,
  LucideScrollText,
  LucideSend,
  LucideShieldAlert,
  LucideSprout,
  LucideTicket,
  LucideTrophy,
  LucideUserRound,
  LucideUsers,
  LucideWalletCards,
  LucideWebhook,
  LucideWrench,
} from "lucide-vue-next"

export interface NavSubItem {
  titleKey: string
  icon?: Component
  url: string
}

/** Either a collapsible group (`items`) or a direct link (`url`). */
export interface NavItem {
  titleKey: string
  icon?: Component
  url?: string
  items?: NavSubItem[]
}

/** A labelled sidebar section; `titleKey` renders as a SidebarGroupLabel. */
export interface NavSection {
  titleKey?: string
  items: NavItem[]
}

// The player tools lead; community links (groups, friend sites, sponsors)
// sit in a labelled section at the bottom.
export const WEB_NAV_SECTIONS: NavSection[] = [
  {
    titleKey: "navigation.groups.projectSekai",
    items: [
      {
        titleKey: "navigation.groups.sekaiCatalog",
        icon: LucideLibrary,
        items: [
          { titleKey: "navigation.items.musicLibrary", icon: LucideMusic, url: "/music" },
          { titleKey: "navigation.items.cards", icon: LucideWalletCards, url: "/cards" },
          { titleKey: "navigation.items.events", icon: LucideCalendarDays, url: "/events" },
          { titleKey: "navigation.items.gachas", icon: LucideGift, url: "/gachas" },
          { titleKey: "navigation.items.costumes", icon: LucideShirt, url: "/costumes" },
          { titleKey: "navigation.items.storyPlayer", icon: LucideBookOpen, url: "/story" },
        ],
      },
      {
        titleKey: "navigation.groups.sekaiPlayer",
        icon: LucideUserRound,
        items: [
          { titleKey: "navigation.items.playerProfile", icon: LucideIdCard, url: "/profile/me" },
          { titleKey: "navigation.items.cardBox", icon: LucideBox, url: "/cards/box" },
          { titleKey: "navigation.items.musicProgress", icon: LucideListChecks, url: "/music/progress" },
          { titleKey: "navigation.items.eventRecords", icon: LucideHistory, url: "/events/records" },
          { titleKey: "navigation.items.training", icon: LucideSprout, url: "/training" },
        ],
      },
      {
        titleKey: "navigation.groups.eventRankingTools",
        icon: LucideWrench,
        items: [
          { titleKey: "navigation.items.ptCalculator", icon: LucideCalculator, url: "/pt-calculator" },
          { titleKey: "navigation.items.deckRecommend", icon: LucideGamepad2, url: "/deck-recommend" },
          { titleKey: "navigation.items.eventPlanner", icon: LucideCalendarClock, url: "/event-planner" },
          { titleKey: "navigation.items.rankBorder", icon: LucideTrophy, url: "/rank-border" },
        ],
      },
      { titleKey: "navigation.items.uploadData", icon: LucideCloudUpload, url: "/upload-data" },
      { titleKey: "navigation.items.sekaiStation", icon: LucideSend, url: "/sekai-station" },
    ],
  },
  {
    titleKey: "navigation.groups.friendshipRecommendation",
    items: [
      { titleKey: "navigation.items.friendGroups", icon: LucideUsers, url: "/friend-groups" },
      { titleKey: "navigation.items.friendLinks", icon: LucideNavigation, url: "/friend-links" },
      { titleKey: "navigation.items.sponsors", icon: LucideHeartHandshake, url: "/sponsors" },
    ],
  },
]

export interface AdminNavItem {
  value: string
  labelKey: string
  /** Short blurb rendered under the page title in the admin shell. */
  descriptionKey: string
  icon: Component
  segment: string
  routeName: string
  titleKey: string
  /** Hidden from plain admins; goes with `requiresSuperAdmin` on the route. */
  superOnly?: boolean
}

/** A labelled group of admin pages in the admin shell's secondary nav. */
export interface AdminNavSection {
  labelKey: string
  items: AdminNavItem[]
}

export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    labelKey: "admin.nav.groups.overview",
    items: [
      {
        value: "dashboard",
        labelKey: "admin.nav.dashboard",
        descriptionKey: "admin.nav.descriptions.dashboard",
        icon: LucideLayoutDashboard,
        segment: "dashboard",
        routeName: "admin.dashboard",
        titleKey: "route.admin.dashboard",
      },
    ],
  },
  {
    labelKey: "admin.nav.groups.usersRisk",
    items: [
      {
        value: "users",
        labelKey: "admin.nav.users",
        descriptionKey: "admin.nav.descriptions.users",
        icon: LucideUsers,
        segment: "users",
        routeName: "admin.users",
        titleKey: "route.admin.users",
      },
      {
        value: "game-bindings",
        labelKey: "admin.nav.gameBindings",
        descriptionKey: "admin.nav.descriptions.gameBindings",
        icon: LucideGamepad2,
        segment: "game-bindings",
        routeName: "admin.gameBindings",
        titleKey: "route.admin.gameBindings",
      },
      {
        value: "risk",
        labelKey: "admin.nav.risk",
        descriptionKey: "admin.nav.descriptions.risk",
        icon: LucideShieldAlert,
        segment: "risk",
        routeName: "admin.risk",
        titleKey: "route.admin.risk",
      },
      {
        value: "bot-security",
        labelKey: "admin.nav.botSecurity",
        descriptionKey: "admin.nav.descriptions.botSecurity",
        icon: LucideBot,
        segment: "bot-security",
        routeName: "admin.botSecurity",
        titleKey: "route.admin.botSecurity",
      },
      {
        value: "tickets",
        labelKey: "admin.nav.tickets",
        descriptionKey: "admin.nav.descriptions.tickets",
        icon: LucideTicket,
        segment: "tickets",
        routeName: "admin.tickets",
        titleKey: "route.admin.tickets",
      },
    ],
  },
  {
    labelKey: "admin.nav.groups.operations",
    items: [
      {
        value: "content",
        labelKey: "admin.nav.content",
        descriptionKey: "admin.nav.descriptions.content",
        icon: LucideFileEdit,
        segment: "content",
        routeName: "admin.content",
        titleKey: "route.admin.content",
      },
      {
        value: "sponsors",
        labelKey: "admin.nav.sponsors",
        descriptionKey: "admin.nav.descriptions.sponsors",
        icon: LucideHeartHandshake,
        segment: "sponsors",
        routeName: "admin.sponsors",
        titleKey: "route.admin.sponsors",
      },
    ],
  },
  {
    labelKey: "admin.nav.groups.system",
    items: [
      {
        value: "upload-logs",
        labelKey: "admin.nav.uploadLogs",
        descriptionKey: "admin.nav.descriptions.uploadLogs",
        icon: LucideCloudUpload,
        segment: "upload-logs",
        routeName: "admin.uploadLogs",
        titleKey: "route.admin.uploadLogs",
      },
      {
        value: "logs",
        labelKey: "admin.nav.logs",
        descriptionKey: "admin.nav.descriptions.logs",
        icon: LucideScrollText,
        segment: "logs",
        routeName: "admin.logs",
        titleKey: "route.admin.logs",
      },
      {
        value: "oauth",
        labelKey: "admin.nav.oauthClients",
        descriptionKey: "admin.nav.descriptions.oauthClients",
        icon: LucideKeyRound,
        segment: "oauth-clients",
        routeName: "admin.oauthClients",
        titleKey: "route.admin.oauthClients",
      },
      {
        value: "webhooks",
        labelKey: "admin.nav.webhooks",
        descriptionKey: "admin.nav.descriptions.webhooks",
        icon: LucideWebhook,
        segment: "webhooks",
        routeName: "admin.webhooks",
        titleKey: "route.admin.webhooks",
        superOnly: true,
      },
      {
        value: "config",
        labelKey: "admin.nav.config",
        descriptionKey: "admin.nav.descriptions.config",
        icon: LucideCog,
        segment: "config",
        routeName: "admin.config",
        titleKey: "route.admin.config",
        superOnly: true,
      },
    ],
  },
]

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_SECTIONS.flatMap((section) => section.items)
