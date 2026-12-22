# 台中高工資訊科 科網（tcivs-cse）

科學會維護的資訊科網站。做成像 App 一樣的 PWA，可以加到手機主畫面。使用者主要是學生和科幹，以手機瀏覽為主。

## 技術選擇（不要自行更換）
- 前端：Vite + Vue 3（Composition API）+ Vue Router + vite-plugin-pwa
- 後端：Firebase（不另外架伺服器）
  - Firebase Hosting：放網站，網址 `tcivs-cse.web.app`
  - Firebase Authentication：只開 Google 登入
  - Firestore：地區 `asia-east1`
- 不使用 Firebase Storage。圖片放在 `public/images/`；後台上傳的科幹／老師照片在瀏覽器壓成 400×400 JPEG，以 data 網址存在該文件的 photo 欄位（規則限制 120,000 字元）。公告內文圖片、活動照片一張一份文件（見下面資料結構，`src/utils/imageDocs.js`），長邊 1600、規則限制 600,000 字元
- 部署：GitHub Actions，push 到 main 就自動部署（用 `firebase init hosting:github` 產生）
- 科網本身不做 Online Judge：解題系統由另一組製作、架在別台機器，科網只放連結。帳號跟科網共用（見下面「之後的平台」），除此之外跟科網的 Firebase 專案分開

## 登入與權限
- 只有學校 Google Workspace 網域 `@tcivs.tc.edu.tw` 的帳號可以登入。前端要加 `hd` 參數，並在登入後檢查 email，網域不對就馬上登出
- **真正的權限限制一律寫在 `firestore.rules`**，前端的檢查只負責使用者體驗
- 角色存在 `users/{uid}.role`，分成三種：`student`（預設）、`officer`（科幹）、`admin`（管理員）

| 角色 | 公開頁面 | 學生限定內容 | 編輯內容 | 設定權限 |
|---|---|---|---|---|
| 訪客（未登入） | ✓ | — | — | — |
| student | ✓ | ✓ | — | — |
| officer | ✓ | ✓ | ✓ | — |
| admin | ✓ | ✓ | ✓ | ✓ |

- 使用者第一次登入時建立 `users/{uid}`，`role` 固定為 `student`。規則必須禁止使用者自己修改 role
- 規則的「校內成員」要同時符合：用 Google 登入（`sign_in_provider == 'google.com'`）、email 已驗證、學校網域。資安原則和要在帳號後台做的設定見 `HANDOVER.md` 第 9 節；交接總表在第 0 節

## Firestore 資料結構
- `announcements/{id}`：title, body, category（活動/考試/行政/其他）, pinned (bool), audience（public / school）, createdAt, updatedAt, authorUid, images（內文圖片 id 清單，最多 9 張；內文的 `[圖1]` 指第一張）。圖片在 `announcements/{id}/images/{imageId}`（只有 data 欄位），看得到公告的人才看得到圖
- `events/{id}`：title, type（exam / activity / holiday）, start (timestamp), end (timestamp，可省略), note
- `officers/{id}`：name, position, duty, photo（`/images/...` 路徑或上傳的 data:image 網址）, order (number), term（例如 "115"）, postUrl（幹介貼文連結，https，可省略）
- `activities/{id}`：title, date (timestamp), note, photo（封面裁成 16:9 的小圖，data:image）, photos（照片 id 清單，最多 30 張）, coverId（哪一張當封面）, updatedAt。照片在 `activities/{id}/photos/{photoId}`（只有 data 欄位），科學會頁點封面開相簿。**只放照片**（2026-12 起不放影片）；以前上傳的影片（video 欄位、`activities/{id}/videoChunks`）編輯儲存或刪除時會一起清掉，規則還保留這些欄位只是為了相容舊資料。科學會頁的活動紀錄只列這些（2026-12-16 起行事曆上的活動不再自動列進來），每場一頁 `/council/activities/:id`，可分享
- `settings/site`：examDate（統測日期，首頁倒數用；沒填就用學校行事曆的「統一入學測驗」）, igUrl
- `teachers/{id}`：name, title（職稱）, education, certificates, photo（`/images/...` 或 data:image）, order, retired (bool)。沒有資料時前台顯示 `src/constants/teachers.js`（資訊科官網抄來的）
- `content/{section}`：section 是 bell（作息，首頁「現在第幾節」用）/ links（常用連結）/ freshman（新生專區：steps）/ intro（科系簡介：lead, topics, certificates, future） / sig（共學社群頁：lead, modules（id, label, tag, lead, points, url；url 空白＝即將推出）, steps, faq，後台「共學社群」分頁改）/ awards（競賽成績：craft, skills, fair，後台「競賽成績」分頁改）；另有 updatedAt, updatedBy。沒有資料時用 `src/constants` 的預設內容
- 資訊科官網消息不在 Firestore：`scripts/fetch-dept-news.mjs` 從資訊科官網消息公佈欄抓標題和連結存成 `src/data/dept-news.json`，每天部署時更新，公告頁列在「資訊科官網」
- 歷屆科幹、團體照不在 Firestore：寫在 `src/constants/officers.js`（取自科學會 IG 幹介），照片在 `public/images/officers/`、`public/images/council/`
- 資訊科班級課表不在 Firestore：`scripts/fetch-timetable.mjs` 從學校課表網站（https://ns.tcivs.tc.edu.tw/html2100/index_class.htm ，Big5、照座標排的網頁）抓資訊科六個班存成 `src/data/timetable.json`，每天部署時更新。登入的同學依帳號看出班級（`src/utils/studentClass.js`：u 後兩碼是入學年，31 = 113 學年度入學、41 = 114、51 = 115，年級照現在的學年度自動算；接著 06 甲、07 乙；最後兩碼是座號）；不是 u＋數字開頭的是老師，第一次登入選是哪位老師（`users/{uid}.teacher`），看自己在資訊科班級的課，權限跟學生一樣，首頁「今天」照該班課表顯示，時間用作息表（content/bell）
- 學校行事曆不在 Firestore：`scripts/fetch-calendar.mjs` 從教務處公開 Google 日曆（reg@tcivs.tc.edu.tw）抓下來存成 `src/data/school-calendar.json`，每天部署時更新，前台和後台新增的 events 合併顯示（同一天同名以後台的為準）
- `users/{uid}`：termsVersion、termsAt（第一次登入同意的使用條款版本和時間，建立帳號時規則檢查；條款在 `src/constants/terms.js`，`/terms` 頁和第一次登入的 `TermsAsk.vue` 用）, teacher（老師帳號選的「我是哪位老師」，'none' = 不是老師；只有不是 u＋數字開頭的帳號能改）, email, displayName（自己在「我的帳號」可以改，網站上顯示這個）, classCode（自己選的班級，空的就從帳號看；規則只接受資訊科六個班的課表代碼）, role, createdAt, photo（自己在「我的帳號」換的頭像，256×256 JPEG data 網址，規則限制 60,000 字元；空的就用 Google 帳號的頭像，'none' 是不要頭像、顯示空的頭像圖示。只有自己和管理員看得到）, prefs（自己的首頁設定：countdowns 最多 4 個倒數代碼，hide 要收起來的首頁區塊；規則限制格式。沒登入時存在瀏覽器 localStorage 的 cse-prefs）
- `securityReports/{id}`：資安回報（/security，正式開放後也保留）。uid, email, where（在哪裡，可空）, text（最多 4000 字）, device, status（open/done）, createdAt。學校帳號都能送、只有 admin 讀得到／改狀態／刪（後台「資安回報」分頁）。頻率限制在 `securityReportLimits/{uid}`（lastAt, reportId，跟回報同一批寫入，同一帳號 10 分鐘一則）。原則和聯絡信箱在 `src/constants/security.js`，`public/.well-known/security.txt` 同一個信箱
- `access/{uid}`：管理員封鎖／允許（後台學生名單，正式開放後也有效）。state（banned 封鎖：不管什麼身分都不能用、會被登出並看到封鎖說明頁；allowed 允許：不受內測限制）, email, note, by（哪位管理員）, at。自己讀得到自己的，只有 admin 能列出和寫，不能動自己。規則 `notBanned()`、`myAccess()`；說明在 `src/constants/access.js`
- 後台擴權（2026-12-19）：`users/{uid}`.perms（科幹能改的後台分頁代碼清單，沒有＝全部；代碼在 `src/constants/perms.js`，規則 `can()`）、`adminNotes/{uid}`（管理員備註 note, by, at，只有 admin 讀寫；不放 users 是因為本人讀得到自己的 users 文件）、lastSeen（最後上線，自己寫伺服器時間，6 小時更新一次）；`access/{uid}`.until（限時封鎖的到期時間，過了自動當一般狀態，規則 `accessState()`、前端 `effectiveAccess()`）；管理員可以刪別人的 users 文件和彩蛋紀錄（清除帳號資料）
- `adminLogs/{id}`：後台操作紀錄。by, email, action（例如 'announcement.save'，說明在 `src/stores/admin.js` 的 `LOG_ACTIONS`）, target, detail, at。科幹以上只能用自己的名字記，只有 admin 讀得到，不能改不能刪。寫入成功後用 `logAction()`／`logged()` 順便記
- `views/{yyyymmdd}`：每天（台灣時間）打開網站的次數 n，訪客也能記但只能替今天 +1；`presence/{sid}`：即時人數，每個分頁每 5 分鐘寫一次 at（伺服器時間）和 u（有沒有登入），不記是誰。都在 `src/utils/traffic.js`，只在正式網址記；只有 admin 讀得到（後台「數據」）
- `betaBlocked/{uid}`：email, reason（other 不是資訊科／late 名單確定後才登入）, at。內測期間被擋的人登入時網站自己記一筆（只能記自己），只有 admin 讀得到，後台學生名單「內測被擋」用。判斷條件在 `src/utils/betaAccess.js`
- `notifications/{id}`：通知（右上角鈴鐺）。title（≤60）, body（≤500）, kind（notice 一般／important 重要／event 活動／exam 考試／system 系統）, aud（收件對象代碼清單，最多 300：'all'、'staff' 老師、'role:officer'、'role:admin'、'u:{uid}'；後台選班級時在發送當下換成那班每個人的 u:uid）, audLabel（後台看的說明）, link（站內網址，可空）, createdAt, by。只有 admin 能發、能刪，不能改；每個人只讀得到 aud 有自己的（查詢用 array-contains-any，不用複合索引）。一則一份文件、不替每個人複製，已讀記在自己的 `users/{uid}`：notifReadAt（全部已讀的時間）、notifRead（之後一則一則讀過的 id，最多 100 個，例如 'n:{id}'、'a:{公告 id}'）。新公告直接從公告併進鈴鐺，不另外存。程式在 `src/stores/notifications.js`、`src/components/NotifPanel.vue`，後台「通知」分頁 `src/components/admin/AdminNotifs.vue`
- `towerPlayers/{uid}`：疊大樓今天最高的一局，一人一份、隔天蓋掉。day（整數 20261222）, cls（班級代碼）, floors（1–100）, taps（每次點擊的時間，逗號分隔）, v（遊戲版本）, at。只有本人和管理員讀得到。`towerBoard/{yyyymmdd}`：{ 班級代碼: { floors, people } }，大家都能看。兩份要同一批寫入，規則檢查班級總和剛好加上多疊的層數（`towerBoardMove()`）。規則沒辦法重玩一局，所以後台「數據」用 `replay` 重算，對不上的列出來讓管理員移除
- `fees/{id}`：科費帳本一筆。term（學年度，例如 "115"）, seq（帳本順序，上期結餘是 0）, date（選填）, title（用途）, kind（opening 上期結餘／income 收入／expense 支出）, amount（整數，元）, note, updatedAt, updatedBy。來源是科學會的 Google 試算表（用途、餘額、收入、支出、結算），後台「科費收支」分頁可整份貼上匯入。只有校內帳號讀得到（/fees 頁沒登入只顯示登入按鈕），科幹以上能寫。程式裡不放任何金額

## 頁面
導覽固定 5 格：首頁、行事曆、公告、科學會、共學社群（電腦在上方；手機在底部，只有觸控裝置才有底部導覽列）。上方導覽列最左邊是 logo，最右邊是頭像（點了從右邊打開選單，取代以前的「更多」：我的帳號、後台、登出，以及競賽成績、科系簡介、新生專區、教師團隊、常用連結，`src/components/AccountMenu.vue`），頭像左邊有「解題系統 ↗」直接到 OJ（窄手機寫「OJ」）和通知鈴鐺（`NotifPanel.vue`）；黑底／白底切換在「我的帳號」→ 設定 → 外觀（`ThemeToggle.vue`）

- **首頁** `/`：統測倒數（最上方，數字要大）→ 今天（登入而且看得出班級的同學，照自己班的課表：現在／下一節上什麼、今天的課）→ 這週 → 共學社群（解題系統的入口和教學連結，放在上面比較顯眼）→ 近期事項 3 到 5 則（每則顯示「剩 N 天」）→ 置頂公告
- **行事曆** `/calendar`：可切換月曆和清單；考試、活動、放假用三種顏色區分，畫面上要有色塊說明
- **公告** `/news`，以及單篇公告 `/news/:id`：有分類篩選，置頂的排最前面
- **科學會** `/council`：最上面是團體照，下面用分頁切換「本屆科幹／活動紀錄／歷屆科幹」（記在 `?tab=`）。科幹每位都點得進去 `/council/:id`（去背大頭照、幹介貼文連結）；活動紀錄是後台新增的活動（每場一頁 `/council/activities/:id`），依學年度分組；歷屆科幹是 IG 幹介封面。選舉專區暫時不做
- **關於資訊科** `/more`（以前叫「更多」，不在導覽列，從頭像選單的各項目進來）：最上面是目錄（共學社群、競賽成績、科系簡介、新生專區、教師團隊），下面是常用連結（不放課表和校務系統）、教師團隊、新生專區（不放 Q&A）、科系簡介（含課程規劃、升學率，整理自資訊科官網，在 `src/constants/about.js`）。不放作息時間和資訊大樓
- **共學社群** `/sig`（導覽列第 5 格）：SIG 底下三塊——學習資源、共學平台、解題系統（OJ）。解題系統已上線（https://judge.tcivs.org），另外兩塊顯示「即將推出」。內容在 `src/constants/platforms.js`，上線後填網址。頁內有「解題系統怎麼用」教學（`#oj-guide`：用科網帳號登入、送出、結果代碼、常見問題，內容在 `platforms.js` 的 `OJ_GUIDE`）。首頁、頁尾也有共學社群的入口。外部學習網站（科內解題系統、ZeroJudge、APCS、運算思維挑戰賽）放在更多頁的常用連結
- **競賽成績** `/awards`（從頭像選單進去）：工科技藝競賽（電腦軟體設計、電腦修護）、全國技能競賽（分區賽／全國賽，依職類整理）、臺灣國際科展（含作品題目），三個分頁（`?tab=`），資料預設在 `src/constants/competitions.js`（整理自資訊科官網），後台「競賽成績」分頁改過就存在 `content/awards`（craft、skills、fair 三張一列一個人的清單，`src/utils/awardsData.js` 負責跟分組格式互換），新成績從後台加。工科、技能競賽分頁最上面是統計（`src/components/AwardStats.vue`：三個算出來的數字＋一張圖，工科賽是名次分布百分比、技能競賽是每屆得獎人次，自動從資料算）
- **疊大樓** `/play`（小遊戲，不用登入）：規則在 `src/play/tower.js`（不碰畫面；同一個 key 每個人遇到的樓一樣，`replay(key, taps)` 可以用點擊紀錄重算層數，改到會影響結果的數字要把 `VERSION` 加一），畫面 `src/play/towerRenderer.js`（canvas 2D，顏色讀 base.css 變數），紀錄和外觀解鎖 `src/play/records.js`（存在 localStorage `cse-tower`），元件 `src/components/play/TowerGame.vue`。每天依台灣日期輪一種工法（`RULES`）。首頁共學社群下面、頭像選單、側邊欄、搜尋、頁尾都有入口。測試在 `tests/tower.test.js`。**班級排行** `src/play/board.js`、`src/components/play/ClassBoard.vue`：資訊科六個班，每人今天最高的一局加起來，每人最多算 100 層（`MAX_FLOORS`，規則要一起改）；自己打開「算進班上」才上傳，只公開班級總和。預覽網址不能登入，顯示的是假資料
- **資訊科農場** `/play/farm`（小遊戲，不用登入）：機櫃兩排、每排三格，點一下種、點一下收，關掉網頁照樣長、不會枯死。規則在 `src/play/farm.js`（純函式，時間和亂數從外面傳；六種種子各有一種怪作物、有保底；`HYBRIDS` 相鄰合併出來的 15 種；`ROOMS` 今天的機房，照台灣日期輪；摸貓 `pet()`），存檔 `src/play/farmStore.js`（localStorage `cse-farm`，不上傳），像素圖 `src/play/farmArt.js`（16×16 字元圖，顏色用 base.css 的 `--farm-*`，混種的圖是兩種各取一半自動拼的），畫面 `src/components/play/FarmRack.vue`。分享「會動的花」的連結帶 `?flower=1`，對方看到的是枯的。小遊戲之間用 `src/components/play/GameNav.vue` 切換，農場和釣魚共用 `src/styles/play.css`、圖鑑 `src/components/play/GameBook.vue`。測試在 `tests/farm.test.js`
- **水溝釣魚** `/play/fish`（小遊戲，不用登入）：兩支竿子，手上那支（`hand`）釣腳邊、溝中間，架著的（`stand`）釣對面、水管裡，可以同時放；上鉤後不會跑掉，關掉網頁也算時間。規則在 `src/play/fish.js`（純函式，時間和亂數從外面傳；`SPOTS` 四個地方、`DAYS` 今天的水溝照台灣日期輪、假動作 `nibs`、保底），存檔 `src/play/fishStore.js`（localStorage `cse-fish`，不上傳），場景 `src/play/fishRenderer.js`（132 像素高的小畫布放大，顏色 `--ditch-*`），像素圖 `src/play/fishArt.js`（登記進農場的 `ART`，id 不能撞名），元件 `src/components/play/FishPond.vue`。圖鑑最後一格「右腳的藍白拖」是故意永遠釣不到的。測試在 `tests/fish.test.js`
- **程式裡的公告**：`src/constants/site-news.js` 的公告（id 用 site- 開頭）會跟 Firestore 的公告合併顯示，用在競賽成績這類一定要有的公告
- **登入**：點右上角的頭像（沒登入是人形線條），選單最上面有「用學校帳號登入」，連到 `/login`。只收學校帳號，第一次登入的人是 student。登入後頭像換成自己的（自己換的 → Google 頭像 → 都沒有就是人形線條），`/login` 變成「我的帳號」頁（換頭像、改名字、選班級、身分、登出，科幹有「進後台」）。科幹打開 `/admin` 沒登入會被帶到 `/login?next=`，登入後回後台
- **安裝提示**（2026-12-18 起）：還沒安裝成 App（不是從主畫面／App 打開）時，底部一直有一條玻璃提示（`src/components/InstallBar.vue`，手機在底部控制列上面、電腦在右下角；不能關）。瀏覽器給了安裝視窗就直接叫出來，iPhone／Android 手動／Mac Safari 在提示裡展開步驟（`src/utils/install.js` 的 `installMode`、`INSTALL_STEPS`）；裝不了的瀏覽器不顯示。頭像選單也有「加到主畫面」
- **小提示**（`src/components/GuideHint.vue`）：新手教學以外，在用得到的時候浮出一句（例如搜尋快捷鍵、訂閱行事曆；不放沒登入的註冊提醒）；手機上一次開啟最多一則、6 秒自己收起、有安裝提示時不出現，每則在這台裝置只出現一次（localStorage `cse-hints`）。新增提示加在元件裡的 `HINTS`
- **手機 App 版頁尾**（2026-12-20）：`m-app` 時不放大頁尾，只留一行定位聲明（`SiteFooter.vue`）；版本日誌、使用條款、功能／資安回報、原始碼、IG 在頭像選單的「關於科網」（`AccountMenu.vue`）
- **原始碼**：repo 是公開的，版本日誌和頁尾有「原始碼」連結，網址在 `src/constants/source.js`；版本日誌最上面寫著網站是誰做的
- **內部測試**（`src/constants/beta.js`，2026-12-14 08:00 到 12-16 16:00）：開始前和結束後一般人只看到「等待中」／「已結束」頁，管理員不受影響（上面一條「管理員模式」）；測試期間一定要登入，最上面一條「目前正在進行內部測試」＋「回報問題」（存在 `reports/{id}`：uid, email, kind（bug/idea/other）, text, page, device, status（open/done）, createdAt, shots（截圖 id 清單，最多 3 張，圖在 `reports/{id}/shots/{shotId}`，只有 data 欄位）；學生只能送、科幹看得到、admin 能刪），後台「問題回報」分頁看。內測結束後改從 `/security` 最下面的「功能回報」（`src/components/FeedbackForm.vue`，頁尾「資安回報」下面有連結）送到同一個 `reports`。本機 `npm run dev` 不受影響，網址加 `?beta=before／during／after` 看效果。內測只開放資訊科（`CSE_ONLY` ＋ `firestore.rules` 的 `cseOnly()`：資訊科甲乙班學生、老師帳號（選「不是老師」的除外）、科幹、管理員；其他人登入後登出、規則也擋）；名單在 `MEMBERS_UNTIL`（2026-12-14 18:40，規則 `betaMembersUntil()`）凍結，之後才第一次登入的學生帳號先不能用（老師帳號不受影響），被擋時顯示 `CONTACT` 聯絡信箱。正式開放時把 `ENABLED`、`CSE_ONLY` 改成 false，`cseOnly()` 改成 `return false;`。測試清單在 `內測/`
- **後台** `/admin`：只有 officer 以上看得到（路由守衛加上規則雙重保護）
  - 分頁：公告（新增、編輯、刪除、置頂、選擇顯示對象、內文插入圖片）、行事曆（學校行事曆自動同步＋科學會自己的活動）、活動紀錄（好幾張照片，選一張當封面）、科幹資料（可貼上 IG 名單一次新增）、老師、網站內容（作息、連結、新生專區、科系簡介）
  - 「競賽成績」分頁（科幹以上）：工科技藝競賽、全國技能競賽、臺灣國際科展的成績，一列一個人（`src/components/admin/AdminAwards.vue`）
  - 「共學社群」分頁（科幹以上）：改共學社群頁的說明、每一塊、解題系統教學、常見問題（`src/components/admin/AdminSig.vue`）
  - 「科費收支」分頁（科幹以上）：從試算表貼上匯入整份帳本（會先檢查結算），或一筆一筆改
  - 「學生名單」分頁只有 admin 看得到：登入過的人數、各班人數、名單（頭像、名字、email、班級、第一次登入日），可以依班級篩選、用名字或 email 找（規則只允許 admin 列出 users）；每個人可以封鎖／解封，內測被擋的人可以「允許使用」
  - 「權限」分頁只有 admin 看得到：用 email 搜尋使用者並修改 role；只有一位管理員時提醒再加一位；每位科幹可以打開「分頁權限」勾選能改的分頁（沒勾的分頁他在後台看不到）
  - 「學生名單」點名字打開用戶詳情（`AdminUserDetail.vue`）：身分、分頁權限、封鎖（可以限時）、備註、清除帳號資料；「選取多人」可以批次封鎖、允許、恢復、改身分
  - 「數據」分頁只有 admin 看得到（`AdminStats.vue`）：即時人數、瀏覽次數、用戶統計、待處理回報、疊大樓點擊紀錄對不上的，匯出 CSV（`src/utils/csv.js`）
  - 「操作紀錄」分頁只有 admin 看得到（`AdminLogs.vue`）：依人、類別、關鍵字篩選
  - 「通知」分頁只有 admin 看得到：選對象（全部／班級／老師／科幹／管理員／指定的人）和類型發通知，看發過的、刪除
  - 「資安回報」分頁只有 admin 看得到：從 /security 送來的資安回報，可以標已處理、刪除
  - 「備份」分頁只有 admin 看得到：下載加密的備份檔、從備份勾選還原（`src/utils/backup.js`、格式在 `src/utils/backupFormat.js`）。超過 14 天沒備份，後台最上面提醒（`src/utils/backupReminder.js`，記在裝置上）。每週自動備份（`.github/workflows/backup.yml` ＋ `scripts/backup-firestore.mjs`）是選用的，要另外設定唯讀服務帳號
- **搜尋引擎**（2026-12-18）：頁面標題、描述、要不要收錄寫在 `src/constants/seo.js`（新增公開頁面要加進去）；部署時 `scripts/make-share-pages.mjs` 替公開頁面做 `dist/{path}.html`、做 `dist/sitemap.xml`；`public/robots.txt` 擋後台；`index.html` 有 JSON-LD（網站名稱、科學會）；預覽網址自動 noindex
- **分享預覽**：部署時 `scripts/make-share-pages.mjs` 替每篇公開公告做 `dist/news/{id}.html`（og 標籤、第一張圖當預覽圖），`firebase.json` 開了 cleanUrls；校內公告不做

## 設計原則
- 整體設計一定要靠設計巧思做到一眼就看懂：資訊有清楚的層級，每個區塊先講結論，例如「距離二段還有 12 天」
- 黑白為主，輔色是 logo 原稿的紫色 `#8b3dff`；同一種顏色在整個網站只代表一種意思。紫色只用在主要按鈕、目前所在／今天、游標；考試紅、活動綠、放假橘只出現在小圓點、細線和「剩幾天」數字；其他一律黑白灰。顏色只用 `base.css` 的變數，元件裡不寫新色碼
- 字型（皆為 SIL OFL）：中文台北黑體（切片放在 `public/fonts/taipei-sans`，用 `scripts/make-webfont.py` 產生）、英數字 Space Grotesk、程式碼風格小標 JetBrains Mono（後兩者用 Google Fonts）。不要用只有個人授權的字型
- 電腦優先：內容最寬 1200px，電腦用上方導覽列和多欄版面；手機（360 到 430）也要好用，900px 以下改成單欄；底部導覽列只給 900px 以下的觸控裝置（電腦視窗拉窄也不出現），PWA 照常
- 液態玻璃（2026-12-18）：浮起來的東西用 `.glass`，電腦版首頁卡片加 `.lg`；邊緣打光、滑鼠亮光（`src/utils/glassLight.js`）都在 base.css 最後一段。「現在／今天」要跳出來的一塊用 `--solid-*`，滑過的玻璃用 `--hover-glass*`，深色模式自動換，不要再寫 `var(--ink)` 當底色
- 不用卡片框（圓角框、陰影、發光邊框）。像編排過的刊物：區塊用「粗線＋標題」開頭，內容用細線分隔的條列，靠字級和留白分層級。全站共用 `base.css` 裡的樣式（`.section-head`、`.entries`／`.entry`、`.link-list`、圓形勾選、`.switch`），不要每頁自己發明。前台要跳出面板一律用 `src/components/AppSheet.vue`（手機從底部升起、電腦從右邊滑出，跟頭像選單同一套），`EditorDialog` 只給後台用；狀態不用圓點
- 動畫要連貫、合理：全站共用同一組時間和曲線（`--dur-*`、`--ease-*`），進場一律「往上浮＋淡入」，換頁用 View Transitions（新頁從點擊位置圓形擴散開來）。招牌互動：倒數數字滾輪、條列滑過時顏色漲滿、游標（移動時拉長＋拖尾、顯示動作文字）、導覽文字翻轉、底片顆粒質感、首頁跑馬燈、釘住畫面的捲動動畫（大字逐字亮起、橫向時間軸）、互動式終端機。跟著滑鼠的效果（光暈、游標、磁吸按鈕、條列滑過）只在有滑鼠的電腦上；自訂游標（`CursorFollower.vue`）開著時 `html.has-cursor` 整站藏掉系統游標（輸入框例外，換成文字游標），游標本身搬到 body 底下、放最高層，任何面板或彩蛋都不能蓋過它，元件裡也不要再寫 `cursor: pointer` 期待它出現；不是 a／button 但可以點的元素加 `role="button"`／`role="link"` 或 `data-clickable`，游標外圈才會放大；需要系統游標的互動區（例如消消樂畫布的十字）加 `data-native-cursor`、樣式寫在 `--native-cursor`，範圍內用系統游標、移出去換回自訂游標；換頁和手機底部導覽列的動畫手機也有。都要尊重「減少動態效果」設定。標題不做亂碼「解碼」特效（2026-12-15 全站拿掉）
- 手機版（2026-12-15 起，App 風格）：`<html class="m-app">` 時（900px 以下的觸控裝置；預覽網址和本機可用 `?app=1`／`?app=0` 強制）套用 `src/styles/mobile-app.css`：淺灰底＋白色圓角卡片、底部只放圖示（中間是 logo 回首頁）。上面「不用卡片框」只管電腦版。元件的 scoped 樣式寫 `.m-app .xxx`，不要用 `:global(.m-app)`（Vue 會把整個選擇器編成只剩 `.m-app`，整頁空白）；JS 用 `src/utils/mobileApp.js` 的 `isMobileApp`。所有功能都要在手機上找得到
- 支援深色模式：預設跟著系統設定，右上角的太陽／月亮按鈕可以自己切換黑底／白底（記在 localStorage）；載入畫面也跟著底色
- 文字一律用繁體中文

## 彩蛋
- 清單、解鎖紀錄、全站觸發在 `src/eggs/index.js`；解鎖呼叫 `unlock('id')`。2026-12-14 起紀錄依帳號記在 `users/{uid}/eggs/{id}`（at = 伺服器時間，只能新增），沒登入不記錄；舊的 localStorage `cse-eggs` 已作廢。新增彩蛋時 `firestore.rules` 的彩蛋 id 清單要一起加
- 網頁上不寫觸發方式，HANDOVER、CHANGELOG 也不寫；終端機 `eggs` 看進度、`eggs hint` 給提示
- 聖誕節、新年的特別裝飾和彩蛋之後再做（還沒上線）

## 工作方式
- 照下面的階段一步一步做，每完成一個階段就停下來，說明做了什麼、我要怎麼測試
- 2026-12-14 起：上線和部署（含 `firestore.rules`）直接做，不用先問我（畫面上看得到的改動除外，見下一條）；但改規則一定要先跑規則測試、補測試
- 畫面上看得到的改動（版面、顏色、動畫、文字、圖示等，電腦版和手機版都算）：先開 PR 讓預覽網址部署好，把預覽和截圖給我看，我說「上線」才合併到 main。看不到的改動（規則、資安、資料、修 bug 不影響畫面）照上一條直接上線
- 每次上線都在 `CHANGELOG.md` 最上面記一段（日期＋改了什麼）
- 不要 commit 任何服務帳號金鑰或 `.env` 秘密檔（Firebase 前端的 web config 不算秘密，可以 commit）
- 用 Firebase Emulator 在本機測試登入和規則；替規則寫測試（`@firebase/rules-unit-testing`），至少要測：校外帳號被擋、學生不能寫入、學生不能改自己的 role

## 之後的平台（規劃中，還沒動工）
- **解題系統（OJ）**：2026-12 上線，https://judge.tcivs.org （另一組製作，repo `qnianjun/tcivs-judge`，Go＋Judge0，三台機器，網域 tcivs.org 由他們管）。**帳號跟科網共用**（2026-12 起）：解題系統登入頁用科網的 Firebase 登入（學校 Google 帳號），把 ID token 交給他們的後端驗證（aud／iss＝`tcivs-cse`、限學校網域），再發他們自己的登入狀態；`judge.tcivs.org` 已加進 Firebase Authentication 的授權網域。他們**只用科網的登入確認身分**，不能讀寫科網的 Firestore、不能拿科網的部署金鑰或服務帳號、不能跟科網同一台機器。管理員仍用他們自己的帳密。他們的頁面也從科網載入台北黑體（`public/fonts/taipei-sans/taipei-sans.css`，`firebase.json` 對 `/fonts/**` 開了跨網域）。科網只在共學社群和常用連結放連結
- **共學社群（SIG）**：開放學生登入後，做學業和程式交流、放學習資源、依興趣分組。動工時權限要重新設計：每個人只能改自己的貼文、要有發文頻率限制、檢舉和管理員下架；目前規則只允許科幹寫入
- 共用網域：`web.app` 不能開子網域，要共用網址得先買網域或向學校申請子網域

## 階段
1. 建立專案骨架、路由、底部導覽列、PWA 設定，各頁先放假資料
2. 串接 Firebase：Google 登入（限學校網域）、建立 users 文件、firestore.rules 和規則測試
3. 首頁、行事曆、公告改成讀 Firestore
4. 後台：公告、行事曆、科幹資料的 CRUD，以及 admin 的權限頁
5. 科學會頁、更多頁、深色模式、PWA icon
6. 設定 GitHub Actions 自動部署，寫交接文件 `HANDOVER.md`（帳號在哪、怎麼新增科幹、怎麼部署、怎麼換屆）
