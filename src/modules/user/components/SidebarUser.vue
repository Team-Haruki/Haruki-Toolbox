<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "vue-i18n"
import { signOutAndLeave } from "@/core/session/end-session"
import {useUserStore} from "@/shared/stores/user";

import {
  Bot,
  Copy,
  KeyRound,
  LogIn,
  LogOut,
  Settings,
  Gamepad2,
  UserPlus,
  ChevronsUpDown
} from "lucide-vue-next"
import { toast } from "vue-sonner"
import { copyTextToClipboard } from "@/lib/clipboard"
import { confirmedEmail } from "@/lib/email"
import { extractErrorMessage } from "@/lib/error-utils"
import {
  useSidebar,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Avatar,
  AvatarImage,
  AvatarFallback
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu"

const userStore = useUserStore();
const {isMobile} = useSidebar()
const { t } = useI18n()

const displayName = computed(() => (
  userStore.isLoggedIn ? userStore.name : t("sidebarUser.guestName")
))

const signingOut = ref(false)

async function handleLogout() {
  if (signingOut.value) return
  signingOut.value = true
  try {
    await signOutAndLeave()
  } catch (error: unknown) {
    signingOut.value = false
    toast.error(t("core.auth.signOutFailedTitle"), {
      id: "sign-out-failed",
      description: extractErrorMessage(error),
      action: { label: t("core.loadError.retry"), onClick: () => void handleLogout() },
    })
  }
}

async function copyToolboxId() {
  const id = userStore.userId
  if (!id) return
  if (await copyTextToClipboard(id)) {
    toast.success(t("sidebarUser.toolboxIdCopied"))
  } else {
    toast.error(t("sidebarUser.copyFailed"))
  }
}

const email = computed(() => confirmedEmail(userStore.emailInfo?.email))
const maskedEmail = computed(() => {
  if (!email.value) return ""
  const [local, domain] = email.value.split("@")
  if (!domain) return email.value
  const maskedLocal = local && local.length > 1 ? local[0] + "*".repeat(local.length - 1) : (local || "")
  return `${maskedLocal}@${domain}`
})

</script>

<template>
  <SidebarMenu>
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <SidebarMenuButton
              size="lg"
              :disabled="userStore.isSessionPending"
              :aria-label="userStore.isSessionPending ? t('sidebarUser.checking') : undefined"
              class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
            <!-- Neither an account nor "not signed in" until the session is known. -->
            <template v-if="userStore.isSessionPending">
              <Skeleton class="size-8 shrink-0 rounded-lg" />
              <Skeleton class="h-4 w-28" />
            </template>
            <template v-else>
              <Avatar class="h-8 w-8 rounded-lg">
                <AvatarImage
                    v-if="userStore.isLoggedIn && userStore.avatarPath"
                    :src="userStore.avatarPath || ''"
                    :alt="userStore.name ?? ''"
                />
                <AvatarFallback class="rounded-lg">
                  {{ userStore.isLoggedIn ? userStore.name?.charAt(0) : t("sidebarUser.guestInitial") }}
                </AvatarFallback>
              </Avatar>
              <div class="grid flex-1 text-left text-sm leading-tight">
                <span class="truncate font-semibold">{{ displayName }}</span>
                <span v-if="userStore.isLoggedIn && maskedEmail" class="truncate text-xs">{{ maskedEmail }}</span>
              </div>
              <ChevronsUpDown class="ml-auto size-4"/>
            </template>
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
            class="w-[--reka-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            :side="isMobile ? 'bottom' : 'right'"
            :side-offset="4"
        >
          <DropdownMenuLabel class="p-0 font-normal">
            <div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <Avatar class="h-8 w-8 rounded-lg">
                <AvatarImage v-if="userStore.isLoggedIn && userStore.avatarPath"
                             :src="userStore.avatarPath || ''"
                             :alt="userStore.name ?? ''"/>
                <AvatarFallback class="rounded-lg">
                  {{ userStore.isLoggedIn ? userStore.name?.charAt(0) : t("sidebarUser.guestInitial") }}
                </AvatarFallback>
              </Avatar>
              <div class="grid flex-1 text-left text-sm leading-tight">
        <span class="truncate font-semibold">{{ displayName }}</span>
                <span v-if="userStore.isLoggedIn && email" class="truncate text-xs">
          {{ email }}
        </span>
                <button
                  v-if="userStore.isLoggedIn && userStore.userId"
                  type="button"
                  class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  :title="t('sidebarUser.copyToolboxId')"
                  @click.stop="copyToolboxId"
                >
                  <span class="truncate font-mono">ID: {{ userStore.userId }}</span>
                  <Copy class="size-3 shrink-0" />
                </button>
              </div>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator/>
          <RouterLink v-if="userStore.isLoggedIn" to="/user/settings" custom v-slot="{ navigate, href }">
            <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
              <Settings class="mr-2 h-4 w-4"/>
              {{ t("sidebarUser.accountSettings") }}
            </DropdownMenuItem>
          </RouterLink>
          <RouterLink v-if="userStore.isLoggedIn" to="/user/game-account-bindings" custom v-slot="{ navigate, href }">
            <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
              <Gamepad2 class="mr-2 h-4 w-4"/>
              {{ t("sidebarUser.gameAccountManagement") }}
            </DropdownMenuItem>
          </RouterLink>
          <RouterLink v-if="userStore.isLoggedIn" to="/user/harukibot-authorization" custom v-slot="{ navigate, href }">
            <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
              <Bot class="mr-2 h-4 w-4"/>
              {{ t("sidebarUser.harukiBotAuthorization") }}
            </DropdownMenuItem>
          </RouterLink>
          <RouterLink v-if="userStore.isLoggedIn" to="/user/oauth-authorizations" custom v-slot="{ navigate, href }">
            <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
              <KeyRound class="mr-2 h-4 w-4"/>
              {{ t("sidebarUser.oauthAuthorizations") }}
            </DropdownMenuItem>
          </RouterLink>
          <DropdownMenuSeparator v-if="userStore.isLoggedIn"/>

          <DropdownMenuItem v-if="userStore.isLoggedIn" @click="handleLogout">
            <LogOut class="mr-2 h-4 w-4"/>
            {{ t("sidebarUser.logout") }}
          </DropdownMenuItem>

          <template v-else>
            <RouterLink to="/user/register" custom v-slot="{ navigate, href }">
              <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
                <UserPlus class="mr-2 h-4 w-4"/>
                {{ t("sidebarUser.register") }}
              </DropdownMenuItem>
            </RouterLink>

            <RouterLink to="/user/login" custom v-slot="{ navigate, href }">
              <DropdownMenuItem :as="'a'" :href="href" @click="navigate">
                <LogIn class="mr-2 h-4 w-4"/>
                {{ t("sidebarUser.login") }}
              </DropdownMenuItem>
            </RouterLink>
          </template>

        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  </SidebarMenu>
</template>
