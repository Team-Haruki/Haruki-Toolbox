// AUTO-GENERATED split of the former monolithic en-US locale file.
// Namespaces: admin, adminConfig, adminRisk, adminBotSecurity, adminContent, adminOAuthClients, adminWebhooks, adminSponsors, adminStatistics, adminGameBindings, adminUsers
export default {
  "admin": {
    "pagination": {
      "total": "{total} items",
      "pageSize": "Per page",
      "jumpToPage": "Jump to page",
      "firstPage": "First page",
      "prevPage": "Previous page",
      "nextPage": "Next page",
      "lastPage": "Last page"
    },
    "filters": {
      "search": "Search",
      "reset": "Reset filters"
    },
    "batchResult": {
      "succeeded": "{count} succeeded",
      "failed": "{count} failed",
      "incomplete": "{count} partly done"
    },
    "reauth": {
      "title": "Confirm your password",
      "description": "Sensitive admin actions need your account password again. Once confirmed, the action you started continues automatically.",
      "passwordLabel": "Current password",
      "submit": "Confirm and continue",
      "passwordRequired": "Enter your password",
      "passwordMismatch": "Incorrect password. Try again.", // NOSONAR -- translation key, not a credential
      "rejected": "This account cannot be verified with a password",
      "invalidInput": "Invalid input. Enter your password again.",
      "failedTitle": "Could not verify password",
      "failedDescription": "Verification is unavailable right now. Try again later.",
      "sessionInvalid": "Your session is no longer valid. Sign in again and retry."
    },
    "layout": {
      "superAdmin": "Super admin"
    },
    "nav": {
      "groups": {
        "overview": "Overview",
        "usersRisk": "Users & Risk",
        "operations": "Content & Operations",
        "system": "System & Integrations"
      },
      "descriptions": {
        "dashboard": "Key platform metrics and upload trends at a glance",
        "users": "Browse, search and manage toolbox users",
        "gameBindings": "Query and adjust user game-account bindings",
        "risk": "Maintain risk rules and handle risk events",
        "botSecurity": "Review bot-client security alerts reported by Haruki Cloud and record how they were handled",
        "tickets": "Handle user tickets and replies",
        "content": "Maintain friend links, recommended groups and other site content",
        "sponsors": "Manage how the sponsor list is displayed",
        "uploadLogs": "Track player data uploads and failure causes",
        "logs": "Inspect system logs",
        "oauthClients": "Manage OAuth clients, secrets and callbacks",
        "webhooks": "Manage platform webhook deliveries",
        "config": "Adjust system-level configuration (super admins only)"
      },
      "dashboard": "Dashboard",
      "users": "Users",
      "oauthClients": "OAuth clients",
      "webhooks": "Webhooks",
      "logs": "System logs",
      "uploadLogs": "Upload logs",
      "content": "Content",
      "sponsors": "Sponsors",
      "config": "System config",
      "gameBindings": "Game bindings",
      "risk": "Risk control",
      "botSecurity": "Bot security alerts",
      "tickets": "Tickets",
      "pendingTickets": "{total} tickets pending admin action"
    }
  },
  "adminConfig": {
    "status": {
      "title": "Status",
      "deviceFlow": "Device authorization",
      "webhook": "Webhook delivery",
      "allowedKeys": "Allowed data keys",
      "secrets": "Secrets",
      "secretsValue": "{configured} / {known} set",
      "on": "On",
      "off": "Off"
    },
    "allowedKeys": {
      "title": "Data keys the public API may serve",
      "help": "The public endpoints, the OAuth2 game-data endpoint and the owned-account endpoint return only the top-level game-data keys listed here; the private API is not limited. Saving clears the game-data cache.",
      "count": "{count}",
      "empty": "The list is empty: no data key is allowed yet",
      "addLabel": "Add data keys",
      "addPlaceholder": "userCards, userDecks",
      "addHint": "Add several at once, separated by commas or spaces",
      "add": "Add",
      "remove": "Remove {key}",
      "restore": "Restore {key}",
      "addedMark": "New",
      "removedMark": "To be removed",
      "pending": "{added} added · {removed} removed",
      "reset": "Reset",
      "validation": {
        "empty": "Enter a data key to add",
        "duplicate": "Already on the list: {keys}"
      },
      "loadFailed": "Failed to load the allowed data keys",
      "saved": "Allowed data keys saved"
    },
    "credentials": {
      "title": "Credentials and connections",
      "note": "Secret values are never sent back; this only shows whether each one is set. To replace one, write the field in parentheses into the runtime configuration below and save.",
      "configured": "Set",
      "notConfigured": "Not set",
      "notSet": "Not set",
      "privateApiToken": "Private API token",
      "webhookJwtSecret": "Webhook JWT secret",
      "privateApiUserAgent": "Private API User-Agent"
    },
    "runtime": {
      "title": "Runtime configuration",
      "description": "Edit the runtime configuration as JSON; saving applies it immediately. Fields you leave out stay as they are. The allowed data keys are edited in their own list.",
      "saveDialogTitle": "Apply runtime configuration?",
      "saveDialogDescription": "This change takes effect immediately and applies system-wide. Make sure the JSON is correct before continuing.",
      "saveDialogConfirm": "Apply"
    },
    "runtimeSwitches": {
      "title": "Runtime switches",
      "description": "Takes effect within about a second, without restarting the backend",
      "dirtyHint": "The runtime configuration below has unsaved changes. Save or reload it before using a switch.",
      "oauth2DeviceFlow": {
        "label": "OAuth2 device authorization",
        "description": "When on, clients with the device code grant can request device codes, which users approve on /device. Turning it off stops issuing device codes and accepting approvals at once; tokens already issued stay valid, so revoke a client's authorizations if needed. Shown as off when the backend does not report it.",
        "enableTitle": "Turn on OAuth2 device authorization?",
        "enableDescription": "Clients with the device code grant will be able to request device codes. This change applies system-wide immediately.",
        "disableTitle": "Turn off OAuth2 device authorization?",
        "disableDescription": "Issuing device codes and accepting approvals on /device stop immediately. Tokens already issued are not affected; revoke a client's authorizations if needed.",
        "confirmEnable": "Turn on",
        "confirmDisable": "Turn off"
      }
    },
    "toast": {
      "loadRuntimeFailedTitle": "Failed to load runtime configuration",
      "runtimeUpdated": "Runtime configuration updated",
      "invalidJson": "Invalid JSON format",
      "invalidRuntimeSchema": "Runtime configuration must be a JSON object",
      "saveFailedTitle": "Failed to save",
      "saveFailedFallback": "Save failed",
      "deviceFlowEnabled": "OAuth2 device authorization turned on",
      "deviceFlowDisabled": "OAuth2 device authorization turned off",
      "switchNotApplied": "The backend did not apply the switch (it may not support it yet); the value it reports is shown"
    },
    "loadError": "Failed to load configuration",
    "unsavedChanges": "Unsaved changes",
    "editor": {
      "loading": "Loading editor…",
      "loadFailedTitle": "Code editor failed to load",
      "loadFailedDescription": "The editor is loaded from a CDN, which your network may block. Switch to the plain text editor to keep editing the configuration, or reload the page to try loading it again.",
      "usePlainEditor": "Use plain text editor",
      "useCodeEditor": "Back to code editor"
    }
  },
  "adminRisk": {
    "tabs": {
      "events": "Risk events",
      "rules": "Risk rules"
    },
    "common": {
      "fallback": "—"
    },
    "severity": {
      "low": "Low",
      "medium": "Medium",
      "high": "High",
      "critical": "Critical"
    },
    "status": {
      "open": "Open",
      "resolved": "Resolved"
    },
    "range": {
      "last24h": "Last 24 hours",
      "last7d": "Last 7 days",
      "last30d": "Last 30 days",
      "last90d": "Last 90 days",
      "last365d": "Last year"
    },
    "filters": {
      "range": "Time range",
      "status": "Status",
      "severity": "Severity",
      "allStatuses": "All statuses",
      "allSeverities": "All severities",
      "severityOption": "Severity: {severity}"
    },
    "stats": {
      "open": "Open events",
      "urgent": "Open critical / high",
      "urgentSplit": "{critical} critical · {high} high",
      "resolved": "Resolved events",
      "resolutionRate": "{rate} resolved",
      "total": "All events",
      "bySeverity": "Open events by severity",
      "bySeverityHint": "Every open event, {range}",
      "bySource": "Sources on this page",
      "bySourceHint": "Only the {count} rows the list is showing",
      "bySourceEmpty": "The list has no events",
      "bySourceFailed": "The list did not load, so there are no events to count",
      "noSource": "No source given",
      "unavailable": "Figures unavailable"
    },
    "detail": {
      "title": "Risk event #{id}",
      "noAction": "No action recorded",
      "targetUser": "Target user",
      "actorUser": "Acting user",
      "ip": "IP",
      "resolvedAt": "Resolved at",
      "resolvedBy": "Resolved by",
      "resolutionReason": "Resolution note",
      "groups": {
        "event": "Event",
        "parties": "Who it concerns",
        "resolution": "Resolution",
        "metadata": "Metadata"
      }
    },
    "events": {
      "title": "Risk events",
      "refresh": "Refresh",
      "details": "View details",
      "emptyHint": "No events match ({range}). Try another time range or filter.",
      "userShort": "User {userId}",
      "createButton": "Create event",
      "createDialogTitle": "Create risk event",
      "create": "Create",
      "resolveAction": "Mark as resolved",
      "resolveDialog": {
        "title": "Mark as resolved",
        "description": "Mark event “{action}” (ID {id}) as resolved? It will no longer show as open.",
        "confirm": "Mark as resolved"
      },
      "empty": "No risk events",
      "total": "{total} events in total",
      "fields": {
        "severity": "Severity",
        "source": "Source",
        "action": "Action",
        "reason": "Reason",
        "targetUserIdOptional": "Target user ID (optional)"
      },
      "placeholders": {
        "source": "e.g. dashboard",
        "action": "e.g. suspicious_login",
        "reason": "Describe the risk reason…",
        "targetUserId": "User ID"
      },
      "sourceOptions": {
        "dashboard": "Admin dashboard (dashboard)",
        "manual": "Manual review (manual)",
        "automated": "Automated detection (automated)",
        "other": "Other (other)"
      },
      "validation": {
        "actionRequired": "Please enter the event action",
        "reasonRequired": "Please enter the risk reason"
      },
      "table": {
        "severity": "Severity",
        "action": "Action",
        "reason": "Reason",
        "user": "User",
        "status": "Status",
        "time": "Time",
        "actions": "Actions"
      }
    },
    "rules": {
      "title": "Risk rules",
      "description": "View and edit risk rules (super admins only)",
      "editorLabel": "Rules JSON",
      "editorHint": "Each rule has a key (1–64 characters), a description and a config. Saving only adds or updates the rules listed.",
      "formatButton": "Tidy JSON",
      "revertButton": "Revert",
      "state": {
        "saving": "Saving…",
        "invalid": "Invalid JSON",
        "pending": "Unsaved: {added} new · {changed} changed",
        "saved": "Saved"
      },
      "saveButton": "Save rules",
      "superAdminOnly": "Risk rules are only available to super admins",
      "loadError": "Failed to load risk rules",
      "retry": "Retry",
      "validation": {
        "invalidJson": "Invalid JSON: check brackets, quotes and commas",
        "notArray": "Rules content must be a JSON array",
        "invalidRule": "Rule #{index} is malformed: it needs a key (a string of 1–64 characters); description is optional and must be a string, config is optional and must be an object",
        "duplicateKey": "Rule #{index} repeats the key “{key}” of an earlier rule",
        "tooMany": "At most {max} rules can be saved at once"
      },
      "preview": {
        "title": "Rules preview",
        "count": "{count} rules",
        "invalid": "Fix the JSON to see the parsed rules here",
        "empty": "The rule array is empty; there is nothing to save",
        "added": "New",
        "changed": "Changed",
        "updatedAt": "Updated {time}",
        "updatedBy": "Updated {time} by user {user}",
        "omitted": "{count} rules not listed here stay as they are (saving never deletes a rule): {keys}",
        "enabled": "Enabled",
        "disabled": "Disabled",
        "configKeys": "Config keys: {keys}",
        "noConfig": "No config"
      }
    },
    "toast": {
      "loadEventsFailedTitle": "Failed to load risk events",
      "loadRulesFailedTitle": "Failed to load risk rules",
      "loadFailedFallback": "Load failed",
      "actionReasonRequired": "Please enter action and reason",
      "createSuccess": "Event created",
      "createFailedTitle": "Create failed",
      "createFailedFallback": "Create failed",
      "resolveSuccess": "Event resolved",
      "actionFailedTitle": "Action failed",
      "actionFailedFallback": "Action failed",
      "saveFailedTitle": "Save failed",
      "saveFailedFallback": "Save failed",
      "rulesMustBeJsonArray": "Rules content must be a JSON array",
      "rulesUpdated": "Risk rules updated",
      "invalidJson": "Invalid JSON format"
    }
  },
  "adminBotSecurity": {
    "common": {
      "fallback": "—"
    },
    "kind": {
      "authFailed": "Authentication failed",
      "replayDetected": "Replay detected",
      "rateLimited": "Rate limited",
      "buildRejected": "Client build rejected",
      "sessionRevoked": "Session revoked",
      "loginSourceChanged": "Login source changed",
      "clientChanged": "Client changed",
      "policyUnavailable": "Security policy unavailable"
    },
    "status": {
      "open": "Open",
      "resolved": "Resolved",
      "ignored": "Ignored"
    },
    "enforcement": {
      "enforced": "Blocked",
      "logOnly": "Log only",
      "enforcedHint": "Haruki Cloud blocked this action",
      "logOnlyHint": "Haruki Cloud only logged this action and did not block it"
    },
    "window": {
      "seconds": "{count} s",
      "minutes": "{count} min",
      "hours": "{count} h",
      "days": "{count} d"
    },
    "summary": {
      "open": "Open",
      "last24h": "Alerts (24 h)",
      "last7d": "Alerts (7 days)",
      "byKind": "Open alerts by kind",
      "noOpen": "No open alerts",
      "unavailable": "Summary unavailable",
      "filterByKind": "Show open “{kind}” alerts"
    },
    "overview": {
      "handled": "Handled",
      "handledSplit": "{resolved} resolved · {ignored} ignored",
      "openKinds": "Across {count} kinds",
      "dailyAverage": "{count} a day over 7 days",
      "anyStatus": "Including handled alerts",
      "byKindHint": "Select a row to list the open alerts of that kind",
      "byStatus": "Alert status",
      "byStatusHint": "All alerts",
      "byStatusTotal": "All {total} alerts",
      "onThisPage": "Alerts on this page",
      "onThisPageHint": "Only the {count} rows the list is showing",
      "onThisPageEmpty": "The list has no alerts",
      "onThisPageFailed": "The list did not load, so there are no alerts to count",
      "timeline": "When they fired",
      "timelineRange": "{from} to {to}",
      "timelineLabel": "The {count} alerts on this page by alert time",
      "enforcement": "Enforcement",
      "window": "Counting window"
    },
    "filters": {
      "title": "Filters",
      "expand": "Expand",
      "collapse": "Collapse",
      "status": "Status",
      "kind": "Kind",
      "botId": "Bot ID",
      "botIdPlaceholder": "Exact bot ID",
      "from": "From",
      "fromPlaceholder": "Any time",
      "to": "To",
      "toPlaceholder": "Any time",
      "allStatuses": "All statuses",
      "allKinds": "All kinds",
      "changed": "{count} set"
    },
    "actions": {
      "search": "Search",
      "refresh": "Refresh",
      "retry": "Retry",
      "resolve": "Resolve",
      "ignore": "Ignore",
      "reopen": "Reopen",
      "details": "View details"
    },
    "table": {
      "title": "Alerts",
      "alertTime": "Alert time",
      "kind": "Kind",
      "bot": "Bot / owner / source",
      "sourceIp": "Source IP",
      "client": "Client version / build",
      "count": "Count / threshold",
      "status": "Status",
      "handler": "Handled by",
      "actions": "Actions",
      "within": "within {window}",
      "ownerQq": "QQ {qq}",
      "botShort": "Bot {botId}",
      "sourceIpShort": "IP {ip}",
      "handledByShort": "by {name}",
      "openMenu": "Actions for alert #{id}",
      "empty": "No alerts match these filters",
      "loadError": "Could not load alerts"
    },
    "pagination": {
      "total": "{total} total",
      "prev": "Previous page",
      "next": "Next page"
    },
    "detail": {
      "title": "Alert #{id}",
      "description": "Values come from the bot client or Haruki Cloud and are shown as received",
      "receivedAt": "Received at",
      "botId": "Bot ID",
      "ownerQq": "Owner QQ",
      "node": "Reporting node",
      "clientVersion": "Client version",
      "buildId": "Build ID",
      "reason": "Reason",
      "note": "Note",
      "noNote": "No note",
      "countValue": "{count} within {window}, threshold {threshold}",
      "handledAt": "Handled at",
      "handlerNameUnavailable": "(name unavailable, possibly a deleted user)",
      "groups": {
        "alert": "Alert",
        "source": "Bot and source",
        "handling": "Handling"
      }
    },
    "actionDialog": {
      "title": {
        "resolve": "Resolve alert",
        "ignore": "Ignore alert",
        "reopen": "Reopen alert"
      },
      "subject": "Alert #{id} · {kind}",
      "subjectWithBot": "Alert #{id} · {kind} · bot {botId}",
      "noteLabel": "Note (optional)",
      "notePlaceholder": "How it was handled, or why",
      "noteHint": "Leave it unchanged to keep the current note",
      "noteWillClear": "The note is empty; saving removes the current note"
    },
    "toast": {
      "loadFailedTitle": "Failed to load alerts",
      "loadFailedFallback": "Please try again later",
      "loadSummaryFailedTitle": "Failed to load the alert summary",
      "filterFailedTitle": "Invalid filters",
      "invalidTimeRange": "The start time must not be after the end time",
      "updateFailedTitle": "Failed to update the alert",
      "updateFailedFallback": "Please try again later",
      "resolveSuccess": "Alert resolved",
      "ignoreSuccess": "Alert ignored",
      "reopenSuccess": "Alert reopened"
    }
  },
  "adminContent": {
    "actions": {
      "edit": "Edit",
      "delete": "Delete"
    },
    "tabs": {
      "links": "Friend links",
      "groups": "Recommended groups"
    },
    "countShare": "{count} · {percent}",
    "stats": {
      "links": "Friend links",
      "tags": "Link tags",
      "groups": "Groups",
      "items": "Group entries",
      "untagged": "{count} without a tag",
      "allTagged": "All tagged",
      "topTag": "Most used: {tag} ({count})",
      "emptyGroups": "{count} empty",
      "noEmptyGroups": "None empty",
      "largestGroup": "Largest: {group} ({count})"
    },
    "linksTab": {
      "title": "Friend links",
      "description": "Shown in ascending order; ties go by ID",
      "tagPanel": {
        "title": "Tags",
        "description": "Links carrying each tag",
        "empty": "No tags yet",
        "more": "{count} more tags not listed"
      },
      "createButton": "Add friend link",
      "table": {
        "sortOrder": "Order",
        "name": "Name",
        "tags": "Tags"
      },
      "deleteDialog": {
        "title": "Confirm delete",
        "description": "Delete friend link {name}?",
        "cancel": "Cancel",
        "confirm": "Confirm"
      },
      "empty": "No friend links"
    },
    "groupsTab": {
      "title": "Recommended groups",
      "summary": "Order {order} · {count} entries",
      "hasLink": "Has a link",
      "hasBackground": "Has a background image",
      "sizePanel": {
        "title": "Entries per group",
        "description": "In the order the groups are shown"
      },
      "createGroupButton": "Create group",
      "createGroupDialog": {
        "title": "Create group",
        "editTitle": "Edit group",
        "groupNameLabel": "Group name",
        "groupNamePlaceholder": "Group name",
        "create": "Save"
      },
      "addItemButton": "Add item",
      "deleteGroupDialog": {
        "title": "Confirm group deletion",
        "description": "Delete group {group}? All items in this group will also be deleted.",
        "cancel": "Cancel",
        "confirm": "Confirm"
      },
      "deleteItemDialog": {
        "title": "Confirm item deletion",
        "description": "Delete item {name}? This cannot be undone.",
        "confirm": "Delete"
      },
      "emptyItems": "No group items",
      "emptyGroups": "No groups"
    },
    "validation": {
      "nameRequired": "Please enter a name",
      "urlRequired": "Please enter the link URL",
      "invalidUrl": "Please enter a valid http(s) URL",
      "groupNameRequired": "Please enter a group name"
    },
    "linkDialog": {
      "createTitle": "Add friend link",
      "editTitle": "Edit friend link",
      "fields": {
        "name": "Name",
        "description": "Description",
        "avatarUrl": "Avatar URL",
        "linkUrl": "Link URL",
        "tags": "Tags (comma separated)",
        "sortOrder": "Sort order",
        "sortOrderHint": "Lower values appear first; ties break by ID"
      },
      "placeholders": {
        "name": "Site name",
        "description": "Short description",
        "avatarUrl": "https://example.com/avatar.png",
        "linkUrl": "https://example.com",
        "tags": "Blog, Tech",
        "sortOrder": "0"
      }
    },
    "itemDialog": {
      "createTitle": "Add item",
      "editTitle": "Edit item",
      "fields": {
        "name": "Name",
        "avatarUrl": "Avatar URL",
        "backgroundUrl": "Background URL",
        "groupInfo": "Group info",
        "detail": "Detail"
      },
      "placeholders": {
        "name": "Item name",
        "avatarUrl": "https://example.com/avatar.png",
        "backgroundUrl": "https://example.com/background.jpg",
        "optional": "Optional"
      }
    },
    "toast": {
      "loadLinksFailedTitle": "Failed to load friend links",
      "loadGroupsFailedTitle": "Failed to load friend groups",
      "actionFailedFallback": "Action failed",
      "saveFailedTitle": "Save failed",
      "createFailedTitle": "Create failed",
      "deleteFailedTitle": "Delete failed",
      "linkUpdated": "Friend link updated",
      "linkCreated": "Friend link created",
      "linkDeleted": "Friend link deleted",
      "groupCreated": "Group created",
      "groupUpdated": "Group updated",
      "groupDeleted": "Group deleted",
      "itemUpdated": "Item updated",
      "itemLinkDroppedTitle": "Item saved, but not its link",
      "itemLinkDropped": "This backend version cannot store item links yet, enter it again after the backend is updated",
      "itemCreated": "Item created",
      "itemDeleted": "Item deleted"
    }
  },
  "adminOAuthClients": {
    "title": "OAuth client management",
    "scope": {
      "userRead": "Basic profile (user:read)",
      "bindingsRead": "Game bindings (bindings:read)",
      "gameDataRead": "Game data (game-data:read)",
      "gameDataWrite": "Game upload (game-data:write)",
      "stationRoomWrite": "Room number submission to Sekai Station (station:room:write)",
      "openid": "OIDC sign-in (openid)",
      "profile": "OIDC display name (profile)",
      "email": "OIDC email (email)",
      "offlineAccess": "Offline access / refresh tokens (offline_access)"
    },
    "common": {
      "fallback": "—",
      "empty": "No statistics available"
    },
    "status": {
      "deleted": "Deleted",
      "enabled": "Enabled",
      "disabled": "Disabled"
    },
    "createDialog": {
      "trigger": "Create client",
      "title": "Create OAuth client",
      "description": "Create a new OAuth2 client application",
      "clientIdLabel": "Client ID",
      "clientIdPlaceholder": "Letters, numbers, dashes, and underscores",
      "submit": "Create"
    },
    "editDialog": {
      "title": "Edit OAuth client",
      "descriptionPrefix": "Update settings for client",
      "descriptionSuffix": ".",
      "cancel": "Cancel"
    },
    "form": {
      "removeRedirectUri": "Remove URI",
      "groups": {
        "basic": "Basics",
        "access": "Grants and scopes",
        "redirects": "Redirects"
      },
      "nameLabel": "Client name",
      "namePlaceholder": "Display name",
      "clientTypeLabel": "Client type",
      "clientTypePlaceholder": "Select type",
      "clientTypeConfidential": "Confidential (with secret)",
      "clientTypePublic": "Public (no secret)",
      "scopesLabel": "Scopes",
      "redirectUrisLabel": "Redirect URIs",
      "redirectUriPlaceholder": "https://example.com/callback",
      "addRedirectUri": "Add URI",
      "postLogoutRedirectUrisLabel": "Post-logout redirect URIs",
      "postLogoutRedirectUrisHelp": "Exact-match return targets after OIDC RP-initiated logout. Only needed for sign-in clients; may be left empty.",
      "postLogoutRedirectUriPlaceholder": "https://example.com/logged-out",
      "grantTypesLabel": "Grant types",
      "grantTypesHelp": "Authorization code is for apps with a browser callback; device code is for programs without a browser (RFC 8628), approved by the user on /device. Refresh token goes with one of them and is required for offline_access.",
      "grantType": {
        "authorizationCode": "Authorization code (authorization_code)",
        "deviceCode": "Device code (device_code)",
        "refreshToken": "Refresh token (refresh_token)"
      },
      "redirectUrisOptionalHelp": "Without authorization code no redirect URI is needed; device-only clients can leave this empty",
      "writeScopeHint": "Write permission: lets the client submit or upload data as the user",
      "devicePolicy": {
        "title": "Device code policy",
        "firstParty": "First-party client",
        "firstPartyHelp": "Shows an “Official” badge on the device authorization page",
        "firstPartyPublicHelp": "Only applies to confidential clients; public clients never show the “Official” badge",
        "allowWrite": "Allow game-data:write over device code",
        "allowWriteHelp": "Only for public clients that register game-data:write",
        "maxCodesPer10m": "Device codes per 10 minutes",
        "maxCodesPer10mHelp": "How many device codes this client may request every 10 minutes: {min}–{max}, default {default}",
        "emailNeverGranted": "The device code grant never grants email; registering it only affects authorization code"
      }
    },
    "list": {
      "searchPlaceholder": "Search name or client ID",
      "allStatuses": "All statuses",
      "count": "{count} client | {count} clients",
      "refresh": "Refresh list",
      "noMatch": "No clients match the current filters",
      "resetFilters": "Clear filters",
      "copyClientId": "Copy client ID",
      "redirectUriCount": "{count} redirect URI | {count} redirect URIs",
      "createdAt": "Created {date}",
      "noScopes": "No scopes configured",
      "typePublic": "Public",
      "typeConfidential": "Confidential",
      "deviceBadge": "Device code",
      "deviceBadgeTitle": "Device code grant enabled",
      "title": "Clients",
      "columns": {
        "client": "Client",
        "scopes": "Scopes and grant types",
        "redirectUris": "Redirect URIs",
        "createdAt": "Created"
      },
      "moreRedirectUris": "{count} more",
      "noRedirectUris": "No redirect URIs"
    },
    "overview": {
      "total": "Clients",
      "enabled": "Enabled",
      "disabledCount": "{count} disabled",
      "deletedCount": "{count} deleted",
      "confidential": "Confidential clients",
      "publicCount": "{count} public",
      "device": "Device code clients",
      "shareOfClients": "{percent} of all clients",
      "partialNote": "The clients span more than one page: apart from the total, these figures count only the {loaded} clients loaded (of {total})",
      "scopesTitle": "Scopes",
      "scopesHint": "Clients that register each scope",
      "grantTypesTitle": "Grant types",
      "grantTypesHint": "Clients that may use each grant type"
    },
    "table": {
      "actions": "Actions",
      "openMenu": "Open menu",
      "empty": "No OAuth clients",
      "menu": {
        "edit": "Edit",
        "stats": "View stats",
        "webhooks": "Webhook endpoints",
        "disableClient": "Disable client",
        "enableClient": "Enable client",
        "dangerZone": "Danger zone",
        "rotateSecret": "Rotate secret",
        "revokeAll": "Revoke all authorizations",
        "restore": "Restore",
        "deleteClient": "Delete client"
      }
    },
    "deleteDialog": {
      "title": "Confirm delete",
      "descriptionPrefix": "Delete OAuth client",
      "descriptionSuffix": "? All of its tokens are invalidated immediately and applications using it lose access.",
      "cancel": "Cancel",
      "confirm": "Delete"
    },
    "rotateDialog": {
      "title": "Rotate client secret",
      "description": "Rotate the secret for client {clientId}? The current secret will be invalidated immediately and existing integrations will break until updated.",
      "cancel": "Cancel",
      "confirm": "Rotate"
    },
    "revokeDialog": {
      "title": "Revoke all authorizations",
      "description": "Revoke all user authorizations for client {clientId}? Every user will need to authorize again. This cannot be undone.",
      "cancel": "Cancel",
      "confirm": "Revoke all"
    },
    "disableDialog": {
      "title": "Disable client",
      "description": "Disable client {clientId}? It can no longer start authorizations, and its existing user authorizations and tokens are revoked.",
      "confirm": "Disable"
    },
    "statsDialog": {
      "title": "Client statistics",
      "filters": "Filter range",
      "from": "Start time",
      "to": "End time",
      "bucket": "Bucket",
      "hour": "Hour",
      "day": "Day",
      "apply": "Apply",
      "invalidTimeRange": "Start time cannot be later than end time",
      "rangeLabel": "Range: {range}",
      "authorizations": "User authorizations",
      "tokens": "Tokens",
      "summary": {
        "authorizationTotal": "Total authorizations",
        "authorizationActive": "Active authorizations",
        "authorizationRevoked": "Revoked authorizations",
        "authorizationCreatedInRange": "Created in range",
        "tokenTotal": "Total tokens",
        "tokenActive": "Active tokens",
        "tokenRevoked": "Revoked tokens",
        "tokenIssuedInRange": "Issued in range"
      },
      "trendTitle": "Trend",
      "trendAuthorizations": "New authorizations",
      "trendTokens": "Tokens issued",
      "trendEmpty": "No authorization or token activity in the selected range",
      "stateActive": "Active",
      "stateRevoked": "Revoked",
      "authorizationStateHint": "Share of all user authorizations that are still active",
      "tokenStateHint": "Share of all tokens that are still active",
      "noAuthorizations": "No user has authorized this client yet",
      "noTokens": "No tokens on record",
      "trendHintHour": "New authorizations and tokens issued per hour",
      "trendHintDay": "New authorizations and tokens issued per day",
      "trendSummary": "{buckets} time buckets in the range, {authorizations} new authorizations and {tokens} tokens issued",
      "trendPeak": "Busiest bucket: {time}, {count} in total",
      "trendView": "How the trend is shown",
      "trendViewChart": "Chart",
      "trendViewTable": "Data table",
      "trendBucket": "Time bucket",
      "trendTableNote": "Only the {shown} buckets with data are listed (of {total})",
      "audit": {
        "title": "Admin activity",
        "description": "Audit log entries that target this client in the selected range",
        "loadFailed": "The admin activity summary failed to load",
        "empty": "No admin activity on this client in the selected range",
        "total": "Actions",
        "success": "Succeeded",
        "failure": "Failed",
        "successRate": "Success rate",
        "other": "{count} other actions",
        "action": {
          "create": "Create client",
          "update": "Change settings",
          "activeUpdate": "Enable / disable",
          "rotateSecret": "Rotate secret",
          "delete": "Delete client",
          "restore": "Restore client",
          "revoke": "Revoke all authorizations",
          "statisticsQuery": "View statistics",
          "authorizationsList": "View authorizations",
          "auditLogsQuery": "View audit logs",
          "auditSummaryQuery": "View audit summary",
          "webhookList": "View webhooks",
          "webhookCreate": "Create webhook",
          "webhookUpdate": "Change webhook",
          "webhookDelete": "Delete webhook"
        }
      }
    },
    "secretDialog": {
      "title": "Credential generated",
      "description": "Client Secret is shown only once and will not be stored in plaintext. Copy and store it securely now; if lost, regenerate it.",
      "copy": "Copy",
      "confirmSaved": "I've saved it securely"
    },
    "webhooks": {
      "title": "OAuth client webhooks",
      "description": "Manage data update notification endpoints for client {clientId}",
      "placeholderHint": "Callback URLs support {'{server}'}, {'{data_type}'}, and {'{user_id}'} placeholders",
      "summary": "{total} endpoints, {enabled} enabled",
      "actions": {
        "refresh": "Refresh",
        "create": "Create endpoint",
        "cancel": "Cancel",
        "save": "Save"
      },
      "bearer": {
        "configured": "Configured",
        "empty": "Not configured"
      },
      "table": {
        "callbackUrl": "Callback URL",
        "bearer": "Bearer",
        "status": "Status",
        "createdAt": "Created at",
        "actions": "Actions",
        "empty": "No OAuth client webhook endpoints"
      },
      "form": {
        "createTitle": "Create webhook endpoint",
        "editTitle": "Edit webhook endpoint",
        "description": "Bearer values are not shown again; leave empty to keep the current value",
        "callbackUrl": "Callback URL",
        "callbackUrlPlaceholder": "https://example.com/oauth-webhook/{'{server}'}/{'{data_type}'}/{'{user_id}'}",
        "bearer": "Bearer token",
        "bearerPlaceholder": "Optional",
        "bearerReplacePlaceholder": "Leave empty to keep current bearer",
        "bearerHelp": "After saving, the frontend only shows whether a bearer is configured",
        "enabled": "Enable endpoint",
        "enabledHelp": "Disabled endpoints will not receive callbacks",
        "clearBearer": "Clear configured bearer",
        "clearBearerHelp": "When enabled, saving removes the current bearer"
      },
      "validation": {
        "callbackUrlRequired": "Callback URL is required"
      },
      "deleteDialog": {
        "title": "Delete webhook endpoint",
        "description": "Delete the webhook endpoint {callbackUrl}? It will stop receiving callbacks. You can recreate it later.",
        "cancel": "Cancel",
        "confirm": "Delete"
      }
    },
    "toast": {
      "loadClientsFailedTitle": "Failed to load OAuth clients",
      "loadStatsFailedTitle": "Failed to load statistics",
      "loadAuthorizationsFailedTitle": "Failed to load OAuth client authorizations",
      "loadAuditLogsFailedTitle": "Failed to load OAuth client audit logs",
      "loadWebhooksFailedTitle": "Failed to load OAuth client webhooks",
      "actionFailedFallback": "Action failed",
      "createFailedTitle": "Create failed",
      "saveFailedTitle": "Save failed",
      "saveWebhookFailedTitle": "Failed to save webhook",
      "deleteFailedTitle": "Delete failed",
      "deleteWebhookFailedTitle": "Failed to delete webhook",
      "actionFailedTitle": "Action failed",
      "rotateFailedTitle": "Rotate failed",
      "restoreFailedTitle": "Restore failed",
      "revokeFailedTitle": "Revoke failed",
      "clientCreated": "OAuth client created",
      "saved": "Saved",
      "deleted": "Deleted",
      "disabled": "Disabled",
      "enabled": "Enabled",
      "secretRotated": "Secret regenerated successfully",
      "restored": "Restored",
      "revokedAll": "All authorizations revoked",
      "disabledRevocationIncompleteTitle": "Client disabled, but some grants were not revoked",
      "revokedPartiallyTitle": "Authorizations only partly revoked",
      "revocationFailedSubjects": "{count} subject (user identity) could not be revoked. Run “Revoke all authorizations” to retry. | {count} subjects (user identities) could not be revoked. Run “Revoke all authorizations” to retry.",
      "revocationIncomplete": "Some grants could not be revoked. Run “Revoke all authorizations” to retry.",
      "webhookSaved": "Webhook endpoint saved",
      "webhookDeleted": "Webhook endpoint deleted",
      "copyFailedTitle": "Copy failed",
      "copyFailedSecretEmpty": "Secret is empty",
      "copyFailedClipboardUnsupported": "Clipboard is not supported in this environment",
      "copied": "Copied to clipboard",
      "validation": {
        "clientIdAndNameRequired": "Client ID and name are required",
        "clientIdRequired": "Client ID is required",
        "nameRequired": "Client name is required",
        "redirectUriRequired": "Provide at least one redirect URI when authorization code is selected",
        "scopeRequired": "Please select at least one scope",
        "oidcScopeRequiresOpenid": "profile / email must be registered together with openid",
        "grantTypeRequired": "Select authorization code or device code (refresh token cannot be used alone)",
        "postLogoutRequiresRedirectUris": "A client without redirect URIs cannot register post-logout redirect URIs; clear them",
        "offlineAccessRequiresRefreshToken": "offline_access requires the refresh token grant type",
        "deviceRequiresUserRead": "Device code clients must register user:read (the device page shows the authorized account)",
        "deviceWriteRequiresPublicClient": "“Allow game-data:write over device code” only applies to public clients with device code and game-data:write",
        "invalidDevicePolicy": "Device codes per 10 minutes must be a whole number from 1 to 600"
      },
      "apiErrors": {
        "publicClientHasNoSecret": "Public clients have no secret to rotate. To get one, change the client type to confidential: saving issues a secret once.",
        "unsupportedGrantType": "Grant types can only be authorization code, device code and refresh token"
      }
    }
  },
  "adminWebhooks": {
    "common": {
      "fallback": "—"
    },
    "status": {
      "enabled": "Enabled",
      "disabled": "Disabled",
      "configured": "Configured",
      "notConfigured": "Not configured"
    },
    "actions": {
      "refresh": "Refresh",
      "create": "Create endpoint",
      "edit": "Edit",
      "delete": "Delete",
      "subscribers": "Subscribers",
      "copyToken": "Copy token",
      "cancel": "Cancel"
    },
    "settings": {
      "title": "Webhook settings",
      "description": "Manage global webhook delivery and JWT secret configuration",
      "globalStatus": "Global delivery status",
      "globalStatusHint": "Both the global switch and endpoint switch must be enabled before callbacks are sent",
      "jwtSecretStatus": "JWT secret status",
      "jwtSecretStatusHint": "With a JWT secret configured, creating an endpoint or changing its credential returns a usable token",
      "secretAlertTitle": "JWT secret is not configured",
      "secretAlertDescription": "You can still create and edit endpoints, but the backend will not return a usable webhook token until a JWT secret is configured",
      "enableSwitchLabel": "Enable webhook delivery globally",
      "jwtSecretLabel": "Webhook JWT secret",
      "jwtSecretPlaceholder": "Leave empty to keep the current secret",
      "jwtSecretHelp": "Only enter a value when you want to replace the current JWT secret",
      "noChanges": "No changes to save",
      "disableDialog": {
        "title": "Disable global webhook delivery?",
        "description": "No endpoint will receive callbacks any more, even those that are enabled individually. Queued deliveries are dropped.",
        "confirm": "Disable delivery"
      }
    },
    "list": {
      "title": "Webhook endpoints",
      "description": "View and manage registered webhook callback endpoints",
      "generatedAt": "Generated at {date}",
      "total": "{total} endpoints"
    },
    "table": {
      "id": "ID",
      "callbackUrl": "Callback URL",
      "credential": "Credential",
      "status": "Status",
      "subscriptions": "Subscriptions",
      "createdAt": "Created at",
      "actions": "Actions",
      "empty": "No webhook endpoints",
      "endpoint": "Endpoint",
      "bearerTitle": "Callbacks carry an Authorization: Bearer header"
    },
    "overview": {
      "total": "Endpoints",
      "enabledDisabled": "{enabled} enabled · {disabled} disabled",
      "delivering": "Delivering",
      "globalOn": "Global delivery is on",
      "globalOff": "Global delivery is off: no callbacks are sent",
      "subscriptions": "Subscriptions",
      "endpointsWithSubscribers": "{count} endpoints have subscribers",
      "jwtSecret": "JWT secret",
      "withBearer": "{count} with a bearer token",
      "rankTitle": "Subscriptions by endpoint",
      "rankHint": "The most subscribed endpoints and their share of all subscriptions, counted from the list above",
      "rankEmpty": "No subscriptions yet",
      "rankRest": "{count} subscriptions on the other endpoints"
    },
    "form": {
      "createTitle": "Create webhook endpoint",
      "editTitle": "Edit webhook endpoint",
      "description": "Configure callback address, credential, bearer token, and endpoint status",
      "idLabel": "Endpoint ID",
      "idPlaceholder": "Optional; leave empty to auto-generate",
      "idHelp": "If left empty, the backend will generate the next numeric ID automatically",
      "callbackUrlLabel": "Callback URL",
      "callbackUrlPlaceholder": "https://example.com/webhook",
      "credentialLabel": "Credential",
      "credentialPlaceholder": "Optional; leave empty to auto-generate",
      "credentialHelp": "If left empty, the backend will generate a random credential",
      "credentialEditHelp": "A new credential makes the current token invalid at once and issues a new one",
      "keepPlaceholder": "Leave empty to keep the current one",
      "bearerLabel": "Bearer token",
      "bearerPlaceholder": "Optional; leave empty for no Authorization header",
      "bearerHelp": "When set, the backend will send `Authorization: Bearer TOKEN` on callback requests",
      "clearBearerLabel": "Clear bearer token",
      "enabledLabel": "Enable this endpoint",
      "groups": {
        "endpoint": "Endpoint",
        "auth": "Credential and authentication"
      }
    },
    "deleteDialog": {
      "title": "Delete webhook endpoint",
      "description": "Delete endpoint {id}? This also removes all subscriber relationships bound to this endpoint.",
      "confirm": "Delete endpoint"
    },
    "tokenDialog": {
      "title": "Webhook token",
      "description": "Save the webhook token for endpoint {id}, it will not be shown again",
      "headerNameLabel": "Header name",
      "tokenLabel": "Webhook token",
      "tokenHelp": "This token is used when calling webhook subscriber APIs. Store it securely.",
      "confirmSaved": "I have saved it"
    },
    "subscribers": {
      "title": "Subscribers for {id}",
      "description": "These subscriber bindings will receive callbacks from this endpoint when both switches are enabled",
      "generatedAt": "Generated at {date}",
      "userId": "User ID",
      "server": "Server",
      "dataType": "Data type",
      "createdAt": "Created at",
      "empty": "No subscribers bound to this endpoint",
      "totalLabel": "Subscriptions",
      "usersLabel": "Users",
      "byServer": "By region",
      "byDataType": "By data type",
      "partial": "{loaded} of {total} subscriptions loaded; users and splits count only these",
      "loadMore": "Load more"
    },
    "toast": {
      "loadFailedFallback": "Operation failed",
      "loadSettingsFailedTitle": "Failed to load webhook settings",
      "saveSettingsFailedTitle": "Failed to save webhook settings",
      "loadEndpointsFailedTitle": "Failed to load webhook endpoints",
      "loadSubscribersFailedTitle": "Failed to load subscribers",
      "createFailedTitle": "Failed to create endpoint",
      "saveFailedTitle": "Failed to save endpoint",
      "deleteFailedTitle": "Failed to delete endpoint",
      "settingsSaved": "Webhook settings saved",
      "created": "Webhook endpoint created",
      "saved": "Webhook endpoint saved",
      "deleted": "Webhook endpoint deleted",
      "savedWithoutToken": "Endpoint saved. No token was returned because the JWT secret is not configured.",
      "copyFailedTitle": "Failed to copy token",
      "copyFailedEmpty": "Token is empty",
      "copyFailedClipboardUnsupported": "Clipboard is not supported in this environment",
      "copied": "Token copied to clipboard",
      "validation": {
        "callbackRequired": "Callback URL is required",
        "callbackInvalid": "Callback URL must be a valid http or https URL",
        "idInvalid": "Endpoint ID cannot contain a slash",
        "credentialInvalid": "Credential cannot contain a slash",
        "jwtSecretInvalid": "JWT secret cannot be an empty string"
      }
    }
  },
  "adminSponsors": {
    "toolbox": {
      "title": "Verified Toolbox sponsors",
      "description": "Manage order verification and manual sponsorship. Anyone who has sponsored can use frames permanently.",
      "add": "Add sponsor user",
      "addDescription": "Find an existing Toolbox account and confirm their previous sponsorship",
      "search": "Search users",
      "searchHint": "Toolbox ID, name, email or Afdian ID",
      "findUser": "Find Toolbox user",
      "loading": "Loading users…",
      "empty": "No matching verified users",
      "noUser": "No manageable users found. Check the ID, name or email.",
      "manage": "Manage sponsor access",
      "select": "Select user",
      "eligible": "Verified",
      "ineligible": "Inactive",
      "granted": "Manually verified",
      "blocked": "Revoke access",
      "automatic": "Restore automatic verification",
      "banned": "Account banned",
      "oauth2": "OAuth2 verification",
      "order": "Order verification",
      "userId": "Toolbox ID: {id}",
      "afdianId": "Afdian ID: {id}",
      "updated": "{actor} · {date}",
      "target": "Set sponsor access for {name} ({id})",
      "access": "Access setting",
      "grantedHelp": "Confirm past sponsorship and grant permanent frames. No Afdian link is required; this does not add a public sponsor wall entry.",
      "blockedHelp": "Disables sponsor frames even if another order is verified later. Orders, identity links and frame choices are kept.",
      "automaticHelp": "Clear the manual override and use sponsorship records for the linked Afdian account",
      "note": "Administrative note (required)",
      "noteHint": "Record the sponsorship source, evidence or reason for this change. Only admins can see it.",
      "noteRequired": "Enter a note of up to 1000 characters",
      "save": "Save access",
      "saved": "Sponsor access updated",
      "loadFailed": "Could not load sponsor users. Please retry."
    },
    "binding": {
      "title": "Toolbox account",
      "bound": "Linked",
      "unbound": "Not linked"
    },
    "title": "Sponsor management",
    "description": "Maintain sponsor profiles and sponsorship time: Afdian time is computed from orders, support received through other channels is recorded here by hand",
    "generatedAt": "Generated at {date}",
    "common": {
      "fallback": "—",
      "anonymous": "Anonymous supporter"
    },
    "contribution": {
      "amount": "¥{amount}",
      "month": "Afdian {count} mo"
    },
    "actions": {
      "refresh": "Refresh list",
      "syncAfdian": "Sync from Afdian",
      "edit": "Edit profile",
      "create": "Add sponsor"
    },
    "stats": {
      "total": "Total sponsors",
      "active": "Current",
      "bound": "Linked to Toolbox",
      "amount": "Recorded amounts",
      "newRecords": "{count} new in 12 months",
      "formerDetail": "{count} former",
      "boundShare": "{percent} of all sponsors",
      "amountDetail": "{count} with a recorded amount",
      "newRecordsTrend": "Sponsor records added per month over the last 12 months"
    },
    "breakdown": {
      "share": "{count} · {percent}",
      "empty": "No data",
      "source": {
        "title": "Source",
        "description": "All sponsors by where the record came from",
        "unknown": "Unlabelled"
      },
      "plan": {
        "title": "Tiers",
        "description": "The 5 tiers with the most sponsors",
        "unnamed": "No tier set",
        "other": "{count} other tiers"
      },
      "expiry": {
        "title": "Current sponsors by expiry",
        "description": "Days from now to the effective expiry",
        "within7": "Within 7 days",
        "within30": "8–30 days",
        "within90": "31–90 days",
        "later": "Over 90 days",
        "none": "No expiry"
      }
    },
    "source": {
      "afdian": "Afdian",
      "manual": "Manual entry",
      "legacy": "Legacy data",
      "imported": "Imported"
    },
    "filter": {
      "search": "Search sponsors",
      "searchPlaceholder": "Name, ID, tier or source",
      "category": "Filter by status",
      "all": "All",
      "noMatch": "No sponsor matches",
      "clear": "Clear filters"
    },
    "category": {
      "current": "Current",
      "former": "Past"
    },
    "afdianSync": {
      "enabled": "Allow updates",
      "disabled": "Do not update from Afdian"
    },
    "list": {
      "title": "Sponsor list",
      "description": "Rows follow the backend order. The backend computes category and expiry from Afdian orders and manual time.",
      "total": "{total} sponsors",
      "filteredTotal": "{count} of {total} sponsors",
      "manualProfile": "{count} protected profiles",
      "migrationPending": "{count} awaiting the duration split"
    },
    "table": {
      "supporter": "Supporter",
      "tier": "Tier",
      "status": "Status",
      "source": "Source",
      "lastSupport": "Last support",
      "effectiveExpiry": "Effective expiry",
      "contribution": "Contribution",
      "amount": "Amount",
      "toolbox": "Toolbox",
      "protect": "Protect",
      "protectLabel": "Keep {name}'s profile from Afdian updates",
      "expiresOn": "Ends {date}",
      "expiredOn": "Ended {date}",
      "empty": "No sponsor records yet"
    },
    "edit": {
      "title": "Edit sponsor profile",
      "profileGroup": "Display profile",
      "name": "Display name",
      "avatar": "Avatar URL",
      "avatarPlaceholder": "https://example.com/avatar.png",
      "planName": "Sponsor tier",
      "source": "Source",
      "paidAt": "Last support time",
      "paidAtPlaceholder": "Not set",
      "saveProfile": "Save profile",
      "message": "Message",
      "afdianSyncDisabled": "Do not update this profile from Afdian",
      "afdianSyncHelp": "When enabled, the manually edited name, avatar, tier and message are not overwritten by later Afdian syncs; Afdian orders still count toward the time",
      "manualProfileHint": "This only saves display profile data and sync policy. Afdian API keys and webhook configuration should remain backend-only."
    },
    "syncDialog": {
      "title": "Sync from Afdian?",
      "description": "Pulls the latest orders from Afdian and updates the profile and time of every sponsor whose sync is on. It runs in the background; the list refreshes when it finishes."
    },
    "afdianToggleDialog": {
      "disableTitle": "Stop updating from Afdian?",
      "disableDescription": "Afdian syncs will no longer overwrite the name, avatar, tier and message of {name}; Afdian orders still count towards their time",
      "confirmDisable": "Stop updating",
      "enableTitle": "Resume updating from Afdian?",
      "enableDescription": "The next sync will overwrite the manually edited name, avatar, tier and message of {name} with Afdian's data",
      "confirmEnable": "Resume updating"
    },
    "duration": {
      "title": "Sponsorship time",
      "migrationPending": "This sponsor still has the old single expiry. It is split into Afdian time and manual time on the next Afdian sync; manual time can be added after that.",
      "afdianPart": "Afdian time ends",
      "afdianMonths": "{count} months in total",
      "manualPart": "Manual time",
      "manualCount": "{count} entries",
      "stackRule": "Added after the Afdian time, one after another",
      "effective": "Effective expiry",
      "none": "None",
      "reported": "Plan expiry last reported by Afdian: {date}",
      "amount": {
        "day": "{count} days",
        "month": "{count} months"
      },
      "orders": {
        "title": "Afdian orders (read-only)",
        "empty": "No Afdian orders",
        "paidAt": "Time",
        "plan": "Plan",
        "kind": "Time",
        "amount": "Paid",
        "customPlan": "Custom plan",
        "months": "{count} mo",
        "kinds": {
          "no_time": "No time",
          "ignored": "Not counted"
        }
      },
      "manual": {
        "title": "Manual time",
        "add": "Add manual time",
        "addDialogTitle": "Add manual time",
        "editDialogTitle": "Edit manual time",
        "empty": "No manual time yet",
        "migrated": "Migrated",
        "startsAt": "Earliest start: {date}",
        "createdBy": "Added by {user} on {date}",
        "updatedBy": "Edited by {user} on {date}",
        "edit": "Edit",
        "delete": "Delete",
        "deleteTitle": "Delete this manual time?",
        "deleteDescription": "{amount} of manual time will be removed and the effective expiry moves earlier accordingly"
      },
      "form": {
        "amount": "Amount",
        "unit": "Unit",
        "units": {
          "month": "Months (31 days)",
          "day": "Days"
        },
        "startsAt": "Earliest start",
        "startsAtPlaceholder": "Now",
        "startsAtHelp": "Leave empty for now. The time only starts after the Afdian time and earlier manual time end; it starts here only if the sponsorship had lapsed, and then it cannot be in the future.",
        "note": "Note / reason",
        "notePlaceholder": "e.g. WeChat transfer, 30 CNY"
      },
      "validation": {
        "amount": "Amount must be a positive whole number (at most 1200 months or 36600 days)",
        "note": "A note is required (at most 500 bytes)"
      }
    },
    "create": {
      "title": "Add sponsor",
      "description": "For people who supported through channels other than Afdian. Add manual time in their profile after creating them.",
      "submit": "Create"
    },
    "toast": {
      "actionFailedFallback": "Operation failed",
      "loadFailedTitle": "Failed to load sponsors",
      "saveFailedTitle": "Failed to save sponsor",
      "syncFailedTitle": "Failed to sync from Afdian",
      "saved": "Sponsor profile saved",
      "created": "Sponsor created",
      "synced": "Afdian sync requested",
      "afdianSyncDisabled": "Afdian updates disabled for this profile",
      "afdianSyncEnabled": "Afdian updates allowed for this profile",
      "manualSaved": "Manual time saved",
      "manualSaveFailedTitle": "Failed to save manual time",
      "manualDeleted": "Manual time deleted",
      "manualDeleteFailedTitle": "Failed to delete manual time",
      "validation": {
        "nameRequired": "Display name is required"
      }
    }
  },
  "adminStatistics": {
    "common": {
      "fallback": "—",
      "success": "Success",
      "failure": "Failure",
      "otherEntries": "{kinds} more, {count} in total"
    },
    "dashboard": {
      "generatedAt": "Data as of {time}",
      "refresh": "Refresh",
      "stat": {
        "totalUsers": "Total users",
        "bindingsPerUser": "{count} game accounts bound per user",
        "newRegistrations": "New sign-ups, 24 h",
        "vsPrevious24h": "vs the previous 24 h",
        "totalBindings": "Game account bindings",
        "verifiedBindings": "{count} verified · {percent}",
        "totalUploads": "Uploads, all time",
        "uploadsPerUser": "{count} per user",
        "uploadsWindow": "Uploads, {hours} h",
        "failedWindow": "Failed uploads, {hours} h",
        "failureRate": "Failure rate {percent}",
        "staff": "Admin team",
        "staffDetail": "{superAdmin} super admin · {admin} admin",
        "banned": "Banned users",
        "bannedShare": "{percent} of all users"
      },
      "breakdown": {
        "byServer": "Bindings by server",
        "byServerHint": "All game account bindings",
        "byMethod": "Upload methods",
        "byDataType": "Data types",
        "windowHint": "Uploads in the last {hours} hours",
        "empty": "No data"
      },
      "chart": {
        "title": "Trends",
        "description": "Uploads, failed uploads and new sign-ups each get their own chart on one time axis; point at any chart to read all three",
        "uploads": "Uploads",
        "registrations": "New sign-ups",
        "failures": "Failed uploads",
        "successRate": "Success rate",
        "rangeLabel": "Time range",
        "bucketLabel": "Time bucket",
        "range7d": "Last 7 days",
        "range14d": "Last 14 days",
        "range30d": "Last 30 days",
        "bucketDay": "Daily",
        "bucketWeek": "Weekly",
        "bucketMonth": "Monthly",
        "tableTime": "Time",
        "empty": "No data"
      },
      "trend": {
        "compare": {
          "day": "Latest day vs the day before | Latest {n} days vs the {n} before",
          "week": "Latest week vs the week before | Latest {n} weeks vs the {n} before",
          "month": "Latest month vs the month before | Latest {n} months vs the {n} before"
        },
        "dailyAverage": "Daily average",
        "peak": "Peak",
        "failureRate": "Failure rate",
        "worstRate": "Highest failure rate",
        "bestRate": "Lowest failure rate"
      },
      "hourly": {
        "title": "Uploads in the last 24 hours",
        "description": "Uploads per hour with the failed ones stacked on top; the last column is the hour still in progress",
        "successRate": "Success rate",
        "peakHour": "Busiest hour",
        "hourlyAverage": "Hourly average",
        "previousTotal": "Previous 24 h",
        "succeeded": "Succeeded",
        "failed": "Failed",
        "chartLabel": "Uploads per hour over the last 24 hours; use the left and right arrow keys to step through the hours",
        "readout": "{time}: {success} succeeded, {failed} failed"
      },
      "matrix": {
        "title": "Upload method × data type",
        "method": "Upload method",
        "total": "Total"
      },
      "quality": {
        "title": "Upload quality",
        "description": "Success rate and processing time of each upload method over the last 24 hours.",
        "restrictedHint": "For admins these numbers leave out uploads by super admins and by you, and uploads that did not pass the identity check.",
        "latencyP50": "Processing time P50",
        "latencyP50Hint": "Half of the uploads are faster",
        "latencyP95": "Processing time P95",
        "latencyP95Hint": "95% of the uploads are faster",
        "activeAccounts": "Active game accounts",
        "activeAccountsHint": "Verified accounts with a successful upload",
        "attempts": "Uploads",
        "failed": "Failed",
        "accounts": "Active accounts",
        "empty": "No uploads in the last 24 hours"
      },
      "failureStage": {
        "title": "Failure stages",
        "description": "Where failed uploads stopped in the last 24 hours",
        "empty": "No failed uploads in the last 24 hours",
        "buildContext": "Building the upload context",
        "accountPolicy": "Account policy check",
        "decodePayload": "Decoding the payload",
        "validatePayloadIdentity": "Checking who the data belongs to",
        "preprocess": "Preprocessing",
        "persist": "Saving the data",
        "validateResult": "Validating the result",
        "decrypt": "Decrypting",
        "stale": "Stale data",
        "retrieve": "Fetching {type} data",
        "unknown": "Stage not recorded"
      },
      "toast": {
        "loadFailedTitle": "Failed to load dashboard",
        "loadChartFailedTitle": "Failed to load chart",
        "loadQualityFailedTitle": "Failed to load upload quality",
        "loadFailedFallback": "Load failed"
      }
    },
    "systemLogs": {
      "pagination": {
        "prev": "Previous page",
        "next": "Next page",
        "total": "{total} logs in total"
      },
      "overview": {
        "title": "Overview",
        "scope": "all logs matching the filters"
      },
      "summary": {
        "total": "Total logs",
        "successRate": "Success rate",
        "share": "{share} of all",
        "actionKinds": "{count} distinct actions",
        "topReason": "Mostly: {reason}",
        "failureRate": "{rate} failed"
      },
      "breakdown": {
        "actions": "Top actions",
        "actionsHint": "Most frequent actions in the range",
        "actorTypes": "Actor types",
        "actorTypesHint": "Who triggered these logs",
        "reasons": "Failure reasons",
        "reasonsHint": "The reason recorded on failed logs",
        "pageActors": "Actors on this page",
        "pageActorsHint": "Only the {count} rows in the table below",
        "empty": "No data",
        "noFailures": "No failed logs in the range",
        "unknownReason": "No reason recorded"
      },
      "actorType": {
        "anonymous": "Anonymous",
        "user": "User",
        "admin": "Admin",
        "system": "System",
        "unknown": "Unknown"
      },
      "filters": {
        "result": "Result",
        "allResults": "All",
        "actorType": "Actor type",
        "allActorTypes": "All actors",
        "range": "Time range"
      },
      "range": {
        "last24h": "Last 24 hours",
        "last7d": "Last 7 days",
        "last30d": "Last 30 days"
      },
      "searchActionPlaceholder": "Search by action name…",
      "resetSearch": "Clear search",
      "refresh": "Refresh",
      "exportButton": "Export",
      "table": {
        "result": "Result",
        "action": "Action",
        "actionAndRequest": "Action / request",
        "actor": "Actor",
        "time": "Time",
        "empty": "No logs",
        "emptyHint": "No logs in the selected time range",
        "emptyFiltered": "No logs match the filters. Loosen them or widen the time range.",
        "openDetail": "View details"
      },
      "detail": {
        "title": "Log detail",
        "result": "Result",
        "time": "Time",
        "action": "Action",
        "target": "Target",
        "request": "Request",
        "user": "User",
        "actorType": "Actor type",
        "requestId": "Request ID",
        "detail": "Detail",
        "copy": "Copy details",
        "copied": "Details copied",
        "copyFailed": "Copy failed"
      },
      "toast": {
        "loadFailedTitle": "Failed to load logs",
        "loadSummaryFailedTitle": "Failed to load log summary",
        "loadDetailFailedTitle": "Failed to load detail",
        "loadFailedFallback": "Load failed",
        "exportSuccess": "Export successful",
        "exportFailedTitle": "Export failed",
        "exportFailedFallback": "Export failed"
      }
    },
    "uploadLogs": {
      "pagination": {
        "prev": "Previous page",
        "next": "Next page",
        "total": "{total} records in total"
      },
      "filters": {
        "title": "Filters",
        "expand": "Expand",
        "collapse": "Collapse",
        "from": "Start time",
        "fromPlaceholder": "Select start time",
        "to": "End time",
        "toPlaceholder": "Select end time",
        "gameUid": "Game UID",
        "gameUidPlaceholder": "UIDs, comma-separated",
        "method": "Upload method",
        "dataType": "Data type",
        "server": "Server",
        "status": "Upload status",
        "sort": "Sort",
        "sortPlaceholder": "Sort order",
        "allMethods": "All methods",
        "allDataTypes": "All data types",
        "allServers": "All servers",
        "allStatuses": "All statuses",
        "selectedMore": "{first} +{count}",
        "activeCount": "{count} active"
      },
      "overview": {
        "title": "Overview",
        "scope": "all uploads matching the filters"
      },
      "table": {
        "status": "Status",
        "user": "User",
        "owner": "Data owner",
        "actor": "Uploaded by",
        "noOwner": "No linked user",
        "server": "Server",
        "method": "Method",
        "dataType": "Data type",
        "error": "Error",
        "details": "Details",
        "viewDetails": "View details",
        "viewError": "View error",
        "time": "Time",
        "duration": "Duration",
        "methodAndDataType": "Method / type",
        "empty": "No upload logs"
      },
      "actor": {
        "owner": "Owner",
        "delegate": "Delegate",
        "unknown": "No toolbox user"
      },
      "authMethod": {
        "browserSession": "Browser session",
        "oauth2": "OAuth2 app",
        "iosUserCode": "iOS user code",
        "gameSessionProxy": "Game session proxy",
        "serviceToken": "Service token"
      },
      "authorizationSource": {
        "owner": "Account owner",
        "grant": "Write grant"
      },
      "detail": {
        "title": "Upload record details",
        "description": "Data owner is who the data belongs to; uploaded by is the toolbox user who performed this upload",
        "gameUserId": "Game UID",
        "authMethod": "Auth method",
        "authorizationSource": "Authorization source",
        "grantId": "Grant ID",
        "grantIdHint": "Audit snapshot; the grant may no longer exist",
        "actorKind": "Uploader relation",
        "oauthClientId": "OAuth client",
        "client": "Client / version",
        "platform": "Platform",
        "requestId": "Request ID",
        "duration": "Processing time",
        "requestSize": "Request size",
        "claimedGameUserId": "Claimed UID in payload",
        "failureStage": "Failure stage",
        "errorCode": "Error code"
      },
      "errorDialog": {
        "title": "Upload failure detail",
        "description": "Review the backend error message returned for this failed upload",
        "close": "Close"
      },
      "summary": {
        "totalUploads": "Total uploads",
        "successRate": "Success rate",
        "failureRate": "{rate} failed",
        "activeAccounts": "Active game accounts",
        "activeAccountsHint": "Verified accounts with a successful upload",
        "latency": "Median processing time",
        "latencyDetail": "P95 {p95} · {count} samples",
        "latencyNoSamples": "No timings recorded",
        "volume": {
          "hour": "Uploads per hour",
          "day": "Uploads per day"
        },
        "failureVolume": {
          "hour": "Failed uploads per hour",
          "day": "Failed uploads per day"
        },
        "peak": {
          "hour": "Peak {count} per hour",
          "day": "Peak {count} per day"
        }
      },
      "charts": {
        "byMethod": "By upload method",
        "byDataType": "By data type",
        "byServer": "By server",
        "failureStages": "Failure stages",
        "noFailures": "No failed uploads in the range",
        "unknownStage": "No stage recorded",
        "empty": "No data"
      },
      "method": {
        "manual": "Manual upload",
        "iosProxy": "iOS proxy",
        "iosScript": "iOS script",
        "harukiProxy": "HarukiProxy",
        "inherit": "Transfer code",
        "internal": "Internal upload",
        "oauth2": "OAuth2"
      },
      "dataType": {
        "suite": "Suite",
        "mysekai": "MySekai",
        "mysekaiBirthdayParty": "MySekai Birthday Party"
      },
      "sort": {
        "uploadTimeDesc": "Upload time ↓",
        "uploadTimeAsc": "Upload time ↑",
        "idDesc": "ID ↓",
        "idAsc": "ID ↑"
      },
      "toast": {
        "loadFailedTitle": "Failed to load upload logs",
        "loadAnalyticsFailedTitle": "Failed to load upload statistics",
        "loadFailedFallback": "Load failed",
        "filterFailedTitle": "Filter failed",
        "invalidTimeRange": "Start time cannot be later than end time"
      }
    }
  },
  "adminGameBindings": {
    "common": {
      "cancel": "Cancel",
      "create": "Create"
    },
    "status": {
      "verified": "Verified",
      "unverified": "Unverified"
    },
    "stats": {
      "total": "Bindings",
      "verified": "Verified",
      "verifiedShare": "{share} of all bindings",
      "unverified": "Unverified",
      "siteWide": "Site-wide",
      "matching": "Matching the filters",
      "matchingPage": "Page {page} of {pages}",
      "byServer": "By server",
      "byServerHint": "Every binding, site-wide",
      "noBindings": "No game account bindings yet",
      "loadFailed": "Could not load the site-wide figures",
      "retry": "Retry",
      "sharingTitle": "Sharing on this page",
      "sharingHint": "Only the {count} bindings the list is showing",
      "sharingEmpty": "The list has no bindings",
      "sharingFailed": "The list did not load, so there are no bindings to count",
      "sharing": {
        "suitePublicApi": "Suite · public query",
        "suiteBots": "Suite · synced to a bot",
        "mysekaiPublicApi": "MySekai · public query",
        "mysekaiFixtureApi": "MySekai · furniture sharing",
        "mysekaiBots": "MySekai · synced to a bot"
      }
    },
    "filters": {
      "title": "Search and filters",
      "verification": "Verification",
      "allVerification": "All",
      "addButton": "Add binding",
      "fuzzySearch": "Fuzzy search",
      "fuzzySearchPlaceholder": "Game ID / Username / Email",
      "exactGameId": "Exact game ID",
      "exactGameIdPlaceholder": "Game user ID",
      "toolboxUserId": "Toolbox user ID",
      "toolboxUserIdPlaceholder": "Toolbox user ID",
      "server": "Server",
      "allServers": "All servers",
      "sort": "Sort",
      "sortPlaceholder": "Sort option",
      "searchButton": "Search"
    },
    "sort": {
      "idDesc": "ID ↓",
      "idAsc": "ID ↑",
      "gameUserIdDesc": "Game ID ↓",
      "gameUserIdAsc": "Game ID ↑",
      "userIdDesc": "User ID ↓",
      "userIdAsc": "User ID ↑"
    },
    "table": {
      "title": "Bindings",
      "selectRowOf": "Select game account {gameUserId}",
      "sharing": {
        "suite": "Suite {on}/{total}",
        "mysekai": "MySekai {on}/{total}",
        "publicApi": "Public query on",
        "none": "No sharing settings"
      },
      "role": {
        "admin": "Admin",
        "superAdmin": "Super admin"
      },
      "selectAll": "Select all",
      "selectRow": "Select row",
      "selectedCount": "{count} selected",
      "batchUnbind": "Batch unbind",
      "openMenu": "Open menu",
      "total": "{total} records in total",
      "empty": "No game account bindings",
      "columns": {
        "server": "Server",
        "gameId": "Game ID",
        "account": "Game account",
        "verified": "Verified",
        "sharing": "Sharing switched on",
        "user": "Owner",
        "actions": "Actions"
      },
      "menu": {
        "edit": "Edit",
        "reassign": "Reassign",
        "unbind": "Unbind"
      },
      "batchDialog": {
        "title": "Confirm batch unbind",
        "description": "Unbind {count} selected game account bindings. This cannot be undone.",
        "cancel": "Cancel",
        "confirm": "Confirm unbind"
      }
    },
    "editDialog": {
      "createTitle": "Add game binding",
      "createDescription": "Add a new game account binding for this user",
      "editTitle": "Edit game binding",
      "editDescription": "Update privacy settings for this game account binding",
      "toolboxUserId": "Toolbox user ID",
      "toolboxUserIdPlaceholder": "Enter toolbox user ID",
      "server": "Server",
      "gameUserId": "Game user ID",
      "gameUserIdPlaceholder": "Enter in-game user ID",
      "suiteSettingsTitle": "Suite settings",
      "mysekaiSettingsTitle": "MySekai settings",
      "accountTitle": "Game account",
      "owner": "Owner: user ID {userId}",
      "identityLockedHint": "The server, game ID and owner cannot be changed here; use “Reassign” to move the binding to another user",
      "botsHint": "Sync this data to the matching QQ group bot",
      "permissionHelp": {
        "suite": {
          "allowPublicApi": "When on, anyone who knows this UID can read the account data this user uploaded through the Toolbox API"
        },
        "mysekai": {
          "allowPublicApi": "When on, anyone who knows this UID can read the MySekai data this user uploaded through the Toolbox API",
          "allowFixtureApi": "When on, this UID is listed for MySekai furniture sharing and other players can visit"
        }
      }
    },
    "reassignDialog": {
      "title": "Reassign game account",
      "description": "Move {server} game ID {gameId} from {fromUser} to the target user",
      "targetUserIdLabel": "Target user ID",
      "targetUserIdPlaceholder": "Enter target toolbox user ID",
      "confirm": "Confirm reassign"
    },
    "deleteDialog": {
      "title": "Confirm unbind",
      "description": "This will unbind game account {gameUserId} on {server}",
      "confirm": "Confirm unbind"
    },
    "batchReport": {
      "title": "The batch unbind did not finish for every account",
      "notFound": "This binding no longer exists",
      "permissionDenied": "You may not manage the owner of this binding",
      "failed": "Unbinding failed",
      "failedWithDetail": "Unbinding failed: {detail}"
    },
    "toast": {
      "loadFailedTitle": "Failed to load game bindings",
      "loadFailedFallback": "Load failed",
      "unbound": "Unbound",
      "unbindFailedTitle": "Unbind failed",
      "reassigned": "Reassigned",
      "reassignFailedTitle": "Reassign failed",
      "batchUnbindFailedTitle": "Batch unbind failed",
      "invalidSelectedRecords": "Selected records are invalid",
      "batchUnbound": "{count} bindings unbound",
      "bindingUpdated": "Binding updated",
      "bindingCreated": "Binding created",
      "saveFailedTitle": "Save failed"
    }
  },
  "adminUsers": {
    "role": {
      "user": "User",
      "admin": "Admin",
      "superAdmin": "Super admin"
    },
    "status": {
      "normal": "Normal",
      "banned": "Banned",
      "deleted": "Deleted (legacy)"
    },
    "common": {
      "actions": "Actions",
      "allowed": "Allowed",
      "denied": "Denied",
      "verified": "Verified",
      "unverified": "Unverified",
      "success": "Success",
      "failed": "Failed",
      "edit": "Edit",
      "save": "Save",
      "cancel": "Cancel",
      "confirm": "Confirm",
      "unbound": "Not bound",
      "openMenu": "Open menu",
      "fallback": "—",
      "delete": "Delete",
      "copyId": "Copy user ID",
      "idCopied": "User ID copied",
      "copyFailed": "Copy failed"
    },
    "outcome": {
      "batchTitle": {
        "ban": "The batch ban did not finish for everyone",
        "unban": "The batch unban did not finish for everyone",
        "forceLogout": "The batch logout did not finish for everyone",
        "role": "The batch role change did not finish for everyone",
        "allowCN": "The batch CN permission change did not finish for everyone"
      },
      "userNotFound": "This user does not exist and may have been deleted",
      "permissionDenied": "You may not manage this user",
      "failed": "Action failed",
      "failedWithDetail": "Action failed: {detail}",
      "sessionsMaybeLeft": "Could not confirm that the sessions were ended, please try again. This also appears when the user was not signed in",
      "banSessionsLeft": "Banned, but the sessions were not ended. A banned user still cannot use the account",
      "banTokensLeft": "Banned, but the grants of third-party apps were not revoked. A banned user still cannot use the account",
      "banSessionsAndTokensLeft": "Banned, but the sessions were not ended and the grants of third-party apps were not revoked. A banned user still cannot use the account",
      "emailTaken": "Another account already uses this address",
      "emailHalfUpdated": "The sign-in address was changed, but the copy on this site was not. Confirm again to finish the change"
    },
    "management": {
      "title": "User management",
      "stats": {
        "totalUsers": "All users",
        "newInDays": "+{count} in {days} days",
        "trendLabel": "Daily sign-ups over the last {days} days",
        "staff": "Admin team",
        "staffBreakdown": "Super admins {superAdmin} · Admins {admin}",
        "banned": "Banned",
        "shareOfAll": "{percent} of all users",
        "filtered": "Matching the filters",
        "listed": "Users in this list",
        "listScopeSuperAdmin": "Excludes your own account",
        "listScopeAdmin": "Excludes you and super admins",
        "loadFailed": "Statistics failed to load",
        "retry": "Reload statistics"
      },
      "pageSummary": {
        "count": "This page: {count}",
        "staff": "Admins {count}",
        "banned": "Banned {count}",
        "allowCN": "CN MySekai allowed {count}"
      },
      "filters": {
        "searchLabel": "Search",
        "searchPlaceholder": "Search name, email, user ID or social account…",
        "roleLabel": "Role",
        "roleAll": "All",
        "statusLabel": "Account status",
        "statusAll": "All",
        "allowCNLabel": "CN MySekai permission",
        "allowCNAll": "All",
        "sortLabel": "Sort",
        "sortIdDesc": "ID ↓",
        "sortIdAsc": "ID ↑",
        "sortNameDesc": "Name ↓",
        "sortNameAsc": "Name ↑",
        "sortCreatedAtDesc": "Created time ↓",
        "sortCreatedAtAsc": "Created time ↑",
        "createdFromLabel": "Created from",
        "createdFromPlaceholder": "Filter by start time",
        "createdToLabel": "Created to",
        "createdToPlaceholder": "Filter by end time",
        "allowCNShort": "CN MySekai",
        "toggle": "Filters"
      },
      "batch": {
        "selectedCount": "{count} users selected",
        "banButton": "Batch ban",
        "banDialogTitle": "Confirm batch ban",
        "banDialogDescription": "Ban {count} selected users? This action can be reverted.",
        "banDialogConfirm": "Confirm ban",
        "unbanButton": "Batch unban",
        "forceLogoutButton": "Batch logout",
        "roleButton": "Batch role",
        "roleTitle": "Change role for selected users",
        "rolePlaceholder": "Select target role",
        "roleConfirm": "Confirm",
        "allowCNButton": "Batch CN MySekai permission",
        "allowCNTitle": "Change CN MySekai permission for selected users",
        "allowCNPlaceholder": "Select permission state",
        "allowCNEnable": "Allow CN features",
        "allowCNDisable": "Disable CN features",
        "allowCNConfirm": "Confirm",
        "forceLogoutDialogTitle": "Confirm batch logout",
        "forceLogoutDialogDescription": "Force logout for {count} selected users? Their active sessions will be invalidated.",
        "forceLogoutDialogConfirm": "Confirm logout",
        "roleDialogTitle": "Confirm role change",
        "roleDialogDescription": "Change the role of {count} selected users to {role}?",
        "roleDialogConfirm": "Confirm change"
      },
      "pagination": {
        "prevPage": "Previous page",
        "nextPage": "Next page",
        "totalUsers": "{total} users in total",
        "pageSize": "Per page",
        "jumpToPage": "Jump to page",
        "firstPage": "First page",
        "lastPage": "Last page"
      },
      "table": {
        "columns": {
          "username": "Username",
          "email": "Email",
          "role": "Role",
          "allowCN": "CN MySekai permission",
          "status": "Account status",
          "createdAt": "Created at",
          "user": "User"
        },
        "empty": "No users found",
        "loadError": "Failed to load user list",
        "retry": "Retry",
        "emptyFiltered": "No user matches the current filters",
        "selectPage": "Select this page",
        "selectUser": "Select {name}",
        "viewDetail": "View details"
      },
      "toast": {
        "loadFailedTitle": "Failed to load user list",
        "loadFailedFallback": "Load failed",
        "batchBanSuccess": "Banned {count} users",
        "batchBanFailedTitle": "Batch ban failed",
        "batchBanFailedFallback": "Batch ban failed",
        "batchUnbanSuccess": "Unbanned {count} users",
        "batchUnbanFailedTitle": "Batch unban failed",
        "batchUnbanFailedFallback": "Batch unban failed",
        "batchForceLogoutSuccess": "Forced logout for {count} users",
        "batchForceLogoutFailedTitle": "Batch force logout failed",
        "batchForceLogoutFailedFallback": "Batch force logout failed",
        "batchRoleSuccess": "Updated roles for {count} users",
        "batchRoleFailedTitle": "Batch role update failed",
        "batchRoleFailedFallback": "Batch role update failed",
        "batchAllowCNSuccess": "Updated CN permissions for {count} users",
        "batchAllowCNFailedTitle": "Batch permission update failed",
        "batchAllowCNFailedFallback": "Batch permission update failed"
      }
    },
    "detail": {
      "backToList": "Back to user list",
      "notFound": "User not found; they may have been deleted or the link is wrong",
      "header": {
        "userId": "User ID",
        "banReason": "Ban reason"
      },
      "stats": {
        "gameBindings": "Game accounts",
        "verifiedCount": "{count} verified",
        "authorizedSocials": "Authorized social accounts",
        "mainSocial": "Main binding: {platform}",
        "noMainSocial": "No main social binding",
        "uploads": "Uploads, last {hours} h",
        "uploadBreakdown": "{success} ok · {failure} failed",
        "uploadSuccessRate": "{percent} succeeded",
        "noUploads": "No uploads in this window",
        "systemLogs": "Log entries, last {hours} h",
        "lastAt": "Last {time}",
        "noEvents": "No entries in this window"
      },
      "account": {
        "title": "Account settings",
        "roleHelp": "The new role's permissions apply immediately",
        "iosHelp": "Used by the user's iOS Shortcut to upload data"
      },
      "tabs": {
        "info": "Basic info",
        "activity": "Activity logs",
        "oauth": "OAuth authorizations",
        "game": "Game bindings",
        "social": "Social platform",
        "authSocial": "Authorized social",
        "ios": "iOS upload code"
      },
      "info": {
        "role": "Role",
        "accountStatus": "Account status",
        "email": "Email",
        "registeredAt": "Created at",
        "comingSoon": "In progress...",
        "changeRole": "Change role:",
        "allowCNFeature": "Allow CN MySekai feature",
        "unban": "Unban",
        "ban": "Ban",
        "banDialogTitle": "Confirm ban",
        "banDialogDescription": "Ban user {name}?",
        "forceLogout": "Force logout",
        "resetPassword": "Reset password",
        "restore": "Restore",
        "delete": "Permanently delete",
        "deleteDialogTitle": "Permanently delete account",
        "deleteDialogDescription": "Permanently delete {name} ({userId}), including their login identity, social and game bindings, data grants, upload code and transfer-code vault. This cannot be undone. Audit and upload history will be retained.",
        "deleteConfirmationLabel": "Enter user ID {userId} to confirm",
        "deleteConfirmationMismatch": "The user ID does not match",
        "deleteDialogConfirm": "Permanently delete",
        "forceLogoutDialogTitle": "Confirm force logout",
        "forceLogoutDialogDescription": "Force logout for user {name}? All of their active sessions will be invalidated and they will need to sign in again.",
        "forceLogoutDialogConfirm": "Confirm logout",
        "resetPasswordDialogTitle": "Confirm password reset",
        "resetPasswordDialogDescription": "Reset the password of {name}? The current password stops working at once and all sessions end. Passkeys and linked sign-ins keep working",
        "resetPasswordDialogConfirm": "Confirm reset",
        "roleDialogTitle": "Confirm role change",
        "roleDialogDescription": "Change the role of user {name} to {role}? The new permissions take effect immediately.",
        "roleDialogConfirm": "Confirm change"
      },
      "activity": {
        "title": "Activity logs",
        "uploadLogsTitle": "Upload logs",
        "uploadLogsDescription": "Recent upload attempts for this user, including backend failure details",
        "viewAllUploads": "View all in upload logs",
        "columns": {
          "action": "Action",
          "result": "Result",
          "path": "Path",
          "time": "Time"
        },
        "empty": "No activity logs",
        "listedOf": "Showing the latest {listed} of {total}",
        "listedAll": "{total} entries",
        "showAll": "Show all {count}",
        "showFewer": "Show fewer",
        "byActor": "By {actor}"
      },
      "oauth": {
        "title": "OAuth authorizations",
        "revokeAll": "Revoke all",
        "total": "{count} authorizations in total",
        "activeCount": "{count} active",
        "device": "Device: {name}",
        "empty": "No OAuth authorizations",
        "revokeAllDialogTitle": "Revoke all authorizations",
        "revokeAllDialogDescription": "This revokes all {count} OAuth authorizations for this user and logs them out of all connected third-party apps. Continue?",
        "columns": {
          "client": "App",
          "scopes": "Scopes",
          "createdAt": "Granted at",
          "status": "Status"
        },
        "status": {
          "active": "Active",
          "revoked": "Revoked",
          "clientDisabled": "App disabled"
        }
      },
      "game": {
        "title": "Game account bindings",
        "add": "Add binding",
        "columns": {
          "server": "Server",
          "gameId": "Game ID"
        },
        "edit": "Edit game binding",
        "unbind": "Unbind game account",
        "empty": "No game bindings",
        "total": "{count} accounts",
        "sharingSuite": "Suite sharing {on}/{total}",
        "sharingMysekai": "MySekai sharing {on}/{total}",
        "unbindDialogTitle": "Confirm unbind",
        "unbindDialogDescription": "This will unbind game account {gameUserId}. You can re-add it later."
      },
      "social": {
        "title": "Social platform binding",
        "add": "Add binding",
        "empty": "No social platform binding",
        "delete": "Delete social binding",
        "deleteDialogTitle": "Confirm delete",
        "deleteDialogDescription": "Delete this primary social platform binding? You can add it again later."
      },
      "authSocial": {
        "title": "Authorized social platforms",
        "add": "Add authorization",
        "columns": {
          "platform": "Platform",
          "userId": "User ID",
          "comment": "Comment"
        },
        "empty": "No authorized social platforms",
        "total": "{count} accounts",
        "delete": "Delete authorized account",
        "deleteDialogTitle": "Confirm delete",
        "deleteDialogDescription": "Delete this authorized social platform? You can add it again later."
      },
      "ios": {
        "title": "iOS upload code",
        "regenerate": "Regenerate",
        "generate": "Generate upload code",
        "empty": "No upload code",
        "delete": "Delete upload code",
        "deleteDialogTitle": "Confirm delete",
        "deleteDialogDescription": "Delete the current iOS upload code? You can regenerate a new one afterward.",
        "regenerateDialogTitle": "Confirm regenerate",
        "regenerateDialogDescription": "Regenerate the iOS upload code of user {name}? The current code stops working immediately and the user must update it in their Shortcut.",
        "regenerateDialogConfirm": "Regenerate"
      },
      "dialog": {
        "email": {
          "title": "Change email",
          "description": "Update email address for user {name}",
          "currentEmail": "Current email",
          "newEmail": "New email address",
          "placeholder": "Enter email address",
          "invalid": "Enter a valid email address, e.g. name{'@'}example.com",
          "unchanged": "This is already the current address",
          "confirmTitle": "Change the sign-in email?",
          "confirmDescription": "{name} will be signed out and must use the new address from then on",
          "from": "From",
          "to": "To",
          "confirm": "Confirm"
        },
        "temporaryPassword": {
          "title": "Password reset",
          "description": "This temporary password for {name} is shown only once. Pass it on through a safe channel and ask them to change it right after signing in",
          "copy": "Copy",
          "copied": "Temporary password copied",
          "confirm": "I have saved it"
        },
        "gameBinding": {
          "title": "Add game binding",
          "description": "Add or update game account binding for user {name}",
          "server": "Server",
          "gameUserId": "Game user ID",
          "gameUserIdPlaceholder": "Enter in-game user ID",
          "suiteSettings": "Suite settings",
          "mysekaiSettings": "MySekai settings"
        },
        "social": {
          "addTitle": "Add social binding",
          "editTitle": "Edit social binding",
          "description": "Manage primary social binding for user {name}",
          "platform": "Platform",
          "platformPlaceholder": "Select platform",
          "userId": "User ID",
          "userIdPlaceholder": "User ID on platform"
        },
        "authSocial": {
          "addTitle": "Add authorized social platform",
          "editTitle": "Edit authorized social platform",
          "description": "Manage authorized social accounts for user {name}",
          "platform": "Platform",
          "platformPlaceholder": "Select platform",
          "userId": "User ID",
          "userIdPlaceholder": "User ID on platform",
          "comment": "Comment",
          "commentPlaceholder": "Comment (optional)"
        }
      },
      "toast": {
        "actionFailedFallback": "Operation failed",
        "loadUserFailedTitle": "Failed to load user detail",
        "loadActivityFailedTitle": "Failed to load activity logs",
        "loadOAuthFailedTitle": "Failed to load OAuth authorizations",
        "loadGameBindingsFailedTitle": "Failed to load game bindings",
        "loadSocialFailedTitle": "Failed to load social binding",
        "loadAuthSocialFailedTitle": "Failed to load authorized social platforms",
        "banFailedTitle": "Ban failed",
        "banSuccess": "User banned",
        "banIncompleteTitle": "Banned, but the clean-up did not finish",
        "unbanFailedTitle": "Unban failed",
        "unbanSuccess": "User unbanned",
        "forceLogoutFailedTitle": "Force logout failed",
        "forceLogoutSuccess": "Forced logout completed",
        "forceLogoutIncompleteTitle": "The forced logout may not be complete",
        "deleteFailedTitle": "Delete failed",
        "deleteSuccess": "Account and bindings permanently deleted",
        "restoreFailedTitle": "Restore failed",
        "restoreSuccess": "User restored",
        "resetPasswordFailedTitle": "Password reset failed",
        "resetPasswordSuccess": "Password reset completed",
        "resetPasswordNextStep": "The user sets a new password through email recovery",
        "resetPasswordIncompleteTitle": "Password reset, but the user may still be signed in",
        "updateRoleFailedTitle": "Role update failed",
        "updateRoleSuccess": "Role updated to {role}",
        "updateEmailFailedTitle": "Email update failed",
        "updateEmailSuccess": "Email updated",
        "updateEmailIncompleteTitle": "Email updated, but the user may still be signed in",
        "revokeOAuthFailedTitle": "Revoke failed",
        "revokeOAuthSuccess": "OAuth authorizations revoked",
        "deleteGameBindingFailedTitle": "Delete failed",
        "deleteGameBindingSuccess": "Game binding removed",
        "toggleCNFailedTitle": "Update failed",
        "cnEnabled": "CN MySekai enabled",
        "cnDisabled": "CN MySekai disabled",
        "saveGameBindingFailedTitle": "Save failed",
        "saveGameBindingSuccess": "Game binding saved",
        "regenerateIOSFailedTitle": "Generate failed",
        "missingIOSCode": "Upload code missing in response",
        "regenerateIOSSuccess": "iOS upload code regenerated",
        "deleteIOSFailedTitle": "Delete failed",
        "deleteIOSSuccess": "iOS upload code deleted",
        "deleteSocialFailedTitle": "Delete failed",
        "deleteSocialSuccess": "Social binding deleted",
        "saveSocialFailedTitle": "Update failed",
        "saveSocialSuccess": "Social platform info updated",
        "deleteAuthSocialFailedTitle": "Delete failed",
        "deleteAuthSocialSuccess": "Authorized social platform deleted",
        "saveAuthSocialFailedTitle": "Save failed",
        "saveAuthSocialSuccess": "Authorized social platform saved",
        "authSocialFull": "This user has the maximum of {max} authorized accounts, delete one that is no longer used first",
        "authSocialReplacedTitle": "Saved, but an account added just now was replaced",
        "authSocialReplaced": "Someone added another authorized account for this user at the same moment and this save overwrote it. Check the list and add it again"
      }
    }
  }
} as const
