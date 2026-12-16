// 資訊科歷屆競賽成績（只列資訊科學生）。整理自資訊科官網「全國技能競賽」「工科技藝競賽」頁面和各屆成績 PDF：
//   https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=10098（技能競賽）
//   https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=5525（工科技藝競賽）
// 108～113 學年度工科賽、第 53～55 屆技能競賽：整理自學校榮譽榜和勞動部中區分區賽英雄榜（2026-12-16 補）。
// 新的成績出來時，直接在這裡加一筆（最新的放最前面）。年份都是民國年。

export const COMPETITION_SOURCES = {
  skills: 'https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=10098',
  craft: 'https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=5525',
  scienceFair: 'https://tcivs.tc.edu.tw/p/406-1081-566817,r4172.php'
}

// ---------- 臺灣國際科學展覽會（國立臺灣科學教育館） ----------
// year 用西元，跟科展的名稱一樣（「2026 臺灣國際科展」）。rank 照官方獎項；還沒比寫 '即將參展'。title 是作品題目
// 2026 的資料來自學校網站「榮譽紅榜」：本校資訊科學生參加2026年臺灣國際科展覽會榮獲四等獎（2026-02-10）
export const scienceFairResults = [
  { year: 2027, group: '', title: '', names: '', teacher: '', rank: '即將參展' },
  {
    year: 2026,
    group: '工程 B 組',
    title: '疲勞與分心駕駛行為預警偵測（Fatigue and Distraction Driving Behavior Warning Detection）',
    names: '陳浚朋、陳泓鈞、邱年均',
    teacher: '林居利、劉政鑫',
    rank: '四等獎'
  }
]

// ---------- 全國中等學校工科技藝競賽（電腦軟體設計、電腦修護兩個職類） ----------
// rank：數字是名次，'優勝' 等文字照官網；空白代表官網沒寫名次
export const CRAFT_CATEGORIES = ['電腦軟體設計', '電腦修護', '機器手臂技術']
// 機器手臂技術是兩人一組，跟其他科（像控制科）組隊，這裡只列資訊科的同學
export const craftResults = [
  {
    year: 115,
    venue: '',
    entries: [
      { category: '電腦軟體設計', name: '洪舜乙', rank: 9, teacher: '陳龍昇' },
      { category: '電腦修護', name: '鍾侑邦', rank: 19, teacher: '林居利' }
    ]
  },
  {
    year: 114,
    venue: '岡山農工',
    entries: [
      { category: '電腦軟體設計', name: '羅宥安', rank: 4, teacher: '陳龍昇' },
      { category: '電腦修護', name: '陳豫園', rank: 17, teacher: '林居利' }
    ]
  },
  {
    year: 113,
    venue: '臺中高工',
    entries: [{ category: '電腦軟體設計', name: '陳伯昱', rank: 17, teacher: '陳龍昇' }]
  },
  {
    year: 112,
    venue: '',
    entries: [
      { category: '電腦軟體設計', name: '鍾睿騏', rank: 15, teacher: '陳龍昇' },
      { category: '機器手臂技術', name: '廖昱安', rank: 6, teacher: '吳桐其、戴家陞' }
    ]
  },
  {
    year: 110,
    venue: '',
    entries: [
      { category: '電腦軟體設計', name: '黃柏睿', rank: 18, teacher: '陳龍昇' },
      { category: '電腦修護', name: '吳妍蓁', rank: 15, teacher: '劉珈綺' }
    ]
  },
  {
    year: 109,
    venue: '',
    entries: [
      { category: '電腦軟體設計', name: '張呈定', rank: 14, teacher: '陳龍昇' },
      { category: '電腦修護', name: '陳珂磊', rank: 10, teacher: '鄭榮昌' }
    ]
  },
  {
    year: 107,
    venue: '新北高工',
    entries: [
      { category: '電腦軟體設計', name: '紀棋峰', rank: '', teacher: '陳龍昇' },
      { category: '電腦修護', name: '謝鈞曜', rank: '', teacher: '鄭榮昌' }
    ]
  },
  {
    year: 106,
    venue: '岡山農工',
    entries: [
      { category: '電腦軟體設計', name: '姚佳均', rank: 10, teacher: '陳龍昇' },
      { category: '電腦修護', name: '陳威呈', rank: 8, teacher: '劉珈綺' }
    ]
  },
  {
    year: 105,
    venue: '臺中高工',
    entries: [
      { category: '電腦軟體設計', name: '林家霈', rank: '', teacher: '陳龍昇' },
      { category: '電腦修護', name: '韓悅華', rank: 1, teacher: '劉政鑫' }
    ]
  },
  {
    year: 104,
    venue: '嘉義高工',
    entries: [
      { category: '電腦軟體設計', name: '石成峰', rank: 6, teacher: '陳龍昇' },
      { category: '電腦修護', name: '吳旻栗', rank: 25, teacher: '劉政鑫' }
    ]
  },
  {
    year: 103,
    venue: '新竹高工',
    entries: [
      { category: '電腦軟體設計', name: '曾聖翔', rank: 25, teacher: '葉水福' },
      { category: '電腦修護', name: '王嘉鴻', rank: 1, teacher: '劉政鑫' }
    ]
  },
  {
    year: 102,
    venue: '松山工農',
    entries: [
      { category: '電腦軟體設計', name: '黃弘文', rank: 9, teacher: '林欣玥' },
      { category: '電腦修護', name: '房志剛', rank: 29, teacher: '劉政鑫' }
    ]
  },
  {
    year: 101,
    venue: '臺南高工',
    entries: [
      { category: '電腦軟體設計', name: '黃捷楷', rank: 2, teacher: '蔡栢樟' },
      { category: '電腦修護', name: '陳俊佑', rank: 1, teacher: '蔡栢樟' }
    ]
  },
  {
    year: 100,
    venue: '海山高工',
    entries: [
      { category: '電腦軟體設計', name: '莊尚儒', rank: 3, teacher: '蔡栢樟' },
      { category: '電腦修護', name: '游明學', rank: 33, teacher: '蔡栢樟' }
    ]
  },
  {
    year: 99,
    venue: '中正高工',
    entries: [
      { category: '電腦軟體設計', name: '陳志昇', rank: 33, teacher: '蔡栢樟' },
      { category: '電腦修護', name: '劉嘉原', rank: 2, teacher: '蔡栢樟' }
    ]
  },
  {
    year: 98,
    venue: '彰師附工',
    entries: [
      { category: '電腦軟體設計', name: '曾宇正', rank: 8, teacher: '藍啟民' },
      { category: '電腦修護', name: '徐俊吉', rank: 1, teacher: '蔡栢樟' }
    ]
  },
  {
    year: 97,
    venue: '大安高工',
    entries: [
      { category: '電腦軟體設計', name: '顏維宏', rank: 2, teacher: '藍啟民' },
      { category: '電腦修護', name: '鄭捷軒', rank: 16, teacher: '陳以熙' }
    ]
  },
  {
    year: 96,
    venue: '岡山農工',
    entries: [
      { category: '電腦軟體設計', name: '黃亮軒', rank: 2, teacher: '藍啟民' },
      { category: '電腦修護', name: '鄭瑋文', rank: 22, teacher: '陳以熙' }
    ]
  },
  {
    year: 95,
    venue: '桃園農工',
    entries: [
      { category: '電腦軟體設計', name: '江庭輝', rank: 9, teacher: '藍啟民' },
      { category: '電腦修護', name: '賴彥宏', rank: 18, teacher: '陳以熙' }
    ]
  },
  {
    year: 94,
    venue: '臺中高工',
    entries: [
      { category: '電腦軟體設計', name: '劉柏汶', rank: 4, teacher: '藍啟民' },
      { category: '電腦修護', name: '周義棠', rank: 1, teacher: '陳以熙' }
    ]
  },
  {
    year: 93,
    venue: '臺南高工',
    entries: [
      { category: '電腦軟體設計', name: '陳思帆', rank: 1, teacher: '藍啟民' },
      { category: '電腦修護', name: '董耀文', rank: 6, teacher: '陳以熙' }
    ]
  },
  {
    year: 92,
    venue: '南港高工',
    entries: [
      { category: '電腦軟體設計', name: '楊亞勝', rank: 5, teacher: '藍啟民' },
      { category: '電腦修護', name: '施廷長', rank: 12, teacher: '陳以熙' }
    ]
  },
  {
    year: 91,
    venue: '高雄高工',
    entries: [
      { category: '電腦軟體設計', name: '洪康', rank: 2, teacher: '藍啟民' },
      { category: '電腦修護', name: '何澤昇', rank: '', teacher: '陳以熙' }
    ]
  },
  {
    year: 90,
    venue: '彰師附工',
    entries: [
      { category: '電腦軟體設計', name: '許廷彰', rank: 12, teacher: '藍啟民' },
      { category: '電腦修護', name: '張朝詠', rank: 2, teacher: '林瑜惠' }
    ]
  },
  { year: 89, venue: '嘉義高工', entries: [{ category: '電腦修護', name: '施博凱', rank: 11, teacher: '林瑜惠' }] },
  {
    year: 88,
    venue: '海山高工',
    entries: [
      { category: '電腦軟體設計', name: '彭浩靈', rank: 4, teacher: '林源富' },
      { category: '電腦修護', name: '宋岡能', rank: 8, teacher: '黃尚煜' }
    ]
  },
  {
    year: 86,
    venue: '松山工農',
    entries: [
      { category: '電腦軟體設計', name: '楊凱能', rank: 3, teacher: '陳詩正' },
      { category: '電腦修護', name: '鄭垂平', rank: 6, teacher: '程日良' }
    ]
  },
  { year: 85, venue: '臺中高工', entries: [{ category: '電腦修護', name: '林意雄', rank: 1, teacher: '葉水福' }] },
  { year: 83, venue: '中正高工', entries: [{ category: '電腦修護', name: '林思寒', rank: 7, teacher: '林源富' }] }
]

// ---------- 全國技能競賽（勞動部）：分區賽 → 全國賽（決賽） ----------
// 職類名稱歷年改過，統一用現在的名字（舊名寫在 aka）
export const SKILL_CATEGORIES = [
  { id: 'mobile', name: '行動應用開發' },
  { id: 'security', name: '網路安全' },
  { id: 'business', name: '商務軟體設計', aka: '資訊技術（軟體設計）' },
  { id: 'web', name: '網頁技術', aka: '網頁設計' },
  { id: 'cloud', name: '雲端運算' },
  { id: 'network', name: '資訊與網路技術' },
  { id: 'robot', name: '機器人系統整合', aka: '機器人' },
  { id: 'industry', name: '工業 4.0' }
]

export const TEAM_CATEGORIES = ['security', 'robot', 'industry']

// stage：'national'（全國賽／決賽）或 'regional'（分區賽／初賽）
// rank：1–5 是名次，'佳作'、'優勝' 照官網
// 網路安全、機器人系統整合是兩人一組：同一屆、同一賽別、同一個成績的兩個人就是同一組，頁面上合成一列（TEAM_CATEGORIES）
export const skillResults = [
  {
    edition: 56,
    year: 115,
    stage: 'national',
    entries: [{ category: 'security', name: '范揚健', rank: 1, teacher: '劉政鑫' }]
  },
  {
    edition: 56,
    year: 115,
    stage: 'regional',
    entries: [
      { category: 'mobile', name: '蔡文諺', rank: 2, teacher: '陳龍昇' },
      { category: 'mobile', name: '洪舜乙', rank: 3, teacher: '陳龍昇' },
      { category: 'mobile', name: '黃宥忻', rank: 4, teacher: '陳龍昇' },
      { category: 'security', name: '陳子弘', rank: 3, teacher: '劉政鑫' },
      { category: 'security', name: '林子誠', rank: 3, teacher: '劉政鑫' }
    ]
  },
  {
    edition: 55,
    year: 114,
    stage: 'national',
    entries: [
      { category: 'robot', name: '李紘宇', rank: 3, teacher: '戴家陞、劉政鑫' },
      { category: 'security', name: '范揚健', rank: 5, teacher: '劉政鑫' },
      { category: 'security', name: '林逸凡', rank: 5, teacher: '劉政鑫' },
      { category: 'mobile', name: '羅宥安', rank: '佳作', teacher: '陳龍昇' }
    ]
  },
  {
    edition: 55,
    year: 114,
    stage: 'regional',
    entries: [
      { category: 'robot', name: '李紘宇', rank: 1, teacher: '戴家陞、劉政鑫' },
      { category: 'network', name: '陳豫園', rank: 2, teacher: '林居利' },
      { category: 'security', name: '范揚健', rank: 2, teacher: '劉政鑫' },
      { category: 'security', name: '林逸凡', rank: 2, teacher: '劉政鑫' },
      { category: 'mobile', name: '羅宥安', rank: 2, teacher: '陳龍昇' },
      { category: 'security', name: '林晉丞', rank: 3, teacher: '劉政鑫' },
      { category: 'security', name: '紀翔文', rank: 3, teacher: '劉政鑫' },
      { category: 'mobile', name: '洪舜乙', rank: 4, teacher: '陳龍昇' },
      { category: 'robot', name: '賴楷諺', rank: 5, teacher: '戴家陞、蕭閔遠' },
      { category: 'network', name: '李淞宇', rank: '佳作', teacher: '林居利' }
    ]
  },
  {
    edition: 54,
    year: 113,
    stage: 'national',
    entries: [
      { category: 'cloud', name: '陳竑愷', rank: 5, teacher: '劉政鑫' },
      { category: 'security', name: '林晉丞', rank: 5, teacher: '劉政鑫' },
      { category: 'security', name: '紀翔文', rank: 5, teacher: '劉政鑫' },
      { category: 'security', name: '林逸凡', rank: '佳作', teacher: '劉政鑫' },
      { category: 'security', name: '范揚健', rank: '佳作', teacher: '劉政鑫' }
    ]
  },
  {
    edition: 54,
    year: 113,
    stage: 'regional',
    entries: [
      { category: 'mobile', name: '劉孟勛', rank: 1 },
      { category: 'mobile', name: '羅宥安', rank: 2 },
      { category: 'security', name: '林逸凡', rank: 2 },
      { category: 'security', name: '范揚健', rank: 2 },
      { category: 'mobile', name: '呂翎琪', rank: 3 },
      { category: 'security', name: '紀翔文', rank: 4 },
      { category: 'security', name: '林晉丞', rank: 4 },
      { category: 'industry', name: '陳豫園', rank: 5 },
      { category: 'robot', name: '廖昱安', rank: '佳作' },
      { category: 'robot', name: '李紘宇', rank: '佳作' }
    ]
  },
  {
    edition: 53,
    year: 112,
    stage: 'national',
    entries: [
      { category: 'mobile', name: '李宜修', rank: 4, teacher: '陳龍昇' },
      { category: 'cloud', name: '蔡語宸', rank: 4, teacher: '劉政鑫' },
      { category: 'cloud', name: '陳竑愷', rank: '佳作', teacher: '劉政鑫' },
      { category: 'web', name: '陳宇潔', rank: '佳作', teacher: '陳詩正' },
      { category: 'robot', name: '廖昱安', rank: '佳作', teacher: '戴家陞' }
    ]
  },
  {
    edition: 53,
    year: 112,
    stage: 'regional',
    entries: [
      { category: 'mobile', name: '李宜修', rank: 1 },
      { category: 'business', name: '鍾睿騏', rank: 1 },
      { category: 'cloud', name: '蔡語宸', rank: 1 },
      { category: 'web', name: '朱勁屹', rank: 2 },
      { category: 'robot', name: '廖昱安', rank: 2 },
      { category: 'business', name: '劉孟勛', rank: 3 },
      { category: 'cloud', name: '陳竑愷', rank: 3 },
      { category: 'web', name: '陳宇潔', rank: 3 },
      { category: 'business', name: '陳伯昱', rank: 4 },
      { category: 'web', name: '孫盈盈', rank: 4 },
      { category: 'web', name: '徐綺君', rank: 5 },
      { category: 'cloud', name: '黃正宇', rank: '佳作' }
    ]
  },
  {
    edition: 52,
    year: 111,
    stage: 'regional',
    entries: [
      { category: 'mobile', name: '吳盛瑋', rank: 1, teacher: '陳龍昇' },
      { category: 'web', name: '陳泳綦', rank: 1, teacher: '陳詩正' },
      { category: 'security', name: '朱德豪', rank: 1, teacher: '劉政鑫' },
      { category: 'security', name: '蔡語宸', rank: 1, teacher: '劉政鑫' },
      { category: 'business', name: '鍾睿騏', rank: 2, teacher: '陳龍昇' },
      { category: 'network', name: '林維信', rank: 2, teacher: '劉政鑫、王漢章' },
      { category: 'mobile', name: '李宜修', rank: 3, teacher: '陳龍昇' },
      { category: 'web', name: '施富豪', rank: 3, teacher: '陳詩正' },
      { category: 'robot', name: '廖昱安', rank: 3, teacher: '戴家陞、劉政鑫' },
      { category: 'security', name: '張惇仁', rank: 4, teacher: '劉政鑫' },
      { category: 'security', name: '王子元', rank: 4, teacher: '劉政鑫' },
      { category: 'cloud', name: '陳竑愷', rank: 5, teacher: '劉政鑫、陳龍昇' },
      { category: 'web', name: '朱勁屹', rank: '佳作', teacher: '陳詩正' },
      { category: 'web', name: '孫盈盈', rank: '佳作', teacher: '陳詩正' },
      { category: 'cloud', name: '廖柏翔', rank: '佳作', teacher: '劉政鑫、陳龍昇' }
    ]
  },
  {
    edition: 51,
    year: 110,
    stage: 'national',
    entries: [
      { category: 'mobile', name: '何丞翔', rank: 3, teacher: '陳龍昇' },
      { category: 'web', name: '王鈞霖', rank: 3, teacher: '陳詩正' },
      { category: 'security', name: '周柏諺', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '林宥廷', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'cloud', name: '陳庭偉', rank: 4, teacher: '陳龍昇、劉珈綺' },
      { category: 'security', name: '何益森', rank: 4, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '蔡語宸', rank: 4, teacher: '劉政鑫、鄭榮昌' },
      { category: 'business', name: '張聖坤', rank: '佳作', teacher: '陳龍昇' },
      { category: 'robot', name: '湯子賢', rank: '佳作', teacher: '戴家陞、劉政鑫' }
    ]
  },
  {
    edition: 51,
    year: 110,
    stage: 'regional',
    entries: [
      { category: 'web', name: '王鈞霖', rank: 1, teacher: '陳詩正' },
      { category: 'cloud', name: '陳庭偉', rank: 1, teacher: '陳龍昇、劉珈綺' },
      { category: 'business', name: '張聖坤', rank: 2, teacher: '陳龍昇' },
      { category: 'web', name: '陳泳綦', rank: 2, teacher: '陳詩正' },
      { category: 'security', name: '夏子堰', rank: 2, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '朱德豪', rank: 2, teacher: '劉政鑫、鄭榮昌' },
      { category: 'business', name: '何丞翔', rank: 3, teacher: '陳龍昇' },
      { category: 'security', name: '林宥廷', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '周柏諺', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'business', name: '吳盛瑋', rank: 4, teacher: '陳龍昇' },
      { category: 'web', name: '王忠仁', rank: 4, teacher: '陳詩正' },
      { category: 'network', name: '吳妍蓁', rank: 4, teacher: '劉政鑫、王漢章' },
      { category: 'cloud', name: '吳振一', rank: 4, teacher: '陳龍昇、劉珈綺' },
      { category: 'security', name: '何益森', rank: 5, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '蔡語宸', rank: 5, teacher: '劉政鑫、鄭榮昌' },
      { category: 'network', name: '張惇仁', rank: '佳作', teacher: '劉政鑫、王漢章' },
      { category: 'cloud', name: '黃柏睿', rank: '佳作', teacher: '陳龍昇、劉珈綺' },
      { category: 'security', name: '王子元', rank: '佳作', teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '張書瑋', rank: '佳作', teacher: '劉政鑫、鄭榮昌' }
    ]
  },
  {
    edition: 50,
    year: 109,
    stage: 'national',
    entries: [
      { category: 'security', name: '孫文浩', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '陳珂磊', rank: 3, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '林宥廷', rank: 5, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '林靖祐', rank: 5, teacher: '劉政鑫、鄭榮昌' },
      { category: 'business', name: '林信佑', rank: '佳作', teacher: '陳龍昇' }
    ]
  },
  {
    edition: 50,
    year: 109,
    stage: 'regional',
    entries: [
      { category: 'business', name: '林信佑', rank: 1, teacher: '陳龍昇' },
      { category: 'cloud', name: '簡楷倫', rank: 1, teacher: '劉珈綺、陳龍昇' },
      { category: 'cloud', name: '陳庭偉', rank: 2, teacher: '劉珈綺、陳龍昇' },
      { category: 'security', name: '孫文浩', rank: 2, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '陳珂磊', rank: 2, teacher: '劉政鑫、鄭榮昌' },
      { category: 'web', name: '王鈞霖', rank: 4, teacher: '陳詩正' },
      { category: 'cloud', name: '黃柏睿', rank: 4, teacher: '劉珈綺、陳龍昇' },
      { category: 'security', name: '施加鈞', rank: 4, teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '陳彥宇', rank: 4, teacher: '劉政鑫、鄭榮昌' },
      { category: 'business', name: '李兆玄', rank: 5, teacher: '陳龍昇' },
      { category: 'cloud', name: '吳振一', rank: 5, teacher: '劉珈綺、陳龍昇' },
      { category: 'security', name: '林宥廷', rank: '佳作', teacher: '劉政鑫、鄭榮昌' },
      { category: 'security', name: '林靖祐', rank: '佳作', teacher: '劉政鑫、鄭榮昌' }
    ]
  },
  {
    edition: 49,
    year: 108,
    stage: 'national',
    entries: [{ category: 'business', name: '施加鈞', rank: '佳作', teacher: '陳龍昇' }]
  },
  {
    edition: 49,
    year: 108,
    stage: 'regional',
    entries: [
      { category: 'network', name: '李旻豪', rank: 1, teacher: '王漢章、劉政鑫' },
      { category: 'business', name: '孫文浩', rank: 3, teacher: '陳龍昇' },
      { category: 'network', name: '陳珂磊', rank: 3, teacher: '王漢章、劉政鑫' },
      { category: 'business', name: '施加鈞', rank: 4, teacher: '陳龍昇' },
      { category: 'business', name: '陳彥宇', rank: 5, teacher: '陳龍昇' },
      { category: 'web', name: '陳文晟', rank: 5, teacher: '陳詩正' },
      { category: 'web', name: '林敬翔', rank: '佳作', teacher: '陳詩正' },
      { category: 'network', name: '賴長鈺', rank: '佳作', teacher: '王漢章、劉政鑫' }
    ]
  },
  {
    edition: 48,
    year: 107,
    stage: 'national',
    entries: [{ category: 'web', name: '劉承翰', rank: 3, teacher: '陳詩正' }]
  },
  {
    edition: 48,
    year: 107,
    stage: 'regional',
    entries: [
      { category: 'web', name: '劉承翰', rank: 1, teacher: '陳詩正' },
      { category: 'robot', name: '張暐杰', rank: 1, teacher: '林欣玥、藍啟民' },
      { category: 'robot', name: '許清億', rank: 1, teacher: '林欣玥、藍啟民' },
      { category: 'business', name: '黎旻哲', rank: 3, teacher: '吳桐其、陳龍昇' },
      { category: 'web', name: '童翌展', rank: 3, teacher: '陳詩正' },
      { category: 'network', name: '劉立傑', rank: 3, teacher: '王漢章、劉政鑫' },
      { category: 'web', name: '方冠博', rank: 4, teacher: '陳詩正' },
      { category: 'network', name: '謝鈞曜', rank: 4, teacher: '王漢章、劉政鑫' },
      { category: 'network', name: '林奕杰', rank: '佳作', teacher: '王漢章、劉政鑫' }
    ]
  },
  {
    edition: 47,
    year: 106,
    stage: 'national',
    entries: [
      { category: 'web', name: '陳彥澔', rank: 3, teacher: '葉水福、陳詩正' },
      { category: 'web', name: '劉承翰', rank: 4, teacher: '葉水福、陳詩正' },
      { category: 'robot', name: '莊勝傑', rank: 4, teacher: '林欣玥、藍啟民' },
      { category: 'robot', name: '蔡詳羿', rank: 4, teacher: '林欣玥、藍啟民' }
    ]
  },
  {
    edition: 47,
    year: 106,
    stage: 'regional',
    entries: [
      { category: 'network', name: '陳威呈', rank: 2, teacher: '王漢章、劉政鑫' },
      { category: 'robot', name: '莊勝傑', rank: 2, teacher: '林欣玥、藍啟民' },
      { category: 'robot', name: '蔡詳羿', rank: 2, teacher: '林欣玥、藍啟民' },
      { category: 'web', name: '陳彥澔', rank: 3, teacher: '葉水福、陳詩正' },
      { category: 'business', name: '姚佳均', rank: 4, teacher: '吳桐其、陳龍昇' },
      { category: 'web', name: '劉承翰', rank: 4, teacher: '葉水福、陳詩正' },
      { category: 'network', name: '謝鈞曜', rank: 5, teacher: '王漢章、劉政鑫' },
      { category: 'web', name: '梁沛淇', rank: 5, teacher: '葉水福、陳詩正' },
      { category: 'network', name: '李泓緯', rank: '佳作', teacher: '王漢章、劉政鑫' },
      { category: 'network', name: '廖酉詳', rank: '佳作', teacher: '王漢章、劉政鑫' }
    ]
  },
  {
    edition: 46,
    year: 105,
    stage: 'national',
    entries: [
      { category: 'network', name: '韓悅華', rank: 3, teacher: '劉政鑫、王漢章' },
      { category: 'network', name: '張書銘', rank: '優勝', teacher: '劉政鑫、王漢章' },
      { category: 'robot', name: '莊勝傑', rank: '佳作', teacher: '林欣玥、藍啟民' },
      { category: 'robot', name: '廖偉勝', rank: '佳作', teacher: '林欣玥、藍啟民' },
      { category: 'web', name: '蔡政哲', rank: '佳作', teacher: '林欣玥' }
    ]
  },
  {
    edition: 46,
    year: 105,
    stage: 'regional',
    entries: [
      { category: 'network', name: '張書銘', rank: 1, teacher: '劉政鑫、王漢章' },
      { category: 'web', name: '李俊廷', rank: 2, teacher: '葉水福、陳詩正' },
      { category: 'network', name: '韓悅華', rank: 2, teacher: '劉政鑫、王漢章' },
      { category: 'robot', name: '莊勝傑', rank: 5, teacher: '林欣玥、藍啟民' },
      { category: 'robot', name: '廖偉勝', rank: 5, teacher: '林欣玥、藍啟民' },
      { category: 'web', name: '蔡政哲', rank: '佳作', teacher: '葉水福、陳詩正' }
    ]
  }
]
