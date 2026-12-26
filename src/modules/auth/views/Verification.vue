<script setup lang="ts">
/**
 * Confirming the account's e-mail address. The backend sends and checks the
 * code. Kratos did so before, and until it stops it still starts a flow of its
 * own after sign-up: an address with `?flow=` is that one.
 */
import { computed } from "vue"
import { useRoute } from "vue-router"
import EmailVerification from "@/modules/auth/components/EmailVerification.vue"
import KratosVerification from "@/modules/auth/components/KratosVerification.vue"

const route = useRoute()
const hasKratosFlow = computed(() => typeof route.query.flow === "string" && route.query.flow.trim() !== "")
</script>

<template>
  <KratosVerification v-if="hasKratosFlow" />
  <EmailVerification v-else />
</template>
