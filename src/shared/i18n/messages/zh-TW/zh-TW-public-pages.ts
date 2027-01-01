// AUTO-GENERATED zh-TW locale bundle (OpenCC s2twp from zh-CN).
// Namespaces: navigationPages, sponsor, legal
export default {
  "navigationPages": {
    "friendGroups": {
      "description": "PJSK 相關的玩家交流群",
      "title": "推薦群聊",
      "loading": "載入中...",
      "empty": "暫無推薦群聊",
      "count": "{count} 個群",
      "copyNumber": "複製群號 {number}",
      "copied": "已複製群號 {number}",
      "copyFailed": "複製失敗，請手動複製群號",
      "toast": {
        "loadFailedTitle": "載入推薦群聊失敗"
      }
    },
    "friendLinks": {
      "description": "其他好用的 Sekai 站點",
      "title": "友情連結",
      "loading": "載入中...",
      "empty": "暫無友情連結",
      "toast": {
        "loadFailedTitle": "載入友情連結失敗"
      }
    },
    "about": {
      "title": "關於 Project Haruki",
      "subtitle": "服務於世界計畫玩家的社群計畫",
      "projectIntro": {
        "p1Before": "Project Haruki 是",
        "p1Name": "星雲網路 (Seiunx Network)",
        "p1After": "旗下的社群計畫，由專屬的 Haruki Dev Team 負責開發與維護，旨在為《世界計畫 繽紛舞台！ feat. 初音未來》的玩家提供更優質的遊戲服務與社群支援。",
        "p2": "我們的核心專案包括 HarukiBot NEO 和 Haruki 工具箱。其中，HarukiBot NEO 專注於為中文玩家提供便捷、智慧的各種遊戲輔助與實用功能。",
        "p3": "此外，我們也自主開發並維護了一系列高效能的開源底層程式與微服務，為整個 Haruki 生態系統注入強大且穩定的效能支撐，讓每位玩家都能享受流暢、舒適的使用體驗。"
      },
      "structure": {
        "title": "組織結構",
        "haruki": "負責 Project Haruki：HarukiBot NEO、Haruki 工具箱，以及它們背後的服務",
        "seiunx": "負責 Haruki 計畫之外的其他開源專案",
        "projectCount": "{count} 個開源專案"
      },
      "contributors": {
        "title": "貢獻者",
        "subtitle": "Project Haruki 的開發與維護離不開這些人的支援",
        "count": "{count} 人",
        "filterLabel": "按身份篩選",
        "all": "全部",
        "identities": {
          "founder": {
            "label": "創始人",
            "desc": "Project Haruki 的發起人"
          },
          "core": {
            "label": "核心開發",
            "desc": "HarukiBot NEO 的主要開發與維護者"
          },
          "docs": {
            "label": "文件維護",
            "desc": "HarukiBot NEO 的使用文件維護者"
          },
          "collab": {
            "label": "外部協力",
            "desc": "並不歸屬 Haruki Dev Team，但為 Project Haruki 提供了不少幫助的人"
          },
          "sponsor": {
            "label": "金牌贊助",
            "desc": "提供了 HarukiBot NEO 使用的伺服器以及 Haruki Sekai Asset 站伺服器的人"
          }
        },
        "members": {
          "seiun": {
            "name": "星雲希凪",
            "quote": "「有限的生命裡追求無限的可能」"
          },
          "lingqian": {
            "name": "靈潛"
          },
          "deseer": {
            "name": "Deseer",
            "quote": "「空に昇つて、光つて、消えて」"
          },
          "storyxy": {
            "name": "storyxy3",
            "quote": "「Beyond Light」"
          },
          "aposetles": {
            "name": "Aposetles",
            "quote": "文件問題反饋喜歡您來"
          },
          "tianshinling": {
            "name": "天音鈴"
          },
          "yangzi": {
            "name": "巖崎陽子"
          },
          "watagashi": {
            "name": "綿菓子ウニ"
          },
          "middlered": {
            "name": "MiddleRed"
          },
          "dnaroma": {
            "name": "DNARoma",
            "quote": "\"0.1 + 0.2 = 0.300000004\""
          },
          "yamamoto": {
            "name": "山本"
          }
        }
      },
      "projects": {
        "title": "開源專案",
        "subtitle": "我們編寫並維護了一系列開源高效能工具、微服務與應用棧",
        "groups": {
          "haruki": {
            "title": "Haruki Dev Team",
            "desc": "Haruki 計畫專屬的專案與服務"
          },
          "seiunx": {
            "title": "Seiunx Dev Team",
            "desc": "星雲網路旗下的通用開源專案"
          }
        },
        "list": {
          "drawingEngine": {
            "name": "HarukiBot NEO Drawing Engine",
            "desc": "HarukiBot NEO 的圖片渲染服務：接收 JSON 請求，輸出玩家資料、卡牌、活動、歌曲、譜面等圖片。服務層基於自由執行緒 (free-threaded) 的 Python 3.14 與 FastAPI，繪製由 Rust + Skia 原生渲染器完成。"
          },
          "botBackend": {
            "name": "HarukiBot NEO Backend",
            "desc": "HarukiBot NEO 的核心後端：解析 Bot 指令，查詢《世界計畫》與 CHUNITHM 資料並生成回覆，同時負責 Bot 的註冊與鑑權。基於 Go、Fiber 與 Ent。"
          },
          "toolboxBackend": {
            "name": "Haruki Toolbox Backend",
            "desc": "Haruki 工具箱的後端：接收玩家上傳的 Suite 與 MySekai 資料並提供查詢 API，帳號登入與第三方授權由 Ory Kratos 和 Hydra 承擔。基於 Go、Fiber 與 Ent，資料存於 PostgreSQL 與 Redis。"
          },
          "deckService": {
            "name": "Deck Service",
            "desc": "組卡推薦 HTTP 服務：用 Rust 與 Axum 提供介面，通過 FFI 呼叫 C++ 組卡引擎，可靜態連結成單個執行檔。"
          },
          "deckCpp": {
            "name": "Sekai Deck Recommend CPP",
            "desc": "組卡推薦與算分的 C++ 引擎：除列舉搜尋外還提供隨機化與啟發式演算法，同時發布 Python 包與 WebAssembly 包。原始實現來自 ルナ茶，部分修改來自 moe-sekai。"
          },
          "scoresRs": {
            "name": "PJSekai Scores RS",
            "desc": "《世界計畫》譜面解析與渲染庫：讀取 .sus 譜面，生成 SVG 譜面圖，也可用純 Rust 渲染器直接輸出 PNG 或 JPEG。提供 Rust crate、命令列工具與 Python 包。"
          },
          "toolbox": {
            "name": "Haruki Toolbox",
            "desc": "Haruki 工具箱的 Web 前端：遊戲圖鑑、活動衝榜計算與個人資料工具。基於 Vue 3 與 TypeScript，介面使用 Shadcn-Vue 與 Tailwind CSS。"
          },
          "assetUpdater": {
            "name": "Haruki Sekai Asset Updater",
            "desc": "《世界計畫》遊戲資源更新服務：下載並解密資源包，匯出圖片、音訊、影片等素材，再上傳到對象儲存。基於 Rust，解包使用 unity-rs 與 cridecoder。"
          },
          "sekaiApi": {
            "name": "Haruki Sekai API",
            "desc": "面向《世界計畫》五個區服遊戲伺服器的 API 代理：管理各區服的遊戲帳號，處理加密通訊，並自動更新和分發 master data。基於 Rust 與 Axum。"
          },
          "eventTracker": {
            "name": "Haruki Event Tracker",
            "desc": "《世界計畫》活動榜線追蹤服務：定時記錄各區服的排行資料，提供榜線查詢 API 與 WebSocket 即時推送。基於 Rust 與 Axum。"
          },
          "cridecoder": {
            "name": "Cridecoder",
            "desc": "純 Rust 實現的 CRI 中介軟體編解碼庫：支援 ACB、AWB 音訊容器與 USM 影片容器的提取和構建，以及 HCA 音訊的編解碼，並提供 Python 綁定。"
          },
          "unityRs": {
            "name": "Unity RS",
            "desc": "無介面的 Unity 資源讀取與匯出工具：解析資源包，匯出貼圖、音訊和模型（OBJ、FBX）等。提供 Rust 庫、命令列工具以及 Python、Node.js 綁定，實現參考了 AssetStudio 與 AssetStudioMod。"
          }
        }
      },
      "support": {
        "title": "支援 Haruki Dev Team",
        "desc": "Project Haruki 相關專案的開發與維護需要消耗開發團隊大量的人力、財力及精力。為了幫助我們做得更好，歡迎您前往我們的愛發電頁面進行贊助，或檢視我們目前的贊助者名單。",
        "afdianBtn": "贊助我們 (愛發電)",
        "sponsorsBtn": "贊助者名單"
      }
    }
  },
  "sponsor": {
    "hero": {
      "badge": "愛發電贊助",
      "title": "支援 Project Haruki",
      "description": "你的贊助讓 HarukiBot NEO 和 Haruki 工具箱持續執行",
      "cta": "前往愛發電贊助",
      "aboutCta": "關於 Project Haruki"
    },
    "summary": {
      "supporters": "贊助者",
      "current": "當前贊助",
      "former": "曾經贊助",
      "updatedAt": "資料更新於 {time}"
    },
    "sections": {
      "planCount": "{count} 人",
      "current": {
        "title": "當前贊助",
        "empty": "暫無正在贊助的贊助者"
      },
      "former": {
        "title": "曾經贊助",
        "empty": "暫無贊助時長已到期的贊助者"
      }
    },
    "supporter": {
      "anonymous": "匿名贊助者",
      "defaultPlan": "愛發電贊助",
      "pastPlan": "曾經贊助",
      "active": "正在贊助",
      "activeUntil": "贊助至 {date}",
      "expiredAt": "已於 {date} 到期",
      "recent": "近期贊助",
      "supportCount": "已贊助 {count} 次"
    },
    "empty": {
      "title": "暫無贊助資料",
      "unavailableTitle": "贊助名單暫不可用",
      "unavailableDescription": "請稍後再來看看"
    }
  },
  "legal": {
    "common": {
      "eyebrow": "法律條款",
      "toc": "目錄"
    },
    "privacy": {
      "title": "隱私政策",
      "lastUpdated": "最後更新：2027-01-01",
      "intro": "本隱私政策說明 Haruki 工具箱如何收集、使用、儲存、共享和保護您的資訊。Haruki Dev Team 是一個民間業餘開發維護團體，我們會盡力以清晰、剋制和必要的方式處理您的資料。",
      "contactLead": "隱私相關問題請聯絡：",
      "sections": {
        "controller": {
          "title": "1. 服務提供者與適用範圍",
          "paragraphs": {
            "summary": "Haruki 工具箱由 Haruki Dev Team 維護，主要面向中國大陸使用者，同時允許全球使用者訪問和使用。本政策適用於 Haruki 工具箱網站及其相關功能。"
          },
          "bullets": {
            "team": "服務提供者：Haruki Dev Team。我們不是註冊公司，而是民間業餘開發維護團體。",
            "contact": "聯絡信箱見頁面上方。",
            "region": "資料主要儲存在中國大陸；我們也會使用 CDN 以改善訪問體驗。",
            "minors": "本服務目前不設定年齡限制。未成年人使用本服務時，建議在監護人知情和指導下進行。"
          }
        },
        "collection": {
          "title": "2. 我們收集的資訊",
          "paragraphs": {
            "summary": "為了提供帳號、綁定、資料上傳、組卡、控分、工單和安全風控等功能，我們會收集您主動提供的資訊、使用服務時產生的資訊，以及為保障服務執行所必需的技術資訊。"
          },
          "bullets": {
            "account": "帳號與認證資訊：例如信箱、使用者名稱、頭像、OAuth 或第三方登入標識、MFA 狀態、登入會話、IP 地址、User-Agent 和其他必要認證資訊。",
            "game": "遊戲帳號與上傳資料：例如區服、遊戲 UID、玩家暱稱、suite 資料、MySekai 資料、上傳時間、快取資料及與綁定帳號相關的配置。",
            "upload": "上傳內容：上傳的是遊戲返回的完整資料，其中可能帶有您註冊遊戲時填寫的出生日期、裝置型號和作業系統、登入令牌、已關聯的平台以及引繼資訊。工具箱收到這些內容，但不會把它們寫入資料庫；它們會隨第三方 Bot 同步一起發出，見第 6 節。",
            "proxy": "iOS 模組的代理模式：安裝後，遊戲載入帳號資料或烤森資料的請求會經過工具箱伺服器，請求中帶有遊戲的登入令牌。在代理軟體中移除模組即可停止。",
            "profile": "使用者 profile 資料會用於頁面展示和功能計算，但不會儲存到 Haruki 工具箱伺服器。",
            "logs": "執行與安全日誌：例如訪問日誌、錯誤日誌、上傳日誌、風控日誌、管理員操作日誌和必要的介面呼叫記錄。",
            "storage": "必需的本地資料：Cookie 和瀏覽器儲存用於保持登入、防止請求偽造、完成授權跳轉以及記住帳號與語言、主題等設定。攔截它們會導致無法登入。",
            "storageOptional": "非必需的本地資料：例如上次的篩選和顯示方式、常用工具、搜尋記錄、播放佇列和音量、劇情進度、Sekai Station 的置頂和遮蔽、計算器填寫的內容，為了加快開啟速度而快取的遊戲資料、圖片和離線檔案，以及訪問統計用的隨機編號、訪問次數和時間。您可以隨時在瀏覽器中清除或攔截，網站仍可使用，只是不再記住這些內容。"
          }
        },
        "usage": {
          "title": "3. 資訊用途",
          "paragraphs": {
            "summary": "我們僅在提供和維護 Haruki 工具箱及 HarukiBot NEO 相關進階功能所需的範圍內使用您的資訊。"
          },
          "bullets": {
            "service": "提供帳號登入、遊戲帳號綁定、資料上傳、組卡推薦、控分計算、工單處理和偏好設定同步等功能。",
            "security": "進行身份驗證、帳號安全保護、介面限流、濫用檢測、風控審計和異常排查。",
            "support": "定位故障、回覆反饋、處理工單、改進產品體驗和維護服務穩定性。",
            "analytics": "統計公開頁面的訪問量，瞭解哪些功能有人使用。",
            "advanced": "在 Haruki 工具箱與 HarukiBot NEO 中提供與您授權或上傳資料相關的進階功能。",
            "compliance": "在法律法規、監管要求或保護使用者與服務安全所必要的範圍內處理相關資訊。"
          }
        },
        "retention": {
          "title": "4. 資料儲存",
          "paragraphs": {
            "summary": "除非我們主動清理、服務策略調整或法律要求另有規定，伺服器端資料理論上會長期儲存，以便維持帳號綁定、歷史上傳、風控審計和服務連續性。"
          },
          "bullets": {
            "server": "伺服器端資料：遊戲帳號綁定、上傳記錄、帳號資料（Suite）、烤森資料（MySekai）、日誌和管理員操作記錄目前沒有固定儲存期限（引繼碼保險庫除外，見第 5 節）。",
            "local": "本地資料：登出會清理瀏覽器中的部分本地快取使用者資料，但不會自動刪除伺服器端已儲存的資料。",
            "requests": "刪除、匯出或登出帳號目前不能由使用者自助完成；如需處理，請通過聯絡信箱向 Haruki Dev Team 提出請求。"
          }
        },
        "inheritVault": {
          "title": "5. 引繼碼保險庫",
          "paragraphs": {
            "summary": "使用引繼碼上傳資料時，工具箱會在你確認後執行引繼。執行後，生成引繼碼的裝置將無法再登入該遊戲帳號，因此我們會為你簽發新的引繼碼，並把帳號憑據和新引繼碼加密儲存在你的引繼碼保險庫中，以便你能回到自己的帳號。"
          },
          "bullets": {
            "stored": "儲存的內容：遊戲帳號的登入憑據、為該帳號新簽發的引繼碼（引繼 ID 和密碼）、區服、遊戲 UID 以及建立和到期時間。你輸入的原引繼碼只在任務進行中使用，執行引繼後即丟棄，不會儲存。",
            "purpose": "用途：僅用於讓你檢視新引繼碼，或在引繼碼丟失、失效時用儲存的憑據重新簽發引繼碼，從而把帳號引繼回你的裝置。我們不會將其用於其他目的。",
            "encryption": "加密方式：憑據和引繼碼用由你的 Toolbox 密碼（無密碼的帳號使用你設定的保險庫 PIN）派生的金鑰加密，並再由伺服器金鑰加密。單獨拿到資料庫、伺服器金鑰或你的密碼都無法解開。",
            "retention": "儲存期限：引繼碼在簽發後 24 小時刪除，帳號憑據最多儲存 7 天；你點選「我已在手機上恢復」後記錄立即不可讀取，並在幾分鐘內刪除；重置保險庫會刪除全部記錄。",
            "access": "誰能讀取：只有你本人，在輸入 Toolbox 密碼或保險庫 PIN 後才能讀取；Haruki Dev Team 的管理員和運維人員無法讀取。唯一的例外：上傳任務進行期間（最長 1 小時），為了在頁面上向你顯示新引繼碼，伺服器會僅用伺服器金鑰儲存一份最新引繼碼，任務記錄過期後即刪除；帳號憑據從不以這種方式儲存。",
            "audit": "審計與通知：建立、確認、取消任務，儲存憑據，檢視、重新簽發、銷燬記錄以及建立、遷移和重置保險庫金鑰都會記入系統日誌（不含引繼碼、密碼或完整遊戲 UID）；檢視或重新簽發引繼碼時，會向你已驗證的信箱傳送通知。",
            "delete": "如何刪除：你可以隨時在「上傳資料 → 引繼碼」頁面的保險庫中銷燬單條記錄，或重置整個保險庫。若你通過找回密碼重置了 Toolbox 密碼，舊記錄將無法再解開，只能重置保險庫。",
            "local": "本地資料：瀏覽器只記住正在進行的任務編號（最長 1 小時），不會儲存引繼碼或任何密碼；舊版「在當前裝置記住引繼資訊」功能已移除，之前儲存在瀏覽器中的引繼資訊會被自動清除。"
          }
        },
        "sharing": {
          "title": "6. 資訊共享與第三方服務",
          "paragraphs": {
            "summary": "我們不會出售您的個人資訊，也不會將您的資訊用於廣告畫像。除提供服務所必需、下述訪問統計、您主動開啟或授權的共享，或法律要求外，我們不會向無關第三方披露您的資訊。"
          },
          "bullets": {
            "noSale": "不會出售、出租或以廣告畫像為目的共享您的個人資訊。",
            "harukiServices": "您上傳或綁定的資料預設僅用於 Haruki 工具箱與 HarukiBot NEO 提供進階功能服務。只有您自己開啟或授權後，其他人才能得到這些資料：第三方 QQ 群 Bot 同步、公開 API 查詢、OAuth 授權、遊戲帳號資料授權和 QQ 查詢授權。",
            "botSync": "第三方 QQ 群 Bot 同步：您在綁定設定中為烤森Bot、SakuraBot 或 ResonaBot 開啟開關後，每次上傳時，我們都會把完整的上傳資料連同區服和遊戲 UID 傳送給該 Bot 的運營者。帳號資料中帶有的出生日期、裝置資訊、登入令牌、已關聯的平台和引繼資訊也會一併傳送，不受公開 API 和 OAuth 設定的影響。關閉開關只會停止之後的傳送；已傳送的資料由對方儲存，我們無法收回，請聯絡該 Bot 的運營者刪除。對 LunaBot 的同步已於 2027-01-01 停止，此前傳送的資料同樣由其運營者儲存。",
            "grants": "資料授權：獲得遊戲帳號資料授權的使用者，以及該使用者授權過的應用和其 iOS 模組，可以在到期或您撤銷之前使用授權的資料；獲得 QQ 查詢授權的人可以查詢您所有已驗證的遊戲帳號，包括以後綁定的，直到您刪除授權。",
            "analytics": "訪問統計：公開頁面使用 Google Analytics，訪問記錄由本站傳送，不載入 Google 的腳本，也不使用 Cookie。該腳本以前留下的 Cookie 會被刪除，其中的訪客編號繼續使用。Google 會收到頁面地址和標題、來源網站、語言、螢幕大小、瀏覽器資訊、您的 IP 地址、訪問次數和本次訪問的開始時間，以及儲存在瀏覽器中、與帳號無關的隨機編號，並可能在中國大陸以外處理。登入、帳號設定、授權、工單和管理頁面不參與統計，我們也不會向其傳送您的帳號或遊戲資料。您可以用瀏覽器的內容攔截功能或 Google 提供的停用外掛關閉統計，不影響使用。",
            "google": "如果您使用 Google 登入，Google 會按照其自身政策處理相關第三方登入資訊。",
            "cdn": "我們使用 Cloudflare、EdgeOne 和 CDN 服務分發靜態資源、改善訪問速度和可用性。您在設定中選擇 CDN 線路時，登入後的請求和上傳內容也會經過 CDN；OAuth 授權、管理和引繼碼請求不走 CDN 線路。",
            "tickets": "我們可能使用第三方 AI 服務協助處理您提交的工單，工單內容和處理所需的帳號資訊會因此傳送給該服務。",
            "email": "我們使用郵件服務傳送帳號、安全或服務相關郵件。Ory Kratos/Hydra 為自建認證與授權服務。"
          }
        },
        "security": {
          "title": "7. 資訊安全",
          "paragraphs": {
            "summary": "我們會採取合理的技術和管理措施保護資料安全，但任何網際網路服務都無法保證絕對安全。"
          },
          "bullets": {
            "controls": "我們會使用傳輸加密、訪問控制、權限隔離、日誌審計和最小權限等方式降低資料洩露、濫用或未授權訪問風險。",
            "limits": "由於本專案由民間業餘團隊維護，資源和安全能力存在客觀限制。發現安全問題時，請優先通過聯絡信箱負責任地告知我們。"
          }
        },
        "rights": {
          "title": "8. 您的權利",
          "paragraphs": {
            "summary": "在適用法律允許的範圍內，您可以查詢、更正、匯出、刪除部分個人資訊或申請登出帳號。"
          },
          "bullets": {
            "settings": "您可以在帳號設定或相關功能頁面管理部分帳號資訊、綁定資訊和偏好設定。",
            "contact": "如果需要刪除、匯出資料或登出帳號，請通過頁面上方聯絡信箱聯絡 Haruki Dev Team。",
            "limits": "為了安全、審計、爭議處理、服務連續性或法律合規，我們可能無法立即或完整刪除某些日誌、備份或必要記錄。"
          }
        },
        "changes": {
          "title": "9. 政策更新",
          "paragraphs": {
            "summary": "我們可能會根據功能變化、服務調整或合規需要更新本隱私政策。更新後的政策會發布在本頁面，並自發布時生效。"
          },
          "bullets": {}
        },
        "contact": {
          "title": "10. 聯絡我們",
          "paragraphs": {
            "summary": "如果您對本政策、個人資訊處理或帳號資料有任何疑問，請通過頁面上方聯絡信箱聯絡 Haruki Dev Team。"
          },
          "bullets": {}
        }
      }
    },
    "tos": {
      "title": "服務條款",
      "lastUpdated": "最後更新：2026-12-22",
      "intro": "使用 Haruki 工具箱即表示您同意遵守本服務條款。若您不同意本條款，請停止訪問或使用本服務。",
      "contactLead": "條款相關問題請聯絡：",
      "sections": {
        "scope": {
          "title": "1. 適用範圍",
          "paragraphs": {
            "summary": "本條款適用於您訪問和使用 Haruki 工具箱網站、頁面、工具、帳號系統、資料上傳、組卡、控分、工單和相關功能的全部行為。"
          },
          "bullets": {
            "team": "Haruki 工具箱由 Haruki Dev Team 這一民間業餘開發維護團體提供。",
            "unofficial": "Haruki 工具箱是 fan-made / unofficial 專案，與 SEGA、Colorful Palette 及相關權利方不存在隸屬、授權、背書或官方合作關係。",
            "global": "本服務主要面向中國大陸使用者，同時允許全球使用者使用；您應自行確保使用行為符合所在地適用法律法規。"
          }
        },
        "account": {
          "title": "2. 帳號責任",
          "paragraphs": {
            "summary": "您應妥善保管帳號、密碼、MFA、OAuth 授權、遊戲引繼碼及其他憑證，並對帳號下的操作負責。"
          },
          "bullets": {
            "credentials": "如發現帳號異常、憑證洩露或未經授權的使用，應及時修改密碼、撤銷授權並聯系我們。",
            "dataAccuracy": "您應確保提交、綁定或上傳的資料來自您有權使用的帳號，並儘量保證資訊真實、準確、完整。",
            "adminSupport": "為了處理反饋、工單、風控、安全或服務支援，管理員可能檢視與問題相關的使用者資料、上傳記錄、日誌和工單內容；引繼碼保險庫中加密儲存的帳號憑據和引繼碼除外，管理員無法檢視。"
          }
        },
        "acceptableUse": {
          "title": "3. 使用規範",
          "paragraphs": {
            "summary": "您應以合理、合法、善意的方式使用本服務，不得干擾服務執行或損害其他使用者、專案維護者或第三方的權益。"
          },
          "bullets": {
            "lawful": "不得利用本服務從事違法違規、侵權、欺詐、騷擾、繞過限制或其他不當行為。",
            "automation": "未經明確許可，不允許任何形式的自動化訪問、爬蟲、批次請求、批次註冊、批次上傳或介面濫用。",
            "security": "不得嘗試掃描、攻擊、破壞、繞過認證、繞過風控、逆向介面限制或獲取未授權資料。",
            "rateLimit": "我們可能對異常請求、批次請求或濫用行為進行限流、拒絕服務、封禁帳號或阻斷訪問。"
          }
        },
        "dataUse": {
          "title": "4. 使用者資料與授權",
          "paragraphs": {
            "summary": "您上傳、綁定或授權的資料預設僅用於 Haruki 工具箱與 HarukiBot NEO 提供進階功能服務。"
          },
          "bullets": {
            "harukiServices": "除非您自行開啟第三方 QQ 群 Bot 同步、公開 API 查詢，或進行 OAuth、遊戲帳號資料、QQ 查詢授權，第三方服務無法訪問您在 Haruki 工具箱中的綁定和上傳資料。",
            "botSync": "開啟第三方 QQ 群 Bot 同步，即表示您同意把此後每次上傳的完整資料交給該 Bot 的運營者，具體內容見隱私政策第 6 節。這些 Bot 由第三方運營，請只為您信任的 Bot 開啟。",
            "thirdParty": "您通過第三方登入、CDN 或郵件服務產生的資料，可能同時受到對應第三方服務條款與隱私政策約束。",
            "oauth": "如果您主動授權其他應用訪問您的帳號或資料，請自行確認授權範圍和第三方可信度。"
          }
        },
        "betaFeatures": {
          "title": "5. 測試功能與結果準確性",
          "paragraphs": {
            "summary": "部分功能仍處於測試階段，可能存在計算誤差、資料延遲、介面變化或結果不符合預期的情況。"
          },
          "bullets": {
            "deckRecommend": "組卡推薦目前處於測試狀態，推薦結果不保證一定最優或完全符合遊戲內實際表現。",
            "scoreControl": "控分計算目前處於測試狀態，控分結果不保證準確；使用前請自行核對體力消耗、活動配置和遊戲內資料。",
            "noGuarantee": "您應自行判斷和承擔基於推薦、計算或展示結果進行操作所產生的風險。"
          }
        },
        "gameAccountRisk": {
          "title": "6. 遊戲帳號與引繼碼風險",
          "paragraphs": {
            "summary": "Haruki 工具箱可能提供與遊戲資料更新、上傳或引繼碼相關的輔助功能。您應理解這些操作可能存在帳號安全和遊戲服務條款風險。"
          },
          "bullets": {
            "transferCode": "因使用引繼碼更新資料、同步資料或相關操作產生的遊戲帳號封禁、限制、異常或其他風險，由您自行承擔。",
            "accountLoss": "因您未妥善儲存引繼碼、密碼、登入憑證或其他帳號恢復資訊導致的遊戲帳號丟失，我們不承擔責任。"
          }
        },
        "availability": {
          "title": "7. 服務可用性與變更",
          "paragraphs": {
            "summary": "我們會盡力維護服務可用性，但不承諾服務持續、無錯誤、無中斷或永久保留任何功能。"
          },
          "bullets": {
            "changes": "我們可能因維護、安全、濫用防護、成本、產品調整或第三方變化，修改、暫停、限制或下線部分功能。",
            "thirdParty": "第三方登入、CDN、郵件、網路環境、遊戲資料來源或其他外部服務異常，可能影響 Haruki 工具箱的可用性。"
          }
        },
        "enforcement": {
          "title": "8. 違規處理",
          "paragraphs": {
            "summary": "如果您違反本條款或存在危害服務、安全、其他使用者或專案維護者的行為，我們可以採取必要處理措施。"
          },
          "bullets": {
            "ban": "處理措施包括但不限於限制功能、限流、阻斷請求、暫停帳號、封禁帳號或拒絕繼續提供服務。",
            "data": "為調查違規、處理爭議、保障安全或滿足必要審計需要，我們可能保留相關日誌和記錄。"
          }
        },
        "links": {
          "title": "9. 第三方連結與開源專案",
          "paragraphs": {
            "summary": "Haruki 工具箱可能包含指向第三方網站、開源倉庫、文件或社群資源的連結。"
          },
          "bullets": {
            "external": "第三方網站和服務由其各自運營者負責，我們不控制其內容、可用性、安全性或隱私實踐。",
            "openSource": "與開源專案相關的程式碼、依賴和許可資訊，以對應倉庫、許可證檔案和專案說明為準。"
          }
        },
        "liability": {
          "title": "10. 責任限制",
          "paragraphs": {
            "summary": "在法律允許的範圍內，Haruki Dev Team 不對因您使用或無法使用本服務、依賴計算或推薦結果、第三方服務異常、網路故障、不可抗力或非我們可控原因導致的直接或間接損失承擔責任。"
          },
          "bullets": {
            "scope": "本服務按現狀提供，不構成對遊戲結果、帳號安全、資料完整性、服務連續性或特定目的適用性的保證。"
          }
        },
        "changes": {
          "title": "11. 條款更新",
          "paragraphs": {
            "summary": "我們可能不定期更新本條款。更新後的條款會發布在本頁面，並自發布時生效；您在更新後繼續使用本服務，即視為接受修訂後的條款。"
          },
          "bullets": {}
        },
        "contact": {
          "title": "12. 聯絡與爭議處理",
          "paragraphs": {
            "summary": "如果您對本條款或服務使用有疑問、反饋或爭議，請通過頁面上方聯絡信箱聯絡 Haruki Dev Team。我們傾向於通過友好溝通解決問題。"
          },
          "bullets": {}
        }
      }
    }
  }
} as const
