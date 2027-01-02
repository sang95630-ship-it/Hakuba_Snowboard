# Hakuba Snowboard — 白馬 5 大雪場比較

> 目標：整合白馬谷（Hakuba Valley）五個雪場的索道、雪道、雪票、交通及住宿數據，之後製作成 GitHub Pages 比較網站。
> 結構化數據：[`data/resorts.json`](data/resorts.json)　｜　雪場地圖：[`assets/maps/`](assets/maps/)　｜　網站規劃：[`docs/site-plan.md`](docs/site-plan.md)（結構參考 [ZhangJiaJie](https://github.com/sang95630-ship-it/ZhangJiaJie)）
> 資料整理日期：02/01/2027（雪票、巴士、鐵路票價及雪場規格已按 2026-27 季官方資料核實）

## 網站

單頁行程網站：[`index.html`](index.html)（數據來自 `data/resorts.json`，結構參考 ZhangJiaJie）。已決定栂池高原，網站按行程次序排列，其他雪場比較資料摺疊於最下方。修改紀錄見 [`CHANGELOG.md`](CHANGELOG.md)。

- **版面**：總覽 → 已購買／已預訂 → 航班 → 交通 → 到達日方案 → 栂池 → 預算 → 注意事項 → 其他雪場（摺疊）
- **功能**：雪場地圖輪播與全清放大（滾輪／雙指縮放、拖曳）、雪場位置地圖（點擊開 Google Maps）、可排序比較表、雪場翻轉卡、JPY/HKD 預算試算（雪票、住宿、交通、雪具租借）、深色模式、頁頂下拉後縮細
- **本地預覽**：在專案資料夾執行 `python3 -m http.server`，開啟 <http://localhost:8000>（直接雙擊 `index.html` 會因瀏覽器安全限制讀不到 JSON）
- **上線**：GitHub → Settings → Pages → 選擇分支與 `/ (root)`
- **更新數據**：只需修改 `data/resorts.json`，網頁自動更新
- **核對費用**：[`docs/cost-fact-check.md`](docs/cost-fact-check.md)（逐項清單 + 官方連結）
- **測試**：`node tests/site.test.js`（Playwright，833 項：數據核對、排序、預算計算、燈箱縮放、手機版、深色模式、後備地圖等），用法見檔案開頭

| 雪場 | skiresort | 官網 | 地圖 |
|---|---|---|---|
| 白馬八方尾根 Happo-One | [link](https://www.skiresort.com/en/ski-resort/happo-one-hakuba/) | [happo-one.jp](https://www.happo-one.jp/en/) | [map](assets/maps/happo-one.webp) |
| 白馬五竜 & Hakuba47 | [link](https://www.skiresort.com/en/ski-resort/hakuba-47-goryu/) | [hakubaescal.com](https://www.hakubaescal.com/winter-en/) | [map](assets/maps/goryu-47.webp) |
| 白馬岩岳 Iwatake | [link](https://www.skiresort.com/en/ski-resort/hakuba-iwatake-mountain-resort/) | [iwatake-mountain-resort.com](https://iwatake-mountain-resort.com/) | [map](assets/maps/iwatake.webp) |
| 栂池高原 Tsugaike | [link](https://www.skiresort.com/en/ski-resort/tsugaike-kogen/) | [tsugaike.gr.jp](https://www.tsugaike.gr.jp/) | [map](assets/maps/tsugaike.webp) |
| 鹿島槍 Kashimayari | [link](https://www.skiresort.com/en/ski-resort/sun-alpina-kashimayari/) | [kashimayari.net](https://www.kashimayari.net/snow/) | [map](assets/maps/kashimayari.webp) |

---

## 0. 行程（✓ 用戶 2026-11 收據核實）

**雪場：已決定栂池高原**

| | 航班 | 日期 | 時間（當地） | 航程 |
|---|---|---|---|---|
| 去程 | 香港航空 HX604（經濟艙） | 04/03/2027（四） | 08:10 香港 HKG **T2** → 13:20 東京成田 NRT T1 | 4 小時 10 分 |
| 回程 | 香港航空 HX609（經濟艙） | 09/03/2027（二） | 15:20 東京成田 NRT T1 → 19:55 香港 HKG T1 | 5 小時 35 分 |

- 機票：**HK$2,485**／每位成人來回（機票 HK$1,148 ＋ 稅項及附加費 HK$1,337）≈ ¥49,900（匯率 0.0498）
- 行李：來回程各 **1 件寄艙行李 23 kg**（每人；收據未列出，請於「管理預訂」核實）
- 住宿：**hareruya tsugaike（晴レル家 栂池）** 標準雙床房、2 位成人，04/03/2027 至 09/03/2027，5 晚 **¥107,800**（房價 ¥98,000 ＋ 稅 ¥9,800；每晚 ¥21,560）；入住 15:00–23:00、退房 06:00–10:00；電話 +81 261-72-5154；地址與栂池高原滑雪場同為千国乙 12840-1
  - ⚠ **免費取消至 24/02/2027 23:59（日本時間）**，之後取消或未入住須付全額
- 雪票（已購買）：**早割ランチパック 1日券 大人**（1 日券＋餐券）× 8 張 = **¥60,000**（2 人 × 4 日，每張 ¥7,500）
- 已購買／已預訂合共（2 人）：≈ **¥267,599（≈ HK$13,326）**
- 可滑雪日：05/03–08/03 共 **4 天**；抵達及回程日都不能滑雪

### 到達日 04/03：上野燒肉後入栂池，或成田直達（4 個方案）

| 方案 | 燒肉 | 之後 | 抵達酒店 | 額外交通 |
|---|---|---|---|---:|
| A | 15:40–16:15（上野；須入境快搭 14:39 Skyliner） | 16:30 KAGAYAKI 511 上野 → 長野 17:44 → 18:20 巴士 → 19:35 白馬八方 → 的士 | ≈20:00 | ≈¥5,500／車（估算） |
| **B（建議）** | 16:00–17:40（一心たん助 上野本店，暫定） | ≈18:10 HAKUTAKA 573 上野 → 長野 19:40 → 20:30 尾班巴士 → 21:40 白馬八方 → 的士 | ≈22:05 | ≈¥5,500／車（估算） |
| C | 16:00–18:45（上野） | ≈19:10 HAKUTAKA 575 上野 → 長野 20:40 → 預約的士／包車直達 | ≈22:00 | ≈¥25,000–35,000／車（估算） |
| D | 不去東京 | 15:00 成田 T3 [KKday SL105 直達巴士](https://www.kkday.com/zh-hk/product/153935) → ≈22:20 栂池高原 A | ≈22:30 | 代替去程鐵路：HK$628／人（≈ ¥12,610，比鐵路平 ¥1,380） |

- **即時追蹤（當日用）**：到達日版塊的第二個分頁。按步驟輸入實際時間（可按「+10 分」或「用現在時間」）、打剔「已到達」鎖定；按 Skyliner／北陸新幹線／Alpico 時刻表自動列出下一班、趕不上時自動改班，並警告尾班巴士及 23:00 入住截止；設有「← 上一步」；資料只存在手機瀏覽器；每步附上車點資訊（前往方法、步行時間、小地圖、Google Maps）及預留相片位
- **同行者（2 位之 1）**：去程改乘 HK Express **UO848** 04/03 09:20 香港 → 14:25 成田 **T2**；約 16:02 Skyliner（T2）→ 16:43 京成上野，到燒肉店（一心たん助 上野本店）會合，17:40 一同離開。最遲約 17:00 出大堂仍可趕 KAGAYAKI 515；機票費用未計入預算
- 共同部分（A–C）：13:20 落地 → ≈14:25 離開入境大堂（樂觀 14:00／保守 14:55）→ 換票（約 10 分鐘）→ 14:59 Skyliner T1 → 京成上野 15:43
- Alpico 冬季時刻表（12/12/2026–26/03/2027）：現場購票班次傍晚有 17:00、17:10、18:20、20:30，全部只到白馬八方；預約制往栂池尾班 15:20，另有 20:30 到白馬站前 21:37
- 預先訂：新幹線指定席（乘車前 1 個月，即 **04/02 10:00** 日本時間於 えきねっと開售；開車前可免費更改一次；不要選 18:40 ASAMA 625）；Skyliner 網上票；白馬八方的士
- 方案 D：落地至開車緩衝只有約 20–40 分鐘（風險高）；21/02 前免費取消；第二件行李起每件 ¥1,500
- 預計 21:30 後到達便先致電酒店

### 栂池往返交通（計劃）

| | 時間 | 交通 | 每人 |
|---|---|---|---:|
| 去程 04/03 | 13:20 | 抵達成田 T1，入境取行李約 60 分鐘 | |
| | 14:59 | Skyliner 成田 T1 → 京成上野 15:43（先換票約 10 分鐘） | ✓ ¥2,310（網上單程） |
| | 16:00–17:40 | 上野燒肉：一心たん助 上野本店（暫定，16:00 預約 2 位） | 每位 ¥6,578–7,578 |
| | ≈18:10 | 北陸新幹線 HAKUTAKA 573 上野 → 長野 19:40 | ✓ ¥8,240（指定席） |
| | 20:30 | Alpico 尾班巴士：預約制 → 白馬站前 21:37（首選）／現場購票 → 白馬八方 21:40 | ✓ ¥3,500 |
| | ≈21:45 | 的士 白馬站／白馬八方 → 栂池（約 ¥4,700–6,500／車） | ¥2,750（估算） |
| | ≈22:05 | 抵達酒店（23:00 前入住） | |
| 回程 08/03 | 17:07 | Hakuba Valley 接駁巴士 栂池纜車站 → 白馬八方 17:30 | ✓ ¥1,000（不收現金） |
| | 18:00 | 高速巴士 5522 白馬八方 → バスタ新宿 23:13 | 約 ¥7,200（浮動） |
| | 23:30 | 入住新宿酒店一晚 | 約 ¥46,000／房（估算） |
| 回程 09/03 | 11:08 | N'EX 21 新宿 → 成田 T1 12:31 | ✓ ¥3,325 |
| | 15:20 | HX609 起飛 | |

- 路線參考圖：[`assets/route/narita-hakuba-fastest.webp`](assets/route/narita-hakuba-fastest.webp)（成田 → Skyliner → 上野 → 北陸新幹線 → 長野 → 巴士 → 白馬，全程約 4 小時 30 分；圖中新幹線 ¥8,040 為舊價）
- 「栂池往返交通」頂部為輪播卡（左右拉動切換、點擊放大，備註跟隨切換）：2 張路線圖＋4 張時刻表（Skyliner、N'EX、北陸新幹線、Alpico；備註為資料來源 URL），圖片在 [`assets/route/`](assets/route/)
- 交通方法參考圖：[`assets/route/tokyo-hakuba-5-ways.webp`](assets/route/tokyo-hakuba-5-ways.webp)（東京到白馬 5 種走法；本行程採用 ④ 新幹線＋Alpico 巴士）
- 去程小計約 **¥16,800／人**，回程約 **¥11,525／人**（另加新宿酒店）；預算預設路線為 `narita-shinjuku`：來回 ¥25,575／人＋的士 1 程
- 回程後備（方案 ③）：08/03 照住栂池，09/03 07:40 的士 → 08:25 白馬站前 → 09:35 長野 → 10:14 KAGAYAKI 506 → 11:30 上野 → 12:05 Skyliner → 12:43 T1（¥16,740／人）
- 回程後備：08:10 白馬八方現場購票巴士 → 09:20 長野 → 09:47 HAKUTAKA 556；最後可行為 09:10 → 10:20 → 10:46 → 13:28 到 T1
- 回程已選：08/03 18:00 白馬八方 → 23:13 新宿＋住一晚；另一選擇為松本 23:15 夜巴 → 05:20 京成上野。詳見網站「回程方案比較」
- 相片：`assets/route/photo-*.webp` 取自 Wikimedia Commons（CC BY／CC BY-SA），作者及授權列於 `data/resorts.json` 的 `returnOptions`
- 去程 20:30 首選**預約制**巴士（白馬站前 21:37），後備現場購票（白馬八方 21:40）；同在長野站東口 26 號乘車處
- 錯過 20:30 尾班巴士：長野站坐的士或包車直達栂池（約 ¥25,000–35,000／車）
- 後備：趕不上直達栂池的班次，可坐到白馬八方巴士總站／白馬站再轉的士（約 20–25 分鐘）
- 住宿在滑雪場旁，滑雪日步行往返，預算的谷內接駁巴士預設為 0 程

## 1. 索道比較（運輸長度 / 數量 / 容客量）

✓ 以 skiresort.info 索道頁為準（用戶 2026-10 截圖；栂池 2026-12 更新）；人行輸送帶不計入索道總數

| 雪場 | 索道總數 | 纜車 | 吊椅（高速） | 人行輸送帶 | 總運力（人/時） | 索道總長 | 主力索道 |
|---|---:|---:|---:|---:|---:|---:|---|
| 八方尾根 | **21** | 1 | 20（5） | 1 | 28,500 | 未公開 | Gondola Adam（6 人，2,064 m） |
| 五竜 & 47 | 19 | **2** | 17（5） | 1 | **29,700** | 15.9 km | 五竜 Telecabin（8 人）＋ Hakuba47（6 人） |
| 岩岳 | 12 | 1 | 11（2） | – | 14,600 | 10.3 km | Gondola Noah（官方 10 人；skiresort 仍列 6 人） |
| 栂池 | 16 | 1 | 15（**12**） | 1 | 27,700 | **17.0 km** | Gondola Eve（6 人，**4,100 m**） |
| 鹿島槍 | 8 | 0 | 8（0） | – | 9,800 | 4.3 km | 4 人吊椅（固定式）× 3 |

- 八方 Adam 纜車預計 **2027-12** 更新為 10 人座，運力升至 **2,400 人/時**。
- 栂池 Eve 是日本第二長普通索道；2026-27 季新增 6 人高速吊椅（1,530 m）。
- 岩岳雪道 50 km 存疑：Hakuba Valley 官方為 18.2 km，索道總長只有 10.3 km。

## 2. 雪道比較（長度 / 數量 / 程度分佈）

| 雪場 | 標高（底–頂） | 垂直落差 | 雪道總長 | 雪道數 | 初 / 中 / 高 | 初+中佔比 | 最長滑道 |
|---|---|---:|---:|---:|---|---:|---:|
| 八方尾根 | 760–1,831 m | **1,071 m** | **52 km** | 16 | 30 / 50 / 20 % | 80% | **8.0 km** |
| 五竜 & 47 | 750–1,676 m | 926 m | 22.7 km | 23 | 32 / 40 / 28 % | 72% | 6.4 km |
| 岩岳 | 750–1,289 m | 539 m | 50 km* | 13 | 30 / 50 / 20 % | 80% | 3.3 km |
| 栂池 | 800–1,704 m | 904 m | 25 km | 11 | 50 / 30 / 20 % | 80% | 5.0 km |
| 鹿島槍 | 830–1,320 m | 490 m | 15.9 km | 12 | 33 / 50 / 17 % | **83%** | 4.1 km |

\* 岩岳 50 km 為 skiresort 數字，但滑雪面積僅 125 ha，實際可能偏高，建議再核對。

**按公里推算（總長 × 比例）**

| 雪場 | 初級 km | 中級 km | 高級 km |
|---|---:|---:|---:|
| 八方尾根 | 15.6 | 26.0 | 10.4 |
| 五竜 & 47 | 7.3 | 9.1 | 6.3 |
| 岩岳 | 15.0 | 25.0 | 10.0 |
| 栂池 | 12.5 | 7.5 | 5.0 |
| 鹿島槍 | 5.2 | 8.0 | 2.7 |

### 初中級友善度排名

1. **栂池高原 ★★★★★** — 山腳「鐘の鳴る丘」坡度約 8°、闊度為白馬之冠，初學首選。
2. **鹿島槍 ★★★★★** — 初中級佔 83%，雪票最平、人流少，家庭首選；缺點是位置偏南。
3. **白馬岩岳 ★★★★** — 中級滑手最舒服，人少景靚。
4. **五竜 & 47 ★★★** — 五竜 Toomi 區有寬闊初級坡 + 夜滑；47 側偏進階。
5. **八方尾根 ★★★** — 雪道最多，但初級區只集中在咲花 / 名木山，上半山偏中高級。

## 3. 雪票價格（2026-27 季，大人 1 日券）

| 雪場 | 1 日券 | 備註 |
|---|---:|---|
| 八方尾根 | ¥9,800 ✓ | 旺季 19/12–22/03（網上加值 ¥9,500）；春季 ¥6,400 |
| 五竜 & 47 | ¥9,500 ✓ | 現場 ¥10,000 含可退押金 ¥500；網上首購 ¥9,500（含押金）、加值 ¥8,200 |
| 岩岳 | ¥7,500 ✓ | 前售 ¥6,800；另付可退押金 ¥1,000 |
| 栂池 | **¥7,500** ✓ | 已購早割 1 日券＋餐券；正價 ¥9,800 |
| 鹿島槍 | **¥6,200** ✓ | 另付可退押金 ¥1,000；另有親子套票 |
| Hakuba Valley 全山通票 | **¥11,100** ✓ | 10 個雪場通用 + 滑雪當日接駁巴士 |

- 結論：只滑單一雪場時買單場票較划算；**計劃每天轉場或 3 日內去 2 個以上雪場**才值得買全山通票（溢價約 ¥1,600–5,200/日）。
- 購票：[Hakuba Valley 官方網購](https://www.hakubavalley.com/en/ticket_en/onlinewebshop_en/)

## 4. 交通時間

**東京 → 白馬**

| 路線 | 時間 | 參考票價 |
|---|---|---|
| 北陸新幹線 東京 → 長野 | 約 80–100 分鐘 | 約 ¥8,000 |
| Alpico 特急巴士 長野 → 白馬 | 60–90 分鐘（見下表） | ¥2,200–2,400 |
| 新宿 → 白馬 高速巴士（直達） | 約 4.5–5 小時 | — |

**長野站 → 各雪場 / 白馬站 → 各雪場**

| 雪場 | 長野巴士（Alpico） | 白馬站車程 | 備註 |
|---|---:|---:|---|
| 五竜 & 47 | **約 60 分** | 約 10 分 | JR 神城站步行 10–15 分 |
| 八方尾根 | 約 70 分 | **約 5 分** | 八方巴士總站即山腳 |
| 岩岳 | 無直達 | 約 10 分 | 谷內接駁巴士 |
| 栂池 | 約 90 分（終點站） | 約 20 分 | 白馬谷最北 |
| 鹿島槍 | 無直達 | 約 30 分 | JR 大糸線簗場站 / 自駕，白馬谷最南 |

- 巴士時刻表：[Alpico 長野 ⇆ 白馬](https://visit-nagano.alpico.co.jp/timetable/hakuba-nagano-winter-reserved)（2026-27 冬季時刻表未公佈時可參考上季）

## 5. 住宿（價格 + 與雪場距離）

> 價格為旺季（1–2 月）**每房每晚參考區間**，屬估算；實際以訂房網站報價為準。

| 雪場 | 主要住宿區 | 與索道距離 | 參考價格 / 晚 | 搜尋連結 |
|---|---|---|---|---|
| 八方尾根 | 八方村、和田野、Echoland | 步行 0–15 分；Echoland 車程 5 分 | ¥12,000–60,000+ | [Booking](https://www.booking.com/searchresults.html?ss=Happo%2C+Hakuba) ・ [Google Hotels](https://www.google.com/travel/search?q=Hakuba%20Happo%20hotels) |
| 五竜 & 47 | 神城 / Escal Plaza 周邊 | 步行 0–10 分 | ¥12,000–35,000 | [Booking](https://www.booking.com/searchresults.html?ss=Kamishiro%2C+Hakuba) ・ [Google Hotels](https://www.google.com/travel/search?q=Hakuba%20Goryu%20hotels) |
| 岩岳 | 岩岳山腳、白馬站周邊 | 步行 0–10 分 | ¥10,000–30,000 | [Booking](https://www.booking.com/searchresults.html?ss=Iwatake%2C+Hakuba) ・ [Google Hotels](https://www.google.com/travel/search?q=Hakuba%20Iwatake%20hotels) |
| 栂池 | 栂池高原村落 | 步行 0–10 分（ski-in/out 多） | ¥10,000–30,000 | [Booking](https://www.booking.com/searchresults.html?ss=Tsugaike+Kogen) ・ [Google Hotels](https://www.google.com/travel/search?q=Tsugaike%20Kogen%20hotels) |
| 鹿島槍 | 山腳 Alpen Inn、中綱湖 B&B | 山腳酒店 ski-in/out | ¥10,000–28,000 | [Booking](https://www.booking.com/searchresults.html?ss=Kashimayari) ・ [Google Hotels](https://www.google.com/travel/search?q=Kashimayari%20hotels) |

- 想「一次住、多場滑」：住 **八方 / Echoland**（交通樞紐，接駁巴士最密集）。
- 以初學為主：住 **栂池**（ski-in/out + 最佳初級坡 + 價格較低）。

## 6. 交通費（每人單程）

✓ = 用戶 2026-09 人手核實

| 路線 | 票價 | 時間 |
|---|---:|---|
| ✓ Skyliner 成田機場 ⇄ 上野／日暮里（網上來回 ¥4,500 ÷ 2；單程 ¥2,310） | ¥2,250 | 約 45 分 |
| ✓ 成田特快 N'EX 成田機場 ⇄ 東京站（單程） | ¥3,140 | 約 55 分 |
| ✓ 北陸新幹線 上野 ⇄ 長野（指定席；自由席 ¥7,710） | ¥8,240 | 75–95 分 |
| ✓ 北陸新幹線 東京 ⇄ 長野（指定席；自由席 ¥7,920） | ¥8,450 | 80–100 分 |
| ✓ Alpico 特急巴士 長野 → 白馬 | ¥3,500 | 60–90 分 |
| **✓ 小計：成田 → 白馬（去程）** | **¥13,990** | 約 4–4.5 小時 |
| 小計：東京 → 白馬（經長野） | ¥11,950 | 約 2.5–3 小時 |
| 高速巴士 新宿 → 白馬（直達，動態票價） | ¥6,400–7,800 | 4.5–5 小時 |
| Nagano Snow Shuttle 成田 / 羽田 → 白馬 | ≈ ¥11,000 | 約 5 小時 |
| 的士 白馬站 ⇄ 栂池（約 9.0 公里，每車） | ¥5,500（估算；¥4,700–6,500） | 約 20 分 |
| ✓ Hakuba Valley 谷內接駁巴士 | ¥1,000 / 程、小童 ¥500（不收現金；全山通票滑雪當日免費） | — |

- 來源：[N'EX](https://www.jreast.co.jp/zh-CHT/multi/nex/)・[Alpico 長野 ⇆ 白馬（冬季）](https://visit-nagano.alpico.co.jp/zh-hant/timetable/hakuba-nagano-winter)
- 匯率：1 JPY = **0.0498** HKD（用戶 2026-09 提供）

## 6b. 已核實價格（用戶 2026-09）

| 雪場 | 項目 | 價格 | 備註 | 來源 |
|---|---|---:|---|---|
| 栂池 | 早鳥 1 日券（可取消） | ¥7,280 | 截止購買 30/11/2026 | [連結](https://tsugaike.nippon-ski.com/ja/earley-lift-ticket.html) |
| 栂池 | 早鳥 1 日券（不可取消） | ¥6,500 | 截止購買 30/11/2026 | [連結](https://tsugaike.nippon-ski.com/ja/earley-lift-ticket.html) |
| 栂池 | 雪場租借 標準雪板套裝 4 日 | ¥16,000 | ⚠ 2022-23 季價目表 | [PDF](https://www.tsugaike.gr.jp/winter/wp-content/uploads/2022/12/tsugaike2022-23.pdf) |
| 栂池 | hareruya tsugaike（晴レル家 栂池）5 晚（已預訂） | **¥107,800** | 04/03/2027 至 09/03/2027；每晚 ¥21,560 | — |
| 栂池 | 其他住宿（每晚約 HK$1,300 × 5） | HK$6,500 | 用戶估算 | — |
| 五竜 & 47 | 1 日券（首次購票價） | ¥9,500 | 可能含 IC 卡押金 | [連結](https://www.hakuba47.co.jp/winter/en/tickets/lift_tickets_info/entry-110.html) |
| 五竜 & 47 | 3 日券（首次購票價） | ¥25,000 | 每日約 ¥8,333 | [連結](https://www.hakuba47.co.jp/winter/en/tickets/lift_tickets_info/entry-110.html) |
| 岩岳 | KKday 3 日套票 | HK$1,745 | ⚠ 可能含裝備租借 | [KKday](https://www.kkday.com/zh-hk/product/259382-hakuba-iwatake-ski-resort-lift-ticket-nagano-japan) |
| 岩岳 | KKday 2 日套票 | HK$1,206 | ⚠ 可能含裝備租借 | [KKday](https://www.kkday.com/zh-hk/product/259382-hakuba-iwatake-ski-resort-lift-ticket-nagano-japan) |

- Nagano Snow Shuttle（成田 T2 ⇄ 白馬站）2026-27 季只營運到 07/03，不涵蓋 09/03 回程。

## 7. 雪具租借（每人每日，2025-26 參考）

| 項目 | 每日價格 | 備註 |
|---|---:|---|
| 雪板 + 雪靴 | ¥5,500–8,600（常見 ¥6,500） | 5 日套票 ¥25,000–37,000 |
| 雪衣 + 雪褲 | ≈ ¥5,000 | 部分店按件計，每件約 ¥3,800 |
| 頭盔 | ¥1,500–3,300 | — |
| 損壞保障 | ¥1,000 / 次 | 不論日數 |
| 雪鏡、手套 | **不設租借** | 多數店舖基於衞生理由不出租，需自備 |

- 租借店：[Rhythm Japan](https://rhythmjapan.com/winter-rentals-services) ・ [Hakuba.com Ski Hire](https://hakuba.com/plan-your-trip/hakuba-ski-hire/) ・ [NBS Japan](https://nbsjapan.com/hakuba/rentals/)
- **5 日全套估算（板 + 衣 + 頭盔）**：≈ ¥13,500 / 日 × 5 = **¥67,500 / 人**

## 8. 雪場位置（Google Maps）

| 雪場 | 地址 | Google Maps |
|---|---|---|
| 栂池高原 | 長野県北安曇郡小谷村栂池高原12840-1 | [開啟](https://www.google.com/maps/search/?api=1&query=%E6%A0%82%E6%B1%A0%E9%AB%98%E5%8E%9F%E3%82%B9%E3%82%AD%E3%83%BC%E5%A0%B4) |
| 白馬岩岳 | 長野県北安曇郡白馬村北城12056 | [開啟](https://www.google.com/maps/search/?api=1&query=%E7%99%BD%E9%A6%AC%E5%B2%A9%E5%B2%B3%E3%83%9E%E3%82%A6%E3%83%B3%E3%83%86%E3%83%B3%E3%83%AA%E3%82%BE%E3%83%BC%E3%83%88) |
| 白馬八方尾根 | 長野県北安曇郡白馬村北城八方 | [開啟](https://www.google.com/maps/search/?api=1&query=%E7%99%BD%E9%A6%AC%E5%85%AB%E6%96%B9%E5%B0%BE%E6%A0%B9%E3%82%B9%E3%82%AD%E3%83%BC%E5%A0%B4) |
| 五竜 & 47 | 長野県北安曇郡白馬村神城22184-10 | [開啟](https://www.google.com/maps/search/?api=1&query=%E3%82%A8%E3%82%A4%E3%83%96%E3%83%AB%E7%99%BD%E9%A6%AC%E4%BA%94%E7%AB%9C) |
| 鹿島槍 | 長野県大町市平20490-4 | [開啟](https://www.google.com/maps/search/?api=1&query=%E9%B9%BF%E5%B3%B6%E6%A7%8D%E3%82%B9%E3%82%AD%E3%83%BC%E5%A0%B4%E3%83%95%E3%82%A1%E3%83%9F%E3%83%AA%E3%83%BC%E3%83%91%E3%83%BC%E3%82%AF) |

---

## 資料來源

- skiresort.info / skiresort.com（標高、雪道長度、索道數量、總運力）
- 各雪場官網與 [Hakuba Valley 官方](https://www.hakubavalley.com/en/ticket_en/)（雪票）
- Alpico Group 時刻表（交通）
- 纜車規格：日經新聞（八方 Adam 更新計劃）、岩岳官方 PR（Noah 10 人座）、栂池 Eve 相關資料
- 雪道比例：SamuraiSnow、Powderhounds、hakuba.com 等引用之官方比例

## 待辦

- [ ] 2026-27 季各雪場 1 日券公佈後更新
- [ ] 補齊五竜 & 47、鹿島槍的總運力
- [ ] 核對 5 個雪場的經緯度（`location.lat/lng` 現為估算）
- [ ] 核對岩岳雪道總長（50 km vs 125 ha）
- [ ] 以 `data/resorts.json` 建立 GitHub Pages 比較網站（沿用 ZhangJiaJie 單頁框架，見 `docs/site-plan.md`）
