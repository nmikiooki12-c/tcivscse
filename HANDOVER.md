# 交接文件：台中高工資訊科 科網

給下一屆負責科網的人。從頭讀一遍大概 10 分鐘，之後遇到事情再回來查對應的段落。

- 正式網址：https://tcivs-cse.web.app
- 原始碼：這個 GitHub repo（`main` 分支就是正式站）
- 技術：Vite + Vue 3、Firebase（Hosting、Authentication、Firestore），沒有自己的伺服器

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
| student | 加看「只給校內」的公告 | 用 `@tcivs.tc.edu.tw` 帳號登入就自動是（目前網站沒有登入入口，所以「只給校內」的公告一般同學看不到，發公告時先選「所有人」） |
| officer（科幹） | 進後台：公告、行事曆、科幹資料 | admin 在後台「權限」分頁設定 |
| admin（管理員） | 科幹能做的＋改別人的角色 | admin 在後台設定；第一位要到 Console 手動設（見下面） |

校外帳號（例如 gmail）登入後會馬上被登出。真正的權限檢查寫在 `firestore.rules`，就算有人改了前端也繞不過去。

### 設定第一位 admin（只有剛建站或 admin 全部畢業時才需要）

1. 請那個人先打開 `/login` 用學校帳號登入一次（這樣才會產生他的 `users` 文件）
2. Firebase Console → Firestore Database → `users` 集合 → 找到 email 是他的那份文件
3. 把 `role` 欄位從 `student` 改成 `admin`
4. 請他重新整理網站，「更多」頁就會出現「後台管理」

之後的人都可以由 admin 在後台「權限」分頁用 email 搜尋、直接改，不用再進 Console。

**管理員至少要兩位，其中一位最好是指導老師**：學生畢業後學校帳號會停用，如果唯一的管理員畢業了，就只能照上面的步驟進 Console 重設。後台「權限」分頁會列出目前所有管理員，只剩一位時會跳出提醒。

---

## 3. 日常維護（都在網站後台，不用寫程式）

網站上**沒有登入按鈕**（一般同學不用登入）。科幹直接打開 https://tcivs-cse.web.app/admin ，沒登入會被帶到科幹登入頁 `/login`，登入後回到後台。登入後上方導覽列和「更多」頁才會出現「後台」。

- **發公告**：後台 → 公告 → 新增。可以選「置頂」和「顯示對象」（所有人／只給校內）
- **行事曆**：**學校的行事曆會自動同步**，不用自己輸入（見下面「學校行事曆自動同步」）。後台 → 行事曆只要新增**科學會自己的活動**；學校的事項想加備註或改類型，按該事項的「補充」。科學會頁的「活動紀錄」會自動列出已結束的科學會活動，要加照片到後台 →「活動紀錄」
- **統測日期、IG 網址**：後台 → 行事曆分頁上面的「首頁設定」。統測日期沒填的話，首頁會用學校行事曆裡的「統一入學測驗」
- **老師介紹**：後台 → 老師。第一次先按「匯入預設名單」（資訊科官網抄來的 13 位），之後在這裡新增、改職稱；退休或離校的老師勾「已退休／離校」，不用刪
- **作息時間（首頁「現在第幾節」用）、常用連結、新生專區、科系簡介**：後台 → 網站內容。課程規劃、升學率、學習資源整理自資訊科官網，寫在 `src/constants/about.js`，官網更新時要跟著改。每個區塊改完各自按「儲存」，改壞了按「恢復預設」

### 班級課表（登入的同學首頁照自己班的課）

- 來源是學校課表網站 https://ns.tcivs.tc.edu.tw/html2100/index_class.htm ，部署前跑 `npm run timetable`（`scripts/fetch-timetable.mjs`）抓資訊科六個班，存成 `src/data/timetable.json`，每天凌晨自動更新。抓失敗會保留上一次的
- 班級是從學校帳號看的（`src/utils/studentClass.js`）：u31 高三、u41 高二、u51 高一，接著 06 甲班、07 乙班。⚠ **每年 8 月換學年要更新 `GRADE_PREFIX`**（例如新生變成 u61，大家往上一年級），不然年級會錯
- 看不出班級的帳號（老師、其他科）首頁照一般作息顯示
- 每節的時間用後台「網站內容」的作息表，課表只提供「上什麼、誰上」

### 內部測試（2026-12）

- 設定在 `src/constants/beta.js`：`START`、`END`、結束後要關起來還是開放（`AFTER_END`）。**正式開放時把 `ENABLED` 改成 false**，push 到 main
- 開始前、結束後：一般人只看到等待頁，管理員登入後照常使用；測試期間要登入才能用
- 大家按「回報問題」送的內容在後台「問題回報」分頁，可以下載成 CSV
- 這只是畫面上的門，公開資料（公告、行事曆）本來就是公開的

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

### 資安：要在後台設定、程式改不到的

- **科幹、管理員的學校 Google 帳號都開兩步驟驗證**；管理員（admin）只留一兩位，換屆時把卸任的人改回 student
- **Firebase 後台 → App Check**：開起來可以擋掉用程式狂抓影片吃光額度的人（要搭配前端設定，開之前先找會寫程式的人）
- **Google Cloud 後台 → API 和服務 → 憑證**：把網頁 API 金鑰限制成只能從 `tcivs-cse.web.app`、`tcivs-cse.firebaseapp.com` 使用
- **預算警示**：如果改用付費方案（Blaze），一定要先設預算警示
- 備份：後台「備份」分頁隨時可以手動備份，每週也會自動備份（見「備份」）

### 競賽成績

更多 → 競賽成績（`/awards`）的資料在 `src/constants/competitions.js`。每年工科技藝競賽、技能競賽的成績出來後，照格式在最前面加一筆（年份用民國年），push 到 main。要在公告頁置頂一則恭喜的公告，可以在後台發，或照 `src/constants/site-news.js` 的格式加一筆。

### 之後的平台（解題系統、共學社群）

共學社群頁（`/sig`）的內容在 `src/constants/platforms.js`。哪個平台上線了，把它的 `url` 填上正式網址、push 到 main，「即將推出」就會變成「前往」連結。解題系統已經上線（https://judge.tcivs.org ，另一組維護，repo `qnianjun/tcivs-judge`），題目、帳號都在他們那邊管。兩個平台都要另外架設，不要放進科網的 Firebase 專案（原因見 CLAUDE.md「之後的平台」）。

**解題系統跟科網共用帳號**：同學在 judge.tcivs.org 按「用學校 Google 帳號登入」，用的是科網的登入（Firebase），所以在 Firebase 控制台 Authentication 的使用者清單裡也會看到他們。要注意的地方：

- Firebase 控制台 → Authentication → 設定 → 授權網域，要留著 `judge.tcivs.org`。刪掉的話解題系統就不能登入。解題系統換網址時，這裡也要加新網址
- 解題系統只拿科網的登入確認「是誰」，看不到也改不了科網的資料（公告、科幹、權限都不受影響）。不要把科網的服務帳號金鑰或部署金鑰給他們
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

- [ ] Firebase 專案、GitHub repo 加上新任資訊長，確認進得去後再移除畢業的人（老師保留）
- [ ] 換屆前先到後台「備份」下載一份備份
- [ ] 後台「權限」：新科幹設成 officer、新資訊長設成 admin；卸任的人改回 student（管理員至少保留兩位，含指導老師）
- [ ] 確認新任資訊長拿得到自動備份的密碼（見「備份」）
- [ ] 後台「科幹資料」：新增新一屆（屆別 +1），照片放 `public/images/officers/`
- [ ] 後台「網站設定」：更新統測日期
- [ ] 行事曆：輸入新學年的段考、放假、活動
- [ ] 檢查 `src/constants/about.js`（新生專區、科系簡介）和 `schedule.js`（作息時間）
- [ ] 8 月新學年：更新 `src/utils/studentClass.js` 的 `GRADE_PREFIX`（帳號開頭對應幾年級），確認首頁課表顯示的是對的班
- [ ] IG 發完幹介後，到後台把每位科幹的「幹介貼文連結」填上
- [ ] 舊的、過期的公告不用刪，取消置頂就好
- [ ] 把這份文件有變的地方更新（例如帳號擁有者換人）

---

## 8. 常見問題

**登入按了沒反應／說網域不對**：只有 `@tcivs.tc.edu.tw` 帳號可以登入；如果用學校帳號也不行，到 Firebase Console → Authentication → Settings → 授權網域，確認 `tcivs-cse.web.app` 在清單裡。

**後台進不去**：先確認是開 `/admin` 並在 `/login` 用學校帳號登入；登入了還是進不去，代表帳號的 role 不是 officer 或 admin。請 admin 在後台「權限」分頁幫你改，改完重新整理。

**改了 `firestore.rules` 但沒生效**：規則不會自動部署，見第 5 節手動部署。

**Actions 一直失敗、說找不到 secret**：自動部署還沒設定好，見第 5 節「第一次設定自動部署」。

**想加新功能**：先讀 `CLAUDE.md`（技術選擇、設計規則都在裡面），照著現有的樣式做。
