# 交接文件：台中高工資訊科 科網

給下一屆負責科網的人。從頭讀一遍大概 10 分鐘，之後遇到事情再回來查對應的段落。

- 正式網址：https://tcivs-cse.web.app
- 原始碼：這個 GitHub repo（`main` 分支就是正式站）
- 技術：Vite + Vue 3、Firebase（Hosting、Authentication、Firestore），沒有自己的伺服器
- 最後更新：2026-12-14（加上第 0 節交接總表、第 9 節資安）

---

## 0. 交接總表（先看這頁）

> 一句話：**網站＝GitHub repo（程式）＋ Firebase 專案 `tcivs-cse`（網址、登入、資料庫）**。兩邊的鑰匙都在個人帳號手上，交接就是「把鑰匙交給下一屆、再從畢業的人手上收回來」。

### 0-1 誰擁有什麼

| 東西 | 現在在哪 | 誰能進去 | 交接時要做的事 |
|---|---|---|---|
| 程式碼 | GitHub `nmikiooki12-c/tcivscse`（**個人帳號**底下的公開 repo） | repo 擁有者＋Collaborators | 加新任資訊長 → 確認能 push → 移除畢業的人。建議改放組織，見 0-5 |
| 網站、登入、資料庫 | Firebase 專案 `tcivs-cse`（Google Cloud 同一個專案） | 專案成員（IAM） | 新任資訊長設「擁有者」，**指導老師一直保留擁有者** |
| 網址 | `tcivs-cse.web.app`（Firebase 給的，不用續約、不會過期） | 跟著 Firebase 專案 | 不用做事 |
| 網站上的權限 | 資料庫 `users/{uid}.role`（student／officer／admin） | admin 在後台「權限」分頁改 | 新科幹設 officer，卸任改回 student，admin 至少兩位 |
| 解題系統 judge.tcivs.org | **另一組的**（邱年均那組，網域 `tcivs.org` 也是他們管） | 他們 | 只借用科網的登入。換屆時確認對方聯絡人，見 0-4 |
| 科學會 Instagram | 科學會自己 | 科學會 | 不在這裡管 |

### 0-2 人員進出（換屆時照順序做，**先加新的、確認進得去，再移除舊的**）

| 地方 | 加人 | 移除畢業的人 |
|---|---|---|
| GitHub repo | Settings → Collaborators → Add people | 同一頁 → Remove |
| Firebase／Google Cloud | https://console.cloud.google.com/iam-admin/iam?project=tcivs-cse →「授予存取權」→ 填學校 email → 角色「擁有者」或「編輯者」 | 同一頁 → 那個人右邊的鉛筆 → 刪除角色 |
| 網站後台 | 新的人先在網站登入一次 → admin 到後台「權限」用 email 找到他 → 改 role | 後台「權限」→ 改回 student |
| 秘密（備份密碼等） | 交給新任資訊長，並確認老師也拿得到 | 卸任的人手上的副本請他刪掉；**有疑慮就輪換**（見 0-3） |

> 學生畢業後學校帳號會停用。如果 Firebase 擁有者、GitHub 擁有者、網站 admin 剛好都只有一個學生，畢業那天網站就沒人管得到。**每一處都至少兩個人，其中一位是指導老師。**

### 0-3 秘密放在哪、怎麼換

| 秘密 | 放在哪 | 誰看得到 | 外洩了怎麼換 |
|---|---|---|---|
| 部署金鑰 `FIREBASE_SERVICE_ACCOUNT_TCIVS_CSE` | GitHub → Settings → Secrets and variables → Actions | 設了就看不到內容，只有 Actions 用 | Google Cloud → IAM → 服務帳戶 → `github-action-…` → 金鑰 → 新增 JSON 金鑰 → 貼進同名 secret → **刪掉舊金鑰** → Actions 手動跑一次確認部署成功 |
| 備份金鑰 `FIRESTORE_BACKUP_SA`（唯讀） | 同上 | 同上 | 同上，服務帳戶是 `firestore-backup` |
| 備份密碼 `BACKUP_PASSWORD` | 同上＋資訊長和老師的密碼管理器 | 資訊長、老師 | 換新密碼、更新 secret；**舊備份還是舊密碼才打得開**，舊密碼要留到舊備份都過期（90 天） |
| Firebase 前端設定（`src/firebase-config.js` 的 apiKey 等） | repo 裡，公開的 | 所有人 | **不是秘密**，不用換；靠「API 金鑰限制網域」和資料庫規則保護（見第 9 節） |

不要放進 repo 的：任何 `.json` 服務帳戶金鑰、`.env`、密碼、彩蛋一覽（`.gitignore` 已經擋掉）。**這個 repo 是公開的**，commit 過就算刪掉，歷史紀錄裡還看得到；不小心 commit 了金鑰，照上表立刻換掉。

### 0-4 部署怎麼跑

```
push 到 main ─┬─▶ 規則測試 ─▶ 建置網站 ─▶ 部署到 tcivs-cse.web.app（每天凌晨 3:00 也自動跑一次）
              └─▶（firestore.rules 有改才跑）規則測試 ─▶ 部署資料庫規則
每週日 3:30 ─────▶ 加密備份（有設定 secret 才跑）
```

- 測試沒過就不會部署，舊版照常運作
- 部署資料庫規則需要部署用的服務帳戶有「Firebase Rules 管理員」角色（設定方法見第 9 節）
- 解題系統（judge.tcivs.org）用科網的 Firebase 登入：Firebase → Authentication → 設定 → 授權網域要留著 `judge.tcivs.org`。**對方的網域到期不續約的話，要把它從授權網域刪掉**（不然買走網域的人可以用科網的登入做假頁面）

### 0-5 建議（選做，不是已經做好的事）

| 建議 | 為什麼 | 怎麼做 |
|---|---|---|
| repo 搬到 GitHub 組織（例如「台中高工資訊科學會」） | 現在在個人帳號底下，帳號主人畢業不管了，repo 就卡住 | 建組織、加至少兩位擁有者（含老師）→ repo Settings → Transfer。**搬完要重新確認 Actions 的 secrets 還在、自動部署有跑**，Claude 的 GitHub App 也要裝到組織 |
| Firebase 擁有者至少兩位，其中一位是老師 | 學生帳號畢業會停用 | 見 0-2 |
| 自己的網域（例如向學校申請 `cse.tcivs.tc.edu.tw`） | web.app 不能開子網域，之後共學平台、解題系統想共用網址會卡 | 找學校資訊組；要改 Firebase Hosting 自訂網域、授權網域 |

### 0-6 每學年一定要改的地方

| 什麼時候 | 改什麼 | 在哪 |
|---|---|---|
| 8 月新學年 | 不用改：年級是從帳號的入學年自動算的（`u31` = 113 學年度入學…，見 `src/utils/studentClass.js`）。只要確認新生帳號還是同樣格式 | `src/utils/studentClass.js` |
| 8 月新學年 | 確認班別代碼還是 `06` 甲、`07` 乙 | 同上的 `SECTION_CODE` |
| 每學期開學 | 學校課表網站網址還能抓（現在是 `html2100`，學校換學期可能換路徑）、作息時間 | `scripts/fetch-timetable.mjs`、後台「網站內容 → 作息」 |
| 每學年 | 學校行事曆來源（教務處 Google 日曆）、統測日期 | `scripts/fetch-calendar.mjs`、後台「首頁設定」 |
| 換屆 | 新一屆科幹、團體照、歷屆科幹 | 見第 3 節「新增科幹」 |

（班級選單的課表代碼 `C30511`…`C30532` 是學校課表系統的代碼，只要資訊科還是三個年級各甲乙兩班就不用改；改的話 `firestore.rules` 裡的清單也要一起改。）

### 0-7 交接檢查清單（新舊兩屆一起坐下來做）

- [ ] 新任資訊長：GitHub 能 push、Firebase 是擁有者、網站 admin（三個都要實際登入試過）
- [ ] 指導老師：Firebase 擁有者、網站 admin 都還在
- [ ] 拿到備份密碼，在後台「備份」用它打開最近一份備份試過
- [ ] GitHub → Actions：最近一次「部署到 Firebase Hosting」是綠色勾勾
- [ ] 讀過第 9 節資安，確認自己的學校帳號有開兩步驟驗證
- [ ] 知道解題系統那組現在的聯絡人
- [ ] 移除畢業的人（GitHub、Firebase、網站 role），三處都做
- [ ] 把這份文件裡換人的地方更新

---

## 1. 帳號在哪裡

| 東西 | 在哪裡 | 誰要有權限 |
|---|---|---|
| Firebase 專案 `tcivs-cse`（網站 https://tcivs-cse.web.app ） | https://console.firebase.google.com | 資訊長（擁有者）＋指導老師（擁有者，避免學生畢業後沒人能進） |
| GitHub repo | GitHub → 這個 repo → Settings → Collaborators | 資訊長、要改網站的人 |
| 部署用的金鑰 | GitHub repo → Settings → Secrets and variables → Actions → `FIREBASE_SERVICE_ACCOUNT_TCIVS_CSE` | 不用碰，`firebase init hosting:github` 自動建立的 |
| 自動備份用的金鑰和密碼 | 同上的 Secrets：`FIRESTORE_BACKUP_SA`（只能讀資料庫的金鑰）、`BACKUP_PASSWORD`（備份檔密碼） | 設定方法見下面「備份」。**備份密碼另外記在資訊長和指導老師都拿得到的地方**（例如老師的密碼管理器），GitHub 的 secret 設了之後就看不到內容 |
| 科學會 Instagram | 網址存在網站後台「行事曆」分頁下面的「網站設定」 | 帳密由科學會自己保管，**不要寫進這個 repo** |

> 金鑰、密碼一律不要 commit。`.gitignore` 已經擋掉 `.env` 和 service account 的 json 檔。
> `src/firebase-config.js` 裡的 Firebase 前端設定不是秘密，可以 commit。

**換屆時一定要做**：把 Firebase 專案和 GitHub repo 的擁有者加上新任資訊長，確認對方進得去之後，再把畢業的人移除。至少隨時保留一位老師是 Firebase 擁有者。

---

## 2. 網站上的角色

| 角色 | 能做什麼 | 怎麼變成這個角色 |
|---|---|---|
| 訪客 | 看公開頁面 | 不用登入 |
| student | 加看「只給校內」的公告、科費收支、首頁自己班的課表 | 點右上角頭像 →「用學校帳號登入」，第一次登入就自動是 |
| officer（科幹） | 進後台：公告、行事曆、科幹資料 | admin 在後台「權限」分頁設定 |
| admin（管理員） | 科幹能做的＋改別人的角色 | admin 在後台設定；第一位要到 Console 手動設（見下面） |

校外帳號（例如 gmail）登入後會馬上被登出。真正的權限檢查寫在 `firestore.rules`，就算有人改了前端也繞不過去。

### 設定第一位 admin（只有剛建站或 admin 全部畢業時才需要）

1. 請那個人先打開 `/login` 用學校帳號登入一次（這樣才會產生他的 `users` 文件）
2. Firebase Console → Firestore Database → `users` 集合 → 找到 email 是他的那份文件
3. 把 `role` 欄位從 `student` 改成 `admin`
4. 請他重新整理網站，右上角頭像選單就會出現「後台」

之後的人都可以由 admin 在後台「權限」分頁用 email 搜尋、直接改，不用再進 Console。

**管理員至少要兩位，其中一位最好是指導老師**：學生畢業後學校帳號會停用，如果唯一的管理員畢業了，就只能照上面的步驟進 Console 重設。後台「權限」分頁會列出目前所有管理員，只剩一位時會跳出提醒。

---

## 3. 日常維護（都在網站後台，不用寫程式）

科幹點右上角頭像 →「用學校帳號登入」，登入後頭像選單會出現「後台」；也可以直接打開 https://tcivs-cse.web.app/admin ，沒登入會被帶到 `/login`，登入後回到後台。

- **發公告**：後台 → 公告 → 新增。可以選「置頂」和「顯示對象」（所有人／只給校內）
- **行事曆**：**學校的行事曆會自動同步**，不用自己輸入（見下面「學校行事曆自動同步」）。後台 → 行事曆只要新增**科學會自己的活動**；學校的事項想加備註或改類型，按該事項的「補充」。科學會頁的「活動紀錄」會自動列出已結束的科學會活動，要加照片到後台 →「活動紀錄」
- **統測日期、IG 網址**：後台 → 行事曆分頁上面的「首頁設定」。統測日期沒填的話，首頁會用學校行事曆裡的「統一入學測驗」
- **老師介紹**：後台 → 老師。第一次先按「匯入預設名單」（資訊科官網抄來的 13 位），之後在這裡新增、改職稱；退休或離校的老師勾「已退休／離校」，不用刪
- **作息時間（首頁「現在第幾節」用）、常用連結、新生專區、科系簡介**：後台 → 網站內容。課程規劃、升學率、學習資源整理自資訊科官網，寫在 `src/constants/about.js`，官網更新時要跟著改。每個區塊改完各自按「儲存」，改壞了按「恢復預設」

### 班級課表（登入的同學首頁照自己班的課）

- 來源是學校課表網站 https://ns.tcivs.tc.edu.tw/html2100/index_class.htm ，部署前跑 `npm run timetable`（`scripts/fetch-timetable.mjs`）抓資訊科六個班，存成 `src/data/timetable.json`，每天凌晨自動更新。抓失敗會保留上一次的
- 班級是從學校帳號看的（`src/utils/studentClass.js`）：u 後面兩碼是入學年（31 = 113 學年度入學、41 = 114、51 = 115，第一碼＋110），再兩碼是班（06 甲、07 乙），最後兩碼是座號。年級用「現在的學年度 − 入學年 + 1」算（8 月起是新學年），換學年不用改程式
- 不是 u＋數字開頭的學校帳號是老師／職員：第一次登入會問是哪位老師（`src/components/TeacherAsk.vue`，存在 `users/{uid}.teacher`，'none' = 不是老師）。老師的課表是從資訊科六個班的課表反過來整理的（`src/utils/teacherTimetable.js`），所以只有在資訊科班級的課。老師的權限跟學生一樣
- 看不出班級的帳號（老師、其他科）首頁照一般作息顯示
- 每節的時間用後台「網站內容」的作息表，課表只提供「上什麼、誰上」

### 使用條款（2026-12-14 起）

- 內容在 `src/constants/terms.js`，頁尾「使用條款」（/terms）看得到全文。新帳號第一次登入要勾選同意才會建立帳號，同意的版本和時間存在 `users/{uid}.termsVersion`、`termsAt`
- 改條款：改 `TERMS`，`TERMS_VERSION` 換成新日期，`firestore.rules` 建立帳號那段檢查的版本也改成一樣，跑規則測試。已經有帳號的人目前不會再被問，要大家重新同意得另外做

### 封鎖／解封帳號（2026-12-14 起，正式開放後也保留）

- 後台「學生名單」（只有 admin）每個人旁邊有「封鎖」「解封」；內測被擋的人還有「允許使用」。存在 `access/{uid}`（state：banned 封鎖／allowed 允許，email、note、by、at），刪掉文件 = 解封或取消允許。說明在 `src/constants/access.js`
- 封鎖比任何身分都優先（`firestore.rules` 的 `notBanned()` 放在 `isSchool()` 裡），被封鎖的帳號網站會馬上登出，登入時看到封鎖說明頁（`src/components/BetaGate.vue` 的 blocked），聯絡信箱是 `ACCESS_CONTACT`。管理員不能封鎖自己，避免把最後一位管理員關在外面
- 「允許使用」只是讓這個帳號不受內部測試限制（例如其他科），不多給權限；正式開放後就用不到了
- 封鎖名單不在備份範圍內，還原備份之後要重新確認

### 通知（2026-12-14 起）

- 右上角的鈴鐺。**只有管理員能發**：後台 →「通知」，填標題（內容、點了要去的站內網址可空），選類型（一般／重要／活動／考試／系統）和對象（全部／班級／老師／科幹／管理員／指定的人），按「發送」。發出去不能改，只能在「發過的」刪掉（大家的鈴鐺裡也會不見）
- 選班級時，是在按發送的當下換成那班**已經登入過**的人，之後才第一次登入的收不到；要給所有人看的請選「全部」
- **新公告不用另外發**，鈴鐺會自動列出最近的公告
- 已讀記在每個人自己的帳號（`users/{uid}` 的 notifReadAt、notifRead），沒登入的記在裝置上。一則通知只存一份文件，不管發給幾個人都只寫一筆
- 鈴鐺只列最近 45 天、最多 40 則

### 手機推播（2026-12-24 起）

- 同學在「我的帳號 → 設定」或鈴鐺最下面打開「手機通知」，新公告和後台發的通知就會跳到手機。iPhone 要先加到主畫面、從主畫面打開（iOS 16.4 以上）
- 發送是 GitHub Actions 的「手機推播」（`.github/workflows/push.yml` → `scripts/send-push.mjs`），早上 7 點到晚上 11 點每 10 分鐘看一次，GitHub 忙的時候會再晚一點。急的話到 Actions →「手機推播」→「Run workflow」馬上送
- 每則只送一次，記在 `pushLog/{a-公告 id 或 n-通知 id}`；後台「通知」會顯示送到幾台。剛發就刪掉的公告不會送
- repo 60 天沒有任何更新時，GitHub 會停掉排程，到 Actions 頁面按「Enable workflow」就好

**第一次設定**（只要做一次，沒做之前不會送，其他功能照常）：

1. 用 Firebase 擁有者的帳號打開 https://console.cloud.google.com/iam-admin/iam?project=tcivs-cse
2. 找到 `github-action-…` 那個服務帳戶，按右邊的鉛筆
3. 「新增其他角色」加兩個：**Cloud Datastore 使用者**（Cloud Datastore User）、**Firebase Cloud Messaging API 管理員**（Firebase Cloud Messaging API Admin）→ 儲存
4. GitHub → Actions →「手機推播」→「Run workflow」跑一次，沒有黃色警告就好了

### 資安回報（2026-12-14 起，正式開放後也保留）

- 頁尾「資安回報」（/security），原則和聯絡信箱在 `src/constants/security.js`；`public/.well-known/security.txt` 寫同一個信箱（`Expires` 到 2027 年底，之前要更新；換聯絡人時兩邊一起改）
- 回報存在 `securityReports`，**只有 admin** 看得到（後台「資安回報」分頁）。確認後用回報人的學校信箱回覆，修好再按「已處理」，修好前不要公開細節
- 頻率限制：送出時同一批寫 `securityReportLimits/{uid}`，規則要上一則超過 10 分鐘才寫得進去
- 跟「問題回報」一樣不在備份範圍內

### 內部測試（2026-12）

- 設定在 `src/constants/beta.js`：`START`、`END`、結束後要關起來還是開放（`AFTER_END`）。**正式開放時把 `ENABLED` 改成 false**，push 到 main
- 開始前、結束後：一般人只看到等待頁，管理員登入後照常使用；測試期間要登入才能用
- 大家按「回報問題」送的內容在後台「問題回報」分頁，可以下載成 CSV
- 這只是畫面上的門，公開資料（公告、行事曆）本來就是公開的
- **內測名單凍結**（2026-12-14 18:40）：`beta.js` 的 `MEMBERS_UNTIL` ＋ `firestore.rules` 的 `betaMembersUntil()`。users 文件 createdAt 比這晚（或還沒有文件）的學生帳號不能用、也建不了帳號（老師格式的帳號不受影響）；被擋的人畫面上顯示 `CONTACT` 聯絡信箱，也會在 `betaBlocked` 記一筆，後台「學生名單」的「內測被擋」看得到。科幹、管理員不受影響。`cseOnly()` 改成 false 時一起解除
- **內測只開放資訊科**（2026-12-14 起，`beta.js` 的 `CSE_ONLY` ＋ `firestore.rules` 的 `cseOnly()`）：資訊科甲乙班的學生帳號、老師／職員帳號（選「我不是老師」的會被擋）、科幹和管理員可以用；其他科學生登入後馬上被登出，資料庫也讀不到校內內容、寫不進任何東西。**正式開放時兩個都改成 false**（`CSE_ONLY: false`、`cseOnly()` 改成 `return false;`），push 到 main

### 學校行事曆自動同步

- 來源是教務處的公開 Google 日曆（`reg@tcivs.tc.edu.tw`，就是學校官網「行事曆」頁嵌的那個）
- GitHub Actions 每天台灣時間凌晨 3:00 自動重新部署一次，部署前跑 `npm run calendar`（`scripts/fetch-calendar.mjs`）抓最新的行事曆，存成 `src/data/school-calendar.json`
- 老師的會議、其他科的課程、行政作業會自動過濾掉；考試／活動／放假用關鍵字自動分類。分類規則在 `scripts/fetch-calendar.mjs` 最上面的 `SKIP`、`HOLIDAY`、`EXAM`，分錯了改那裡
- 想馬上更新：GitHub repo → Actions →「部署到 Firebase Hosting」→ Run workflow
- ⚠ GitHub 的公開 repo **60 天沒有任何 commit**，每天的自動部署會被暫停。Actions 頁面會出現提示，按「Enable workflow」就恢復

### 新增科幹（整屆一次）

IG 發了幹介貼文之後：後台 → 科幹資料 →「貼上名單」，直接貼貼文裡的名單（每行「職位　名字」，同職位多人用 ・ 隔開），填屆別，按新增。之後再一位一位補負責事項、照片和幹介貼文連結。同屆同名同職位的不會重複新增。

### 科學會頁的照片

- 第 115 屆的個人照、團體照是科學會提供的（雲端資料夾），已經去背、裁切、調亮，放在 `public/images/officers/115-01.webp` … `115-14.webp`（大頭照）、`115-01-full.webp`…（個人頁的大張去背照），團體照在 `public/images/council/`
- 後台還沒上傳照片的科幹，網站會自動用同屆同名的這份照片；在後台上傳照片就會改用上傳的
- **歷屆科幹**（112～114 屆）寫在 `src/constants/officers.js` 的 `pastTerms`，照片是 IG 幹介貼文的封面（`public/images/officers/past/`）。換屆時把這一屆加進 `pastTerms`（照片存成 `past/貼文代碼.jpg`）
- 新一屆的團體照：換掉 `public/images/council/` 的檔案（檔名相同就不用改程式），屆別數字會自動用最新一屆

### 資訊科官網消息

公告頁最下面和「資訊科官網」分類，是每天部署時從資訊科官網的消息公佈欄自動抓的（`scripts/fetch-dept-news.mjs`），點了開官網原文。官網改版抓不到的話，部署不會失敗，只是停在最後一次抓到的內容。

### 科幹資料、照片

- **第一次**：後台 → 科幹資料 →「匯入預設名單」，把第 115 屆 14 位（含 IG 幹介連結，寫在 `src/constants/officers.js`）存進資料庫。匯入前網站先顯示這份預設名單
- **照片**：編輯科幹或老師 →「上傳照片」，選手機或電腦裡的照片就好。網站會自動從中間裁成正方形、縮到 400×400、壓縮到大約 50 KB，直接存在資料庫裡（不用 Firebase Storage，也不用改程式）。建議用人在正中間的照片。沒有照片會顯示名字最後兩個字
- 也可以把照片放進 repo 的 `public/images/officers/`，push 之後在照片欄「改填檔案路徑」填 `/images/officers/xxx.jpg`
- 每位科幹在科學會頁都點得進去，個人頁有照片、負責的事和幹介貼文按鈕

網站會自動顯示**屆別數字最大**的那一屆，所以新一屆全部輸入完、屆別填對，網站就換過去了；舊的資料會留著當紀錄。

科學會頁的「活動紀錄」自動依學年度（8 月開始算新學年）分組，內容有兩種來源：

- 行事曆裡後台新增、類型為「活動」、**已經結束**的事項（自動出現，只有名稱和日期）
- 後台 →「活動紀錄」分頁新增的紀錄：可以加說明和**照片（最多 30 張，一次可以選好幾張）**，點一張設成封面（封面自動裁成 16:9）。行事曆上的活動按「補照片」，網站上就改顯示這一筆
  - 科學會頁點封面會打開相簿，可以左右切換
  - 2026-12 起不放影片。以前上傳的影片，編輯儲存或刪除紀錄時會一起清掉
  - 照片在瀏覽器縮到長邊 1600 再存進 Firestore（`activities/{id}/photos`），有人打開相簿才下載。Firestore 免費額度每月有流量上限，每場活動挑精華就好

### 公告裡的圖片

後台編輯公告時，先把游標點在要放圖的地方，按「插入圖片」，內文會多一行 `[圖1]`，公告頁就在那裡顯示圖片。`[圖1]` 這行可以剪下貼到別的段落；拿掉圖片時記號會一起刪掉、後面的編號自動往前補。一則最多 9 張，校內公告的圖片只有校內同學看得到。

### 分享公告到 LINE、IG

把公告網址（`https://tcivs-cse.web.app/news/...`）貼到 LINE、IG、FB，會顯示那篇的標題、開頭幾句和第一張圖片（沒有圖片就用網站的預覽圖 `public/og.png`）。

- 這些預覽是每次部署時做的（`scripts/make-share-pages.mjs`），網站每天凌晨會自動部署一次，所以**新發的公告最晚隔天才有自己的預覽**；在那之前貼出去顯示網站的通用預覽。急的話可以到 GitHub → Actions →「部署到 Firebase Hosting」→「Run workflow」馬上重做
- 只給校內的公告不做預覽（標題不能讓校外看到）
- LINE 會記住同一個網址的預覽一段時間，改了標題不一定馬上更新

### 備份

資料都只存在 Firestore，後台刪錯就沒有「垃圾桶」可以救，所以要定期備份。備份檔裡有同學的學校 email，**一定加密**，忘記密碼就打不開。

- **隨時手動備份**：後台 →「備份」分頁（只有 admin 看得到）→ 設一個密碼 → 下載備份。會順便顯示資料庫目前用了多少空間。建議大活動、換屆前各做一次，檔案存在雲端硬碟
- **多久一次**：建議兩週一次，大活動、換屆前也各做一次。超過兩週沒備份，管理員打開後台時最上面會提醒（記在那台裝置上，換裝置會再提醒一次）
- **每週自動備份（選用，不設定也沒關係）**：設定好之後 GitHub 每週日凌晨 3:30 備份一次（`.github/workflows/backup.yml`），保留 90 天。下載：GitHub repo → Actions →「備份資料庫」→ 點某一次 → 最下面的 Artifacts（是 zip，要先解壓縮）
- **還原**：後台 →「備份」分頁 →「從備份還原」→ 選備份檔、輸入密碼 → 會列出「現在沒有了」和「內容不一樣」的資料，勾選要救回來的再按還原，其他資料不會動。公告、活動紀錄會連圖片一起救回來；使用者只能還原權限（role）

**設定每週自動備份**（選用；設定一次就好，沒設定的話每週的自動備份會直接跳過，手動備份照常可以用）：

1. 打開 https://console.cloud.google.com/iam-admin/serviceaccounts?project=tcivs-cse （用 Firebase 擁有者的帳號登入）
2. 「建立服務帳戶」：名稱填 `firestore-backup` → 角色選 **Cloud Datastore 檢視者**（Cloud Datastore Viewer，只能讀、不能改）→ 完成
3. 點進剛建立的服務帳戶 →「金鑰」→「新增金鑰」→「建立新的金鑰」→ JSON，會下載一個 .json 檔
4. GitHub repo → Settings → Secrets and variables → Actions →「New repository secret」：
   - 名稱 `FIRESTORE_BACKUP_SA`，內容貼上那個 .json 檔的全文
   - 名稱 `BACKUP_PASSWORD`，內容是一組長的密碼（建議用密碼管理器產生 20 個字以上），**同時把這組密碼記在資訊長和指導老師都拿得到的地方**
5. **把下載的 .json 檔刪掉**（不要放進 repo、不要傳到群組）
6. GitHub → Actions →「備份資料庫」→「Run workflow」跑一次，跑完到 Artifacts 下載、在後台「從備份還原」用那組密碼打開，確認打得開

### 資料庫用量（免費方案的上限）

網站用 Firebase 的免費方案（Spark），超過上限不會收錢，但**當天資料庫會停止回應**（公告、行事曆的後台資料讀不到，隔天恢復）。比較可能碰到的上限：

| 項目 | 上限 | 會用到的 |
|---|---|---|
| 儲存空間 | 1 GB | 圖片最佔空間：一張照片約 0.2–0.45 MB，30 張的相簿約 10 MB |
| 每月下載流量 | 10 GB | 大家看公告圖片、打開相簿 |
| 每天讀取 | 50,000 次 | 每打開一頁讀幾次到幾十次 |

- **網站本身的下載流量（Firebase Hosting）另外算**：免費方案官方有兩種寫法（每月 10 GB、每天 360 MB），超過後整個網站會被停用到下個月。用量在 Firebase Console → Hosting →「用量」看。2026-12-22 量過，新裝置第一次打開大約 2.5 MB（大多是字型），之後幾乎不用再下載；照片不要放進預先下載（`vite.config.js` 的 `includeAssets`）
- 用量在 Firebase Console → Firestore Database →「用量」分頁看；後台「備份」分頁下載備份時也會顯示資料庫大約多大
- 看過的公開圖片會存在使用者的手機裡，同一個人再看不會重新下載
- 每場活動挑精華照片就好，不用整包上傳；舊活動的照片太多可以刪一些

---

## 4. 要改程式碼才能改的內容

這些不常變，所以直接寫在檔案裡。改完 push 到 `main` 就會自動部署。

| 內容 | 檔案 |
|---|---|
| 網站內容的**預設值**（後台「網站內容」沒改過、或按了「恢復預設」時顯示的） | `src/constants/schedule.js`、`about.js`、`links.js` |
| 老師的預設名單（後台「老師」匯入用） | `src/constants/teachers.js` |
| 學校行事曆的過濾和分類規則 | `scripts/fetch-calendar.mjs` |
| 學校網域（同時要改 `firestore.rules`） | `src/constants/school.js` |
| 顏色、共用樣式 | `src/styles/base.css`（顏色只能用裡面的變數） |
| Logo | `src/components/LogoMark.vue`、`public/favicon.svg`、`index.html`（載入畫面）；PWA icon 用 `python scripts/make-icons.py public/icons` 重新產生 |

⚠ 證照目前是**示範內容**，第一次接手請在後台「網站內容」對照實際情況改一次。作息時間已經照學校課表網站的上課時間設定（2026-12），每學期開學對照 https://ns.tcivs.tc.edu.tw/html2100/index_class.htm 檢查一次，後台和 `src/constants/schedule.js` 都要改。

設計規則（顏色代表的意思、版面、動畫）寫在 `CLAUDE.md` 和 `src/styles/base.css` 最上面的註解，改畫面前先看。

---

## 5. 怎麼部署

### 網站：push 到 main 就自動部署

```
改程式 → git push 到 main → GitHub Actions 先跑規則測試 → 通過就建置並部署到 tcivs-cse.web.app
```

- 進度在 GitHub repo 的 **Actions** 分頁看，綠色勾勾＝部署完成，通常 3–5 分鐘
- 紅色叉叉：點進去看哪一步失敗。「規則測試」失敗代表 `firestore.rules` 被改壞了，網站不會被部署（舊版照常運作）
- 每次上線都在 `CHANGELOG.md` 最上面記一段：日期、改了什麼
- 開 Pull Request 會自動產生一個**預覽網址**留言在 PR 上（7 天後失效），可以先用手機看過再合併
- 想重新部署但沒有改東西：Actions → 「部署到 Firebase Hosting」→ Run workflow

部署後手機上看到的還是舊版？PWA 會快取，把 App 完全關掉再打開，或是在瀏覽器重新整理一次就好。

### firestore.rules：push 後自動部署（測試通過才部署）

規則決定誰能讀寫什麼，改錯可能讓任何人都能改公告，所以一定先跑規則測試。2026-12-14 起，`firestore.rules` 改了、push 到 main，GitHub Actions 的「部署資料庫規則」會先跑測試、通過才部署（`.github/workflows/deploy-rules.yml`）。這一步要網站部署用的服務帳號有「Firebase Rules 管理員」權限；如果它失敗，就照下面在電腦上手動部署。

```powershell
npm run test:rules
```
```powershell
npx firebase deploy --only firestore:rules
```

第一次在新電腦上要先 `npx firebase login`。

### 第一次設定自動部署（已經設定過就跳過）

在 repo 資料夾執行：

```powershell
npx firebase init hosting:github
```

它會要你登入 GitHub、輸入 repo 名稱（`帳號/repo名`），然後**自動建立部署用的 service account 並存進 GitHub secret**。
問到 workflow 檔案已經存在、要不要覆蓋（overwrite）時，**選 No**，保留 repo 裡已經寫好的版本（裡面有規則測試）。

### 第一次上線：Google 登入（已經設定過就跳過）

網站在專案的**預設** Hosting 網站 `tcivs-cse`，`authDomain` 用預設的 `tcivs-cse.firebaseapp.com`，授權網域和重新導向 URI 都是 Firebase 自動設好的。只要確認：

1. Firebase Console → Authentication → 登入方式：Google 是「啟用」
2. Google Cloud Console（選專案 `tcivs-cse`）→ Google Auth Platform → 目標對象：發布狀態是「**實際運作中**」。不要按「返回測試應用程式」，不然只有測試名單裡的人能登入

> 專案裡另外有一個空的 Hosting 網站 `tcivscse`（新增網頁應用程式時建立的），沒有用到。部署一律送到預設網站 `tcivs-cse`。

---

### 資安

見第 9 節。

### 競賽成績

更多 → 競賽成績（`/awards`）的資料在 `src/constants/competitions.js`。每年工科技藝競賽、技能競賽的成績出來後，照格式在最前面加一筆（年份用民國年），push 到 main。要在公告頁置頂一則恭喜的公告，可以在後台發，或照 `src/constants/site-news.js` 的格式加一筆。

### 之後的平台（解題系統、共學社群）

共學社群頁（`/sig`）的內容在 `src/constants/platforms.js`。哪個平台上線了，把它的 `url` 填上正式網址、push 到 main，「即將推出」就會變成「前往」連結。解題系統已經上線（https://judge.tcivs.org ，另一組維護，repo `qnianjun/tcivs-judge`），題目、帳號都在他們那邊管。兩個平台都要另外架設，不要放進科網的 Firebase 專案（原因見 CLAUDE.md「之後的平台」）。

**解題系統跟科網共用帳號**：同學在 judge.tcivs.org 按「用學校 Google 帳號登入」，用的是科網的登入（Firebase），所以在 Firebase 控制台 Authentication 的使用者清單裡也會看到他們。要注意的地方：

- Firebase 控制台 → Authentication → 設定 → 授權網域，要留著 `judge.tcivs.org`。刪掉的話解題系統就不能登入。解題系統換網址時，這裡也要加新網址
- 解題系統的伺服器只拿科網的登入確認「是誰」。但他們的登入頁拿得到同學的科網登入狀態，細節和降低風險的方法見第 9 節 9-3。不要把科網的服務帳號金鑰或部署金鑰給他們
- 解題系統的管理員帳號、題目、提交紀錄都在他們那邊，有問題找他們
- 他們的頁面用科網的台北黑體（`public/fonts/taipei-sans/taipei-sans.css`）。重新產生字型時這個檔會一起更新，不要刪

## 6. 在自己電腦上開發

需要：Node.js 22 以上、Java 21（Firebase Emulator 要用）、Git。

```powershell
npm install
```
```powershell
npm run dev
```

`src/firebase-config.js` 沒填的時候，網站會用示範資料（頁尾會註明），可以看畫面但不能登入。

### 用 Emulator 測試登入和後台（不會碰到正式資料）

開三個終端機，依序：

```powershell
npm run emulators
```
```powershell
npm run seed:emu; npm run emu:accounts
```
```powershell
npm run dev:emu
```

打開 http://127.0.0.1:5173 按「登入」，會列出測試帳號（管理員、科幹、學生、校外帳號），點一下就登入。
要改某個帳號的角色：`npm run emu:role -- student@tcivs.tc.edu.tw officer`

### 規則測試

```powershell
npm run test:rules
```

至少涵蓋：校外帳號被擋、學生不能寫入、學生不能改自己的 role。改 `firestore.rules` 之前和之後都要跑。

---

## 7. 換屆清單

每年換屆照著做一遍：

- [ ] 照第 0 節 0-2、0-7 做人員交接（先加新的、確認進得去，再移除畢業的人，老師保留）
- [ ] 換屆前先到後台「備份」下載一份備份
- [ ] 後台「權限」：新科幹設成 officer、新資訊長設成 admin；卸任的人改回 student（管理員至少保留兩位，含指導老師）
- [ ] 確認新任資訊長拿得到自動備份的密碼（見「備份」）
- [ ] 後台「科幹資料」：新增新一屆（屆別 +1），照片放 `public/images/officers/`
- [ ] 後台「網站設定」：更新統測日期
- [ ] 行事曆：輸入新學年的段考、放假、活動
- [ ] 檢查 `src/constants/about.js`（新生專區、科系簡介）和 `schedule.js`（作息時間）
- [ ] 8 月新學年：用一個新生帳號登入，確認首頁課表顯示的是對的班（年級是自動算的，見 `src/utils/studentClass.js`）
- [ ] IG 發完幹介後，到後台把每位科幹的「幹介貼文連結」填上
- [ ] 舊的、過期的公告不用刪，取消置頂就好
- [ ] 把這份文件有變的地方更新（例如帳號擁有者換人）

---

## 8. 常見問題

**登入按了沒反應／說網域不對**：只有 `@tcivs.tc.edu.tw` 帳號可以登入；如果用學校帳號也不行，到 Firebase Console → Authentication → Settings → 授權網域，確認 `tcivs-cse.web.app` 在清單裡。

**後台進不去**：先確認是開 `/admin` 並在 `/login` 用學校帳號登入；登入了還是進不去，代表帳號的 role 不是 officer 或 admin。請 admin 在後台「權限」分頁幫你改，改完重新整理。

**改了 `firestore.rules` 但沒生效**：到 GitHub → Actions 看「部署資料庫規則」是不是紅色。紅色而且錯誤是 `403 The caller does not have permission`，代表部署用的服務帳戶少了「Firebase Rules 管理員」角色，見第 9 節 9-2 第 1 點；或照第 5 節在電腦上手動部署。

**Actions 一直失敗、說找不到 secret**：自動部署還沒設定好，見第 5 節「第一次設定自動部署」。

**想加新功能**：先讀 `CLAUDE.md`（技術選擇、設計規則都在裡面），照著現有的樣式做。

---

## 9. 資安

**原則：前端（畫面）怎麼改都沒關係，真正的權限全部寫在 `firestore.rules`。** 有人用 mitmproxy 把回應改成 admin，畫面會出現後台，但每個寫入和後台資料都會被資料庫擋掉；`tests/firestore.rules.test.js` 的「前端被改成 admin 也沒用」那一組測試就是在驗證這件事。

### 9-1 目前的保護（2026-12-14 檢查過）

| 項目 | 怎麼擋 |
|---|---|
| 自己改自己的 role | 建立時只能是 student；之後自己只能改名字、頭像、班級；只有 admin 能改「別人」的 role |
| 看別人的個人資料 | users 只能看自己；admin 才能列出所有人 |
| 校外帳號、沒驗證的 email、不是用 Google 登入的帳號 | 規則一律當訪客 |
| 只給校內的公告、科費收支 | 規則只讓校內帳號讀 |
| 上傳的圖片 | 只收壓好的 JPEG／PNG／WebP data 網址，有大小上限、張數上限；不用 Firebase Storage |
| 後台填的連結 | 規則限 https（科幹貼文、IG）；清單裡的網址前台只接受 http/https，站內路徑擋掉 `//`（避免跳到外部網站） |
| 網頁被嵌進別的網站、MIME 偽裝 | `firebase.json` 的安全標頭（CSP frame-ancestors、X-Frame-Options、nosniff、HSTS 等） |
| 程式裡的秘密 | 沒有；只有公開的 Firebase 前端設定 |
| 套件漏洞 | 正式網站用到的套件 `npm audit --omit=dev` 是 0 個；開發工具（firebase-tools、firebase-admin 的相依套件）有幾個要等上游更新，只在 GitHub Actions 和自己電腦上用，不會到網站上 |

### 9-2 要在帳號後台設定、程式改不到的（由擁有者自己做）

1. **讓自動流程能部署資料庫規則**（最重要；沒做的話新規則都還沒上線）
   Google Cloud → https://console.cloud.google.com/iam-admin/iam?project=tcivs-cse → 找到 `github-action-…@tcivs-cse.iam.gserviceaccount.com` → 鉛筆 →「新增其他角色」→ **Firebase Rules 管理員** → 儲存 → GitHub → Actions →「部署資料庫規則」→ Run workflow，變綠色就好。
   不想給這個權限的話，改用電腦手動部署：`npm run test:rules` 通過後 `npx firebase deploy --only firestore:rules`
2. **兩步驟驗證**：Firebase 擁有者、網站 admin、科幹的學校 Google 帳號，以及 GitHub 帳號都要開
3. **只開 Google 登入**：Firebase → Authentication → 登入方式，除了 Google 其他都停用（規則已經會擋，這是雙重保險）
4. **限制網頁 API 金鑰能從哪裡用**：Google Cloud → API 和服務 → 憑證 → Browser key（Firebase 自動建立的）→ 應用程式限制選「網站」，加上
   `https://tcivs-cse.web.app/*`、`https://tcivs-cse.firebaseapp.com/*`、`https://judge.tcivs.org/*`（會在自己電腦用 `npm run dev` 連正式資料的話，再加 `http://localhost:5173/*`；用 Emulator 不用）
   ⚠ **一定要包含 `judge.tcivs.org`**，不然解題系統不能登入。改完用手機實際登入科網和解題系統各一次
5. **App Check（只對 Firestore 開，不要對 Authentication 開）**：Firebase → App Check → 註冊網頁應用程式（reCAPTCHA，網域只填 `tcivs-cse.web.app`）。對 Authentication 強制執行會讓解題系統不能登入。要搭配前端程式，先拿到 site key 再改程式，觀察一週「已驗證的要求」比例接近 100% 再按「強制執行」
6. **GitHub 安全設定**：repo → Settings → Code security → 開「Dependabot alerts」「Secret scanning」「Push protection」（公開 repo 免費），不小心 push 金鑰時 GitHub 會擋下來
7. **定期看成員**：每學期看一次 Google Cloud IAM 成員、GitHub Collaborators、後台「權限」的 admin 清單，有不認識或已畢業的就移除

### 9-3 跟解題系統共用登入要知道的事

解題系統的登入頁在 `judge.tcivs.org` 上跑科網的 Firebase 登入，所以**同學在那邊登入時，那個網頁也拿到了「科網的登入狀態」**，理論上能用他的身分讀寫科網資料庫（能做的事跟他在科網上一樣，不會更多）。平常沒事，但如果對方的網站被入侵，用 admin 帳號登入過解題系統的人就有風險。降低風險的做法：

- 上面第 5 點的 App Check（只對 Firestore）：開了之後只有 `tcivs-cse.web.app` 能讀寫科網資料庫，解題系統的網頁就算拿到登入狀態也用不了
- 請解題系統那組在換成他們自己的登入後，把科網的 Firebase 登入登出（`signOut`），不要一直留著
- 他們不能拿到科網的服務帳戶金鑰、部署金鑰，也不能加進 Firebase 專案成員

### 9-4 已知限制

- 免費方案（Spark）超過每日讀取上限，當天資料庫會停止回應；規則擋不住有人用學校帳號一直送「回報問題」（每則最多 3 張截圖）。內測結束後如果不需要回報功能，可以把規則的 `reports` 改成只有科幹能送
- 規則沒辦法限制「多久能發一次」，之後做共學社群（學生能發文）時要重新設計，見 CLAUDE.md「之後的平台」
