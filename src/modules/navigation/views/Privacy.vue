<script setup lang="ts">
import { ShieldCheck } from "lucide-vue-next"
import LegalPage from "../components/LegalPage.vue"

const sections = [
  {
    key: "controller",
    paragraphKeys: ["summary"],
    bulletKeys: ["team", "contact", "region", "minors"],
  },
  {
    key: "collection",
    paragraphKeys: ["summary"],
    bulletKeys: ["account", "game", "upload", "proxy", "profile", "logs", "storage", "storageOptional"],
  },
  {
    key: "usage",
    paragraphKeys: ["summary"],
    bulletKeys: ["service", "security", "support", "analytics", "advanced", "compliance"],
  },
  {
    key: "retention",
    paragraphKeys: ["summary"],
    bulletKeys: ["server", "local", "requests"],
  },
  {
    key: "inheritVault",
    paragraphKeys: ["summary"],
    bulletKeys: ["stored", "purpose", "encryption", "retention", "access", "audit", "delete", "local"],
  },
  {
    key: "sharing",
    paragraphKeys: ["summary"],
    bulletKeys: ["noSale", "harukiServices", "botSync", "grants", "analytics", "google", "cdn", "tickets", "email"],
  },
  {
    key: "security",
    paragraphKeys: ["summary"],
    bulletKeys: ["controls", "limits"],
  },
  {
    key: "rights",
    paragraphKeys: ["summary"],
    bulletKeys: ["settings", "contact", "limits"],
  },
  {
    key: "changes",
    paragraphKeys: ["summary"],
    bulletKeys: [],
  },
  {
    key: "contact",
    paragraphKeys: ["summary"],
    bulletKeys: [],
  },
] as const
</script>

<template>
  <LegalPage ns="legal.privacy" :icon="ShieldCheck" :sections="sections" />
</template>
