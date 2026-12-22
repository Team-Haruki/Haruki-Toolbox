// AUTO-GENERATED split of the former monolithic en-US locale file.
// Namespaces: userSettings, oauth
export default {
  "userSettings": {
    "afdian": {
      "manualGranted": "An administrator has verified your sponsorship",
      "accessBlocked": "An administrator has disabled your sponsor access. Contact an administrator to restore it.",
      "unlinkManualConfirm": "Unlinking Afdian preserves your manually granted sponsor access and saved frame choices",
      "oauthTab": "Afdian sign-in",
      "methodOAuth": "Verified with Afdian sign-in",
      "methodOrder": "Verified with an order number",
      "upgradeOAuth": "Confirm with Afdian sign-in",
      "order": {
        "tab": "Order number",
        "label": "Afdian order number",
        "placeholder": "Paste the complete Afdian order number",
        "help": "Copy it from My Orders on Afdian; past orders work too. It is not the Alipay or WeChat transaction number. Do not share it.",
        "unavailable": "Order verification is not available yet. Please check back later.",
        "verifyEmail": "Verify your email address in account settings before verifying an order",
        "submit": "Verify order and link",
        "invalid": "Copy the complete Afdian order number. It must contain digits only.",
        "verified": "Order verified. Supporter frames unlocked.",
        "rejected": "The order could not be verified, or its Afdian account is already linked to another Toolbox account. Check the order and try again.",
        "rateLimited": "Too many verification attempts. Please try again later.",
        "failed": "Could not verify the order right now. Please try again later."
      },
      "title": "Afdian account",
      "description": "Any past sponsorship unlocks supporter frames permanently",
      "loading": "Loading…",
      "retry": "Retry",
      "loadFailed": "Could not load your binding. Please retry.",
      "actionFailed": "The action could not be completed. Please try again.",
      "bound": "Linked",
      "unbound": "Not linked",
      "permanent": "Frames permanently unlocked",
      "current": "Current supporter",
      "former": "Past supporter",
      "account": "Afdian user ID: {id}",
      "noSponsorship": "No sponsorship matched yet. If you just sponsored, refresh in a few minutes.",
      "unavailable": "Afdian account linking is not available yet. Please check back later.",
      "bind": "Link with Afdian",
      "unlink": "Unlink account",
      "unlinked": "Afdian account unlinked",
      "refresh": "Refresh sponsorship",
      "unlinkConfirm": "HarukiBot uses the default frame until you relink an Afdian account with sponsorship history. Your frame choices are kept.",
      "callbackTitle": "Afdian authorization",
      "callback_loading": "Confirming authorization and linking your account…",
      "callback_success": "Your Afdian account is linked. Sponsorship records are matched automatically.",
      "callback_failed": "Linking did not complete: the service could not be reached. Please try again later.",
      "callback_conflict": "Linking did not complete: this Afdian account is already linked to another Toolbox account and cannot be linked to this one",
      "callback_expired": "Linking did not complete: the authorization expired or your session changed. Return to account settings and authorize again.",
      "callback_invalid": "Linking did not complete: the authorization details are missing. Return to account settings and authorize again."
    },
    "frames": {
      "lockedOrderOnly": "Verify your sponsorship with an Afdian order number in account settings first",
      "enlarge": "Enlarge example",
      "previewOnly": "Preview only",
      "title": "Supporter frames",
      "back": "Account settings",
      "description": "Shown on your HarukiBot profile images; set one per game account",
      "locked": "Verify your sponsorship in account settings first",
      "lockedTitle": "Sponsorship required",
      "eligibilityLost": "Your sponsor access has lapsed; the frame was not saved",
      "accountTitle": "Apply to a game account",
      "account": "Game account",
      "unverified": "Unverified",
      "verifyFirst": "Verify this game account before saving a frame",
      "noAccounts": "No game accounts linked yet",
      "manageAccounts": "Go to game account management",
      "choose": "Choose a frame",
      "search": "Search frames",
      "default": "Default frame",
      "noResults": "No matching frames",
      "previewTitle": "Preview",
      "example": "Example",
      "panel": "Information panel",
      "profile": "Game profile",
      "previewAlt": "Example game profile with {name}",
      "sampleNotice": "Example data is fictional. This does not change your in-game frame.",
      "save": "Save for this account",
      "saved": "Frame saved",
      "savedDescription": "Query HarukiBot again in about 15 seconds to see the update",
      "saveFailed": "Could not save. Check your sponsorship and account verification, then retry.",
      "loadFailed": "Could not load frames. Please retry.",
      "unsaved": "Unsaved selection",
      "applied": "Matches saved settings"
    },
    "common": {
      "actionFailedTitle": "Action failed",
      "missingUserDescription": "Missing user information. Please sign in again.",
      "cancel": "Cancel"
    },
    "officialBotGuide": {
      "description": "For the official QQ bot (Kanade), get your QID by following the guide, then add it under “Allow other QQ accounts to query my data” below",
      "action": "View the official QQ bot authorization guide"
    },
    "sections": {
      "accountDescription": "Identity, sign-in and security",
      "harukiBotDescription": "Let HarukiBot look up your game data",
      "accountTitle": "Account settings",
      "harukiBotTitle": "HarukiBot data authorization"
    },
    "sekaiData": {
      "region": "Region",
      "masterVersion": "Database version",
      "displayVersion": "Current",
      "fetchVersion": "Latest",
      "localVersion": "Local version",
      "remoteVersion": "Remote version",
      "updatedAt": "Updated at",
      "fileCount": "{count} files",
      "progress": "Status",
      "actions": "Actions",
      "never": "Never",
      "summaryTitle": "Overview",
      "regionCacheTitle": "Region caches",
      "summary": {
        "readyRegions": "Ready regions",
        "cachedFiles": "Cached files",
        "activeTasks": "Active tasks"
      },
      "refreshMasterData": "Update",
      "clear": "Clear",
      "clearDialog": {
        "title": "Clear the game database cache?",
        "description": "This will clear the local game database and song-constant data for {region}. Related data must be downloaded again before use.",
        "confirm": "Clear cache"
      },
      "queueTitle": "Update queue",
      "queueEmpty": "No update tasks",
      "errors": {
        "network": "The game data server could not be reached. Check your connection; if it keeps failing, switch the asset route under Preferences and try again.",
        "timeout": "The game data server took too long to respond. Try again later or switch the asset route."
      },
      "queueDetails": {
        "cacheHit": "Cache is already current; no new files were downloaded",
        "updated": "New cache data was downloaded and written",
        "completed": "Task completed",
        "failed": "Task failed",
        "fileProgress": "Processing {file} ({current}/{total})",
        "file": "Processing {file}",
        "phase": "Current phase: {phase}"
      },
      "status": {
        "idle": "Idle",
        "loading": "Loading",
        "ready": "Ready",
        "clearing": "Clearing",
        "error": "Failed"
      },
      "phases": {
        "queued": "Queued",
        "checking": "Checking version",
        "fetching-master": "Downloading game database",
        "fetching-music-metas": "Downloading song-constant data",
        "writing-cache": "Writing cache",
        "ready": "Ready",
        "clearing": "Clearing cache"
      },
      "queueStatus": {
        "queued": "Queued",
        "running": "Running",
        "done": "Done",
        "error": "Failed"
      }
    },
    "kratosFlow": {
      "description": "You return to account settings after saving",
      "hints": {
        "lastSignInMethod": "This is the only sign-in method. Set a password or add another method before removing it."
      },
      "titles": {
        "profile": "Email and nickname",
        "password": "Change password",
        "mfa": "Two-step verification",
        "oidc": "Linked sign-in accounts"
      },
      "status": {
        "on": "Turned on",
        "pending": "Waiting for confirmation",
        "off": "Not turned on"
      },
      "methodHelp": {
        "passkey": "For signing in without a password. It does not replace the second step.",
        "webauthn": "For hardware keys such as a YubiKey. If your phone, computer or password manager already holds a passkey for this site, do not add it here again; use an authenticator app instead."
      },
      "secondFactor": {
        "requiredTitle": "Two-step verification is needed to continue",
        "requiredDescription": "Set up an authenticator app. You return when it is saved. A passkey does not count as the second step.",
        "readyTitle": "Two-step verification is on",
        "continue": "Continue"
      },
      "providers": {
        "linked": "Linked"
      },
      "confirm": {
        "title": "{action}?",
        "descriptions": {
          "removePasskey": "Once removed, it can no longer sign you in",
          "removeSecurityKey": "Once removed, it can no longer verify a sign-in",
          "disableTotp": "Once turned off, the entry in your authenticator app stops working",
          "disableLookup": "Once turned off, all current codes stop working",
          "unlinkProvider": "Once unlinked, this account can no longer sign you in",
          "generic": "This cannot be undone"
        },
        "actions": {
          "remove": "Remove",
          "disable": "Turn off",
          "unlink": "Unlink"
        }
      },
      "redirect": {
        "title": "Taking you to the sign-in service…",
        "destination": "Destination: {host}",
        "unreachable": "The sign-in service did not respond. Check your connection and retry",
        "backToSettings": "Back to account settings"
      },
      "toast": {
        "savedTitle": "Settings updated",
        "profileSavedDescription": "Email or nickname updated successfully",
        "passwordSavedDescription": "Password settings updated successfully",
        "mfaSavedDescription": "Two-step verification settings updated successfully",
        "socialSavedDescription": "Social sign-in settings updated successfully",
        "genericSavedDescription": "Identity settings updated successfully"
      },
      "groups": {
        "profile": "Profile",
        "password": "Password",
        "oidc": "Linked accounts",
        "passkey": "Passkey sign-in",
        "webauthn": "Hardware security keys",
        "totp": "Authenticator app",
        "lookupSecret": "Backup recovery codes"
      }
    },
    "profileCard": {
      "title": "Profile",
      "description": "Avatar, nickname and email binding"
    },
    "securityCard": {
      "title": "Sign-in & security",
      "description": "Password, two-step verification, Google sign-in and signed-in devices"
    },
    "account": {
      "title": "Avatar settings",
      "description": "Manage your Haruki Toolbox avatar",
      "changeAvatar": "Change avatar",
      "uploading": "Uploading...",
      "autoUploadHint": "After selecting an avatar image, it is cropped to square and compressed before upload",
      "toast": {
        "previewFailedTitle": "Preview failed",
        "previewFailedDescription": "Failed to read avatar file. Please try again.",
        "invalidAvatarTypeTitle": "Unsupported avatar format",
        "invalidAvatarTypeDescription": "Please choose an image file",
        "avatarTooLargeTitle": "Avatar file too large",
        "avatarTooLargeDescription": "Please choose an image smaller than {sizeMb} MB",
        "savedTitle": "Avatar updated",
        "savedDescription": "Avatar uploaded successfully",
        "saveFailedTitle": "Avatar upload failed",
        "saveFailedDescription": "Avatar upload failed. Please try again later."
      }
    },
    "email": {
      "unbound": "Unbound",
      "title": "Email settings",
      "description": "Manage your email binding",
      "kratosManagedDescription": "Change email, nickname or password",
      "kratosManagedHint": "Use the button below to open the edit page; you will be brought back automatically when done",
      "currentEmailLabel": "Current email",
      "currentNicknameLabel": "Current nickname",
      "unsetNickname": "Not set",
      "nicknameLabel": "Nickname",
      "changeButton": "Manage email & nickname",
      "unverifiedTitle": "Email not verified yet",
      "unverifiedHelp": "Verify your email before confirming sponsorship with an Afdian order number",
      "verifyButton": "Verify email"
    },
    "password": {
      "title": "Password",
      "description": "Manage your Haruki Toolbox account password",
      "kratosManagedHint": "Use the button below to open the edit page; you will be brought back automatically when done",
      "changeButton": "Change password"
    },
    "mfa": {
      "title": "Two-step verification",
      "description": "An authenticator app, hardware security keys, backup recovery codes and passkey sign-in",
      "hint": "Opens the setup page; you will be brought back automatically when done",
      "manageButton": "Manage two-step verification"
    },
    "social": {
      "title": "Linked sign-in accounts",
      "hint": "Opens the setup page; you will be brought back automatically when done",
      "manageButton": "Manage Google sign-in"
    },
    "sessions": {
      "title": "Signed-in devices",
      "page": {
        "description": "See and sign out the devices that are signed in",
        "title": "Signed-in devices",
        "refresh": "Refresh",
        "currentSession": "This device",
        "otherSessions": "Other devices",
        "empty": "No other devices are signed in",
        "unknownDevice": "Unknown device",
        "loginAt": "Signed in",
        "lastVerified": "Last verified",
        "expiresAt": "Expires at",
        "securityLevel": {
          "label": "Security level",
          "normal": "Standard",
          "twoFactor": "Two-step verification"
        },
        "revokeOne": "Sign out",
        "revokeOneNamed": "Sign out “{device}”",
        "revokeOthers": "Sign out all",
        "revokeOneDialog": {
          "title": "Sign out this device?",
          "description": "“{device}” ({meta}) will have to sign in again"
        },
        "revokeOthersDialog": {
          "title": "Sign out all other devices?",
          "description": "The other {count} device(s) will have to sign in again. If you suspect someone else signed in, change your password as well."
        },
        "sessionExpired": "Your sign-in has expired. Sign in again.",
        "goLogin": "Sign in",
        "loadFailed": "Signed-in devices could not be loaded. Try again later.",
        "revokeFailed": "Sign-out failed. Try again.",
        "revokeOthersFailed": "Signing out the other devices failed. Try again."
      }
    },
    "imBinding": {
      "title": "Bind my QQ (verify it's you)",
      "fields": {
        "platform": "Platform",
        "account": "Account",
        "verificationStatus": "Verification status"
      },
      "status": {
        "verified": "Verified",
        "unverified": "Unverified"
      },
      "unbindButton": "Unbind",
      "unbindDialog": {
        "title": "Confirm unbind?",
        "description": "You can no longer query your data through HarukiBot with this account, and everyone under “Allow other QQ accounts to query my data” is removed too",
        "confirm": "Confirm"
      },
      "selectPlatformPlaceholder": "Select platform",
      "accountPlaceholder": "Enter account ID",
      "emailVerifyRequiredHint": "Verify your email before binding",
      "actions": {
        "sendEmailCode": "Send email code",
        "generateCode": "Generate code"
      },
      "dialog": {
        "title": "Social platform verification",
        "qqDescription": "Enter the code sent to your QQ mailbox",
        "otherDescription": "Send the code below to HarukiBot in a private message on that platform, then come back and click Verify",
        "qqCodePlaceholder": "Enter email verification code",
        "verifyButton": "Verify"
      },
      "toast": {
        "emailNotVerifiedTitle": "Email not verified",
        "emailNotVerifiedDescription": "Please verify your email before managing social platform bindings",
        "sendFailedTitle": "Send failed",
        "sendFailedFallback": "The code was not sent. Check the QQ number and retry; if it keeps failing, try again later.",
        "completeCaptchaDescription": "Please complete the human verification first",
        "verificationCodeSentTitle": "Verification code sent",
        "verificationCodeSentDescription": "Please check QQ {account}'s mailbox",
        "generateFailedTitle": "Generation failed",
        "generateFailedFallback": "The code was not generated. Try again later.",
        "incompleteResponseDescription": "Incomplete response data; generate a new code",
        "codeGeneratedTitle": "Verification code generated",
        "missingQQAccountDescription": "Please enter QQ account first",
        "invalidQQAccountDescription": "QQ number must be digits only",
        "invalidQQBotAccountDescription": "The official QQ bot user ID (QID) has the wrong length; copy it in full from the bot's reply",
        "missingAccountDescription": "Please enter the account ID to bind",
        "verifyFailedTitle": "Verification failed",
        "verifyFailedFallback": "Verification did not pass. Check the code and retry; if it expired, send a new one.",
        "inputQQCodeDescription": "Please enter the code from email",
        "verifySuccessTitle": "Verification successful",
        "missingStatusTokenDescription": "Verification timed out. Please generate a new code.",
        "notVerifiedTitle": "Not verified",
        "notVerifiedDescription": "Verification is not completed yet",
        "notVerifiedFallbackDescription": "Please complete verification on the social platform and try again",
        "unboundSuccessTitle": "Unbound"
      }
    },
    "imAuthorization": {
      "title": "Allow other QQ accounts to query my data",
      "addButton": "Add authorization",
      "emptyTitle": "No authorized platforms yet",
      "platformPlaceholder": "Select social platform",
      "platforms": {
        "qq": "QQ",
        "qqbot": "QQ Official Bot",
        "discord": "Discord",
        "telegram": "Telegram"
      },
      "fields": {
        "platform": "Platform",
        "account": "Account",
        "remark": "Remark",
        "allowFastVerification": "Allow Fast Verification",
        "allowFastVerificationHint": "This user can see your verified game UIDs and pass account verification in HarukiBot quickly",
        "qqbotAccountHint": "The official QQ bot user ID (QID): get it from the bot per the guide and copy it in full"
      },
      "fastVerificationBadge": "Fast verification",
      "actions": {
        "edit": "Edit",
        "delete": "Delete"
      },
      "dialog": {
        "createTitle": "Add query authorization",
        "editTitle": "Edit query authorization",
        "createDescription": "They can query all your verified game accounts, including ones you bind later, until you delete this",
        "editDescription": "Change the account, remark or fast verification",
        "bindFirstHint": "Bind your own QQ above first"
      },
      "deleteDialog": {
        "title": "Confirm deletion",
        "description": "Delete {platform} {userId}? This action cannot be undone.",
        "deleting": "Deleting..."
      },
      "toast": {
        "saveFailedTitle": "Save failed",
        "saveFailedFallback": "The authorization was not saved. Check the account and retry; if it keeps failing, try again later.",
        "accountRequiredDescription": "Please enter account",
        "accountQQNumericDescription": "QQ number must be digits only",
        "accountQQBotLengthDescription": "The official QQ bot user ID (QID) has the wrong length; copy it in full from the bot's reply",
        "saveSuccessTitle": "Authorization saved",
        "deleteSuccessTitle": "Authorization removed",
        "deleteFailedTitle": "Delete failed",
        "deleteFailedFallback": "The authorization was not removed. Try again later."
      }
    },
    "oauthAuthorizations": {
      "description": "See and revoke third-party apps' access",
      "title": "Authorized applications",
      "refresh": "Refresh",
      "count": "{count} applications",
      "emptyTitle": "No authorized applications",
      "authorizedAtPrefix": "Authorized at",
      "revokeApp": "Revoke all access for this app",
      "devices": {
        "title": "Authorized devices ({count})",
        "unnamed": "Unnamed device",
        "revoke": "Revoke this device"
      },
      "clientType": {
        "bot": "Bot",
        "website": "Website"
      },
      "deviceDialog": {
        "title": "Revoke this device",
        "description": "“{label}” will lose access to your account through {clientName}; the app's other devices and browser grants are not affected"
      },
      "dialog": {
        "title": "Revoke authorization",
        "description": "{clientName} will no longer be able to access your data",
        "revoke": "Revoke",
        "revoking": "Revoking...",
        "devicesNote": "This also revokes it on {count} device | This also revokes it on {count} devices"
      },
      "toast": {
        "fetchFailedTitle": "Failed to load authorization list",
        "fetchFailedFallback": "Check your connection and retry; if it keeps failing the service may be temporarily unavailable",
        "revokeSuccessTitle": "Authorization revoked",
        "revokeFailedTitle": "Revoke failed",
        "revokeFailedFallback": "The authorization is still active. Try again later; if it keeps failing, refresh the list to check its state.",
        "deviceRevokeSuccessTitle": "Device revoked",
        "deviceNotFound": "This device's authorization no longer exists; the list was refreshed",
        "deviceRevokeFailedTitle": "Could not revoke the device",
        "deviceRevokeRetry": "The device could not be revoked right now. Try again later."
      }
    },
    "gameBinding": {
      "description": "Manage the game accounts bound to your toolbox account",
      "title": "Game account management",
      "alert": {
        "line1": "A game account on a given server can be bound by only one toolbox user",
        "line2": "Bind and verify your QQ so the bot can recognise you"
      },
      "addButton": "Bind new account",
      "listTitle": "Bound accounts · {count}",
      "listTitleEmpty": "Bound accounts",
      "emptyTitle": "No game account bound yet",
      "unverifiedHint": "Verify it to set it as default or grant it to others",
      "relatedTitle": "Grants and bots",
      "sharing": {
        "label": "Sharing switched on",
        "suite": "Account data {count}",
        "mysekai": "MySekai data {count}"
      },
      "region": {
        "jp": "JP",
        "en": "Global",
        "tw": "TW",
        "kr": "KR",
        "cn": "CN"
      },
      "status": {
        "verified": "Verified",
        "unverified": "Unverified",
        "default": "Default"
      },
      "actions": {
        "edit": "Edit",
        "grants": "Data grants",
        "receivedGrants": "Received grants",
        "delete": "Delete",
        "setDefault": "Set as default account"
      },
      "editDialog": {
        "createTitle": "Add account",
        "editTitle": "Edit account",
        "subtitle": "Bind a game account and set data sharing",
        "verifyHint": "Put a code into your in-game profile signature to prove the account is yours",
        "uidHint": "The number under your ID in the in-game Profile screen",
        "identityLockedHint": "Server and UID cannot change; if wrong, delete and bind again",
        "basicInfoTitle": "Basic account info",
        "serverPlaceholder": "Select server",
        "verifyButton": "Verify",
        "fields": {
          "server": "Server",
          "userId": "Game UID",
          "verificationStatus": "Verification"
        },
        "suite": {
          "title": "Account data (Suite)"
        },
        "mysekai": {
          "title": "MySekai data"
        }
      },
      "validation": {
        "uidRequired": "Enter your game UID",
        "uidChangedReverify": "The game UID changed; please verify again"
      },
      "deleteDialog": {
        "title": "Confirm deletion",
        "description": "Game UID {userId} on {server} will be unbound. Uploaded data stays on the server, and whoever verifies and binds this UID next can read it."
      },
      "verifyDialog": {
        "title": "Verification code generated",
        "description": "Put the code into your in-game profile signature",
        "codeLabel": "Verification code",
        "copyButton": "Copy code",
        "steps": {
          "copy": "Click “Copy code” above",
          "paste": "Open the game → Profile → edit the signature, paste the whole code (including the slashes) and save",
          "returnHome": "Go back to the game's home screen and make sure the signature was saved",
          "save": "Return here, close this window and click Save to finish verification"
        },
        "afterwards": "Once verified you can change the signature back",
        "confirmButton": "Done, close this window"
      },
      "permissions": {
        "botsTitle": "Sync to QQ group bots",
        "botsHelp": {
          "suite": "Every upload goes in full to the third-party bots you pick, including birthday, device details and login token; switching off stops new uploads but takes nothing back",
          "mysekai": "Every upload goes in full to the third-party bots you pick; switching off stops new uploads but takes nothing back"
        },
        "unsafeBadge": "Unsafe",
        "bots": {
          "allowSakura": "SakuraBot",
          "allow8823": "Kaosen Bot",
          "allowResona": "ResonaBot",
          "allowLuna": "LunaBot"
        },
        "suite": {
          "allowPublicApi": {
            "title": "Allow public lookups by other sites/bots",
            "description": "Anyone who knows your UID can view your uploaded account data through the toolbox API"
          },
          "allowSakura": {
            "title": "Sync to SakuraBot (QQ group bot)",
            "description": "Sync account data to SakuraBot. Only needed if you use that bot."
          },
          "allow8823": {
            "title": "Sync to Kaosen Bot (QQ group bot)",
            "description": "Sync account data to Kaosen Bot. Only needed if you use that bot."
          },
          "allowResona": {
            "title": "Sync to ResonaBot (QQ group bot)",
            "description": "Sync account data to ResonaBot. Only needed if you use that bot."
          },
          "allowLuna": {
            "title": "Sync to LunaBot (QQ group bot)",
            "description": "Sync account data to LunaBot. Only needed if you use that bot."
          }
        },
        "mysekai": {
          "allowPublicApi": {
            "title": "Allow public lookups by other sites/bots",
            "description": "Anyone who knows your UID can view your uploaded MySekai data through the toolbox API"
          },
          "allow8823": {
            "title": "Sync to Kaosen Bot (QQ group bot)",
            "description": "Sync MySekai data to Kaosen Bot. Only needed if you use that bot."
          },
          "allowResona": {
            "title": "Sync to ResonaBot (QQ group bot)",
            "description": "Sync MySekai data to ResonaBot. Only needed if you use that bot."
          },
          "allowLuna": {
            "title": "Sync to LunaBot (QQ group bot)",
            "description": "Sync MySekai data to LunaBot. Only needed if you use that bot."
          }
        }
      },
      "grants": {
        "title": "Game account data grants",
        "description": "Let another toolbox user view or upload this account's data for a limited time",
        "receivedDescription": "Game account data other toolbox users granted to you",
        "selectedAccount": "Selected account: {account}",
        "noSelectedAccount": "No account selected",
        "ownedTitle": "Data granted from this account",
        "receivedTitle": "Data granted to me",
        "receivedUseHint": "Available in the account selector on each feature page",
        "ownerFallback": "Toolbox user {id}",
        "emptyOwned": "No grants for this account",
        "emptyReceived": "No received grants",
        "editingBadge": "Editing",
        "fallback": "—",
        "yourUserId": "Your toolbox user ID:",
        "dataType": {
          "suite": "Account data",
          "mysekai": "MySekai data",
          "profile": "Profile"
        },
        "permission": {
          "read": "Allow reading",
          "write": "Allow uploads (on my behalf)",
          "readOnly": "Read only",
          "writeOnly": "Write only",
          "readWrite": "Read & write"
        },
        "actions": {
          "refresh": "Refresh",
          "save": "Save grant",
          "saveChanges": "Save changes",
          "cancelEdit": "Cancel editing",
          "edit": "Edit grant",
          "revoke": "Revoke grant"
        },
        "form": {
          "title": "New grant",
          "editTitle": "Editing grant: {grantee} / {dataType}",
          "lockedWhileEditing": "To change the grantee or data type, cancel and add a new grant",
          "granteeUserId": "Grantee toolbox user ID",
          "granteeUserIdPlaceholder": "For example 1234567890",
          "dataType": "Data type",
          "expiresAt": "Expires at",
          "expiresAtHelp": "Up to one year",
          "profileHint": "Each view by the grantee fetches live from the game server through your account",
          "permissions": "Permissions",
          "writeHint": "“Allow uploads” only uploads and updates data: no reading, binding or privacy changes, or re-granting",
          "reachHint": "Apps the grantee has authorized and their iOS module can use this grant too",
          "profileReadOnlyHint": "Profile grants are read-only",
          "writeTargetNotice": "Uploads by the grantee will directly update {dataType} for {account}. Double-check the server and game account.",
          "writeOnlyNotice": "Read is unchecked: the grantee can upload but cannot view this account's existing data"
        },
        "table": {
          "expiresAt": "Expires at"
        },
        "revokeDialog": {
          "title": "Revoke data grant",
          "description": "This revokes {grantee}'s “{dataType}” grant ({permissions}) for {account}. They lose access immediately, but data already fetched is not deleted.",
          "confirm": "Revoke grant"
        },
        "validation": {
          "verifiedOnly": "Only verified bound accounts can create data grants",
          "granteeRequired": "Enter a grantee user ID",
          "selfGrant": "You cannot grant access to yourself",
          "dataType": "Only account data, MySekai data and profile are supported",
          "permissionRequired": "Tick at least one permission; use “Revoke grant” in the list to remove a grant",
          "profileReadOnly": "Profile does not support upload permission",
          "expiryRequired": "Pick an expiry time",
          "futureExpiry": "Expiry must be a future time",
          "maxExpiry": "Expiry can be at most one year from now"
        },
        "toast": {
          "loadFailedTitle": "Failed to load data grants",
          "saveFailedTitle": "Failed to save data grant",
          "saveFailedFallback": "The grant was not saved. Check the grantee user ID and expiry time and retry.",
          "deleteFailedTitle": "Failed to revoke data grant",
          "saved": "Data grant saved",
          "updated": "Data grant updated",
          "deleted": "Data grant revoked"
        }
      },
      "toast": {
        "setDefaultSuccessTitle": "Default account updated",
        "setDefaultFailedTitle": "Failed to set default account",
        "setDefaultFailedFallback": "The default account was not changed. Try again later.",
        "deleteSuccessTitle": "Deleted",
        "deleteFailedTitle": "Delete failed",
        "saveSuccessTitle": "Saved",
        "saveFailedTitle": "Save failed",
        "saveFailedFallback": "The account settings were not saved. Try again later; when adding an account, make sure the code is in your in-game signature.",
        "verifyBeforeCreateDescription": "Before adding a new account, click Verify to generate a code and complete setup in game",
        "uidMustBeNumericDescription": "Game UID must be numeric only",
        "generateCodeFailedTitle": "Unable to generate verification code",
        "generateCodeFailedFallback": "Check the server and game UID and retry; if it keeps failing, try again later",
        "selectServerAndUidDescription": "Select server and enter game UID first",
        "missingCodeDescription": "Verification code was not returned",
        "copySuccessTitle": "Copied",
        "copyFailedTitle": "Copy failed",
        "clipboardUnsupportedDescription": "Clipboard is not supported in this environment. Please copy the code manually.",
        "copyFallbackDescription": "Please select and copy the verification code manually"
      }
    }
  },
  "oauth": {
    "scope": {
      "userRead": "Read profile",
      "bindingsRead": "Read linked accounts",
      "gameDataRead": "Read game data",
      "gameDataWrite": "Upload game data",
      "stationRoomWrite": "Submit room numbers (Sekai Station)",
      "openid": "Verify your identity and sign you in with your Haruki account",
      "profile": "See your display name",
      "email": "See your email address",
      "offlineAccess": "Keep using the permissions above while you are offline",
      "unknown": "Other permission ({scope})"
    },
    "scopeDescription": {
      "gameDataRead": "Covers game accounts you own or were granted read access to",
      "gameDataWrite": "Covers game accounts you own or were granted write access to",
      "stationRoomWrite": "Submit room numbers to Sekai Station on your behalf"
    },
    "scopeTag": {
      "write": "Write",
      "offline": "Offline",
      "unknown": "Unrecognized"
    },
    "common": {
      "app": "App",
      "account": "Signed in as",
      "switchAccount": "Switch account",
      "backHome": "Back to home",
      "loading": "Loading the request…",
      "leaving": "Moving on… If nothing happens, go back to the app",
      "loadFailed": "Could not load the request",
      "retry": "Retry",
      "scopesTitle": "This app will be able to",
      "noScopes": "This app requested no extra permissions",
      "writeWarning": "The app will be able to submit data as you; only agree if you trust it"
    },
    "login": {
      "unknownApp": "Unknown app",
      "title": "Sign in to continue",
      "signInButton": "Sign in",
      "continueButton": "Continue",
      "freshLogin": "This app asks you to sign in once more",
      "signInAgain": "Sign in again",
      "cancel": "Cancel",
      "rejectDescription": "The authorization request was cancelled before login",
      "invalidTitle": "Invalid sign-in request",
      "invalidDescription": "Go back to the app that started it and sign in again",
      "toast": {
        "missingRedirect": "Redirect URL was not returned",
        "retry": "Unable to continue sign-in. Please try again."
      }
    },
    "consent": {
      "unknownApp": "Unknown app",
      "title": "Authorization request",
      "returnTo": "Then goes to",
      "returnToDevice": "A program on this device",
      "returnToUnknown": "Not stated by the app",
      "audience": "Access is meant for",
      "switchAccountRejectDescription": "The user chose to switch account; start the sign-in again",
      "subjectMismatchTitle": "This authorization request belongs to another account",
      "subjectMismatchDescription": "Start the sign-in again from the app, or switch to the account that started it",
      "reject": "Reject",
      "authorize": "Authorize",
      "authorizing": "Authorizing...",
      "rejectDescription": "You declined this authorization",
      "invalidTitle": "Invalid authorization request",
      "invalidDescription": "Go back to the app that started it and sign in again",
      "toast": {
        "missingRedirect": "Redirect URL was not returned",
        "retry": "Unable to complete authorization. Please try again."
      }
    },
    "logout": {
      "title": "Sign out",
      "confirmHint": "This signs you out of this site; access you gave to apps stays valid until you revoke it in Authorized apps",
      "cancel": "Cancel",
      "confirm": "Sign out",
      "loggingOut": "Signing out...",
      "invalidTitle": "Invalid sign-out request",
      "invalidDescription": "Go back to the app that started it and try again",
      "localSignedOutDescription": "You are not signed in right now",
      "toast": {
        "missingRedirect": "Redirect URL was not returned",
        "retry": "Unable to complete sign-out. Please try again."
      }
    },
    "device": {
      "framed": {
        "title": "Open this page in a new window",
        "open": "Open in a new window"
      },
      "signedOut": {
        "title": "Sign in to authorize a device",
        "signIn": "Sign in"
      },
      "unavailable": {
        "title": "Device sign-in is not available yet",
        "description": "Try again later"
      },
      "inAppBrowser": {
        "title": "Open this page in your system browser",
        "description": "An in-app browser may not share your sign-in with the system browser",
        "copy": "Copy page address",
        "copied": "Page address copied",
        "copyFailed": "Could not copy. Please copy the address manually."
      },
      "entry": {
        "title": "Authorize a device",
        "description": "Enter the code shown on your device or program",
        "codeLabel": "Device code",
        "submit": "Continue",
        "submitting": "Checking..."
      },
      "review": {
        "title": "Device authorization request",
        "clientId": "Client ID",
        "badge": {
          "official": "Official",
          "public": "Public app",
          "verified": "Verified client"
        },
        "publicHint": "Anyone can start a request in this app's name. Only continue if you started it on your own device just now.",
        "deviceLabelTitle": "App's own description",
        "deviceLabelHint": "Provided by the device and not verified",
        "deviceLabelEmpty": "The device gave no description",
        "requestedAt": "Requested at",
        "remaining": "Time left",
        "phishingWarning": "Only continue if you started this yourself just now. Never enter a code someone else sent you.",
        "codeLabel": "Code your device should show",
        "labelTitle": "Device name (optional)",
        "labelHint": "Up to 64 characters",
        "acknowledge": "I confirm that I started this myself just now, on my own device or program",
        "approve": "Allow",
        "approving": "Authorizing...",
        "deny": "Deny",
        "notMe": "I didn't start this",
        "outcomeUnknown": "We could not confirm whether the authorization went through; check your device, and select Allow again only if it does not show success"
      },
      "result": {
        "approvedTitle": "Authorized",
        "approved": "Go back to your device. It should show “Authorized as {name}”. If this wasn't you, revoke it in Authorized apps right away.",
        "unconfirmedTitle": "Authorization not confirmed",
        "unconfirmed": "The authorization may have gone through. Check your device; if it does not show success, get a new code on the device.",
        "deniedTitle": "Authorization denied",
        "expiredTitle": "Code expired",
        "failedTitle": "Authorization failed",
        "errorTitle": "Cannot continue",
        "retryOnDevice": "Get a new code on your device",
        "newCode": "Enter a new code",
        "authorizedApps": "View authorized apps"
      },
      "rateLimited": "Too many attempts. Try again in {seconds} s.",
      "error": {
        "feature_disabled": "Device sign-in is not available yet",
        "unsupported_media_type": "The request format is not supported. Reload the page and try again.",
        "origin_rejected": "This request origin is not allowed. Open this page from the Haruki Toolbox site.",
        "invalid_request": "The request is invalid. Check your input and try again.",
        "malformed_code": "That doesn't look like a device code. Check the code shown on your device.",
        "invalid_code": "The code is invalid, expired or already used by another account. Get a new code on your device.",
        "rate_limited": "Too many attempts. Please try again later.",
        "code_expired": "The code has expired. Get a new code on your device.",
        "already_handled": "This code has already been handled",
        "flow_conflict": "The request changed. Select Continue again.",
        "session_changed": "Your sign-in session changed. Select Continue again.",
        "ack_required": "Tick the confirmation box first",
        "client_unavailable": "This app is currently unavailable",
        "approval_failed": "The authorization could not be completed. Please try again.",
        "temporarily_unavailable": "The service is temporarily unavailable. Please try again later.",
        "unknown": "Network or unknown error. Please try again later."
      }
    }
  }
} as const
