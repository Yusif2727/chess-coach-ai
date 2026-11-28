# ♞ Şahmat Məşqçisi AI (`chess-coach-ai`)

**Canlı Tətbiq (Vercel PWA):** [https://chess-coach-ai-liard.vercel.app](https://chess-coach-ai-liard.vercel.app)  
**GitHub Repozitoriyası:** [https://github.com/Yusif2727/chess-coach-ai](https://github.com/Yusif2727/chess-coach-ai)

Oyun sonrası şahmat analizi, **"Düşünmədən edilən səhv"** (tələsik gediş) detektoru, açılış məsləhətçisi, interaktiv səhv məşqi və **Gemini AI** məşqçisi üçün tam Azərbaycan dilində hazırlanmış mobil-ilk Progressive Web App (PWA).

---

## ✨ Əsas Xüsusiyyətlər

### 1. İki Platformalı Oyun Yükləyicisi (Sıfır Ban Riski)
- **Chess.com** (`https://api.chess.com/pub/player/{username}/games/archives`) və **Lichess** (`https://lichess.org/api/games/user/{username}?max=20&clocks=true&opening=true&pgnInJson=true`) rəsmi ictimai API-lərini dəstəkləyir.
- İstifadəçi adları `localStorage`-də saxlanılır və bir toxunuşla **"⚡ Son oyunu analiz et"** düyməsi ilə son oyun dərhal təhlil edilir.
- Birbaşa brauzerdən sorğu göndərir, CORS və ya şəbəkə məhdudiyyəti olduqda avtomatik olaraq yalnız icazəli hostlar (`api.chess.com`, `lichess.org`, `explorer.lichess.ovh`) üçün işləyən `/api/proxy` marşrutuna keçir.

### 2. Hibrid Analiz Mühərriki
- **Addım 1 — Lichess Cloud Eval API:** Hər mövqe üçün əvvəlcə `https://lichess.org/api/cloud-eval?fen={fen}` yoxlanılır.
- **Addım 2 — Stockfish 19 WebAssembly (WASM):** Bulud qiymətləndirməsi tapılmadıqda və ya limitə düşdükdə avtomatik olaraq müştəri tərəfində (Web Worker daxilində) **Stockfish 19 WASM** (`depth 12–14`) işə düşür.

### 3. "Düşünmədən edilən səhv" (Rushed Error) Detektoru
- PGN daxilindəki `[%clk h:mm:ss]` vaxt qeydlərini və `TimeControl` (`base+increment`) başlığını təhlil edərək hər gedişə sərf olunan dəqiq saniyəni hesablayır.
- **Meyar:** `< 3 saniyə` düşünmə vaxtı (nəzəriyyə gedişləri, yeganə qanuni gedişlər və məcburi geri alışlar istisna olmaqla) **və** `> 150 santipiyada` (`1.5` piyada) qiymət itkisi.
- Gediş nömrəsini, sərf olunan vaxtı, qalan saatı və oyun mərhələləri üzrə (**Debüt**, **Oyun ortası**, **Sonluq**) dəqiqlik/orta vaxt cədvəlini göstərir.

### 4. AI Məşqçi (`/api/coach` — Google Gemini API)
- `@google/genai` SDK-sı və `process.env.GEMINI_API_KEY` ilə işləyir.
- Token və gecikməni minimuma endirmək üçün hər oyundan yalnız **ən kritik 3–5 səhvi / tələsik gedişi** tək strukturlaşdırılmış JSON sorğusunda göndərir (`FEN`, oynanan gediş, ən yaxşı gediş, qiymət itkisi, sərf olunan saniyə, qalan saat, mərhələ).
- Səlis Azərbaycan dilində strukturlaşdırılmış JSON qaytarır:
  - `whyBad` — oynanan gediş niyə pis idi
  - `whyBest` — ən yaxşı gediş niyə işləyir
  - `behavior` — vaxt idarəetməsi və tələsik gedişlər barədə davranış rəyi
  - `mainLesson` — **"Oyunun əsas dərsi"**
- `GEMINI_API_KEY` təyin edilmədikdə və ya API əlçatmaz olduqda avtomatik olaraq qayda əsaslı Azərbaycan dilində izahlara (`fallback` rejiminə) keçir.

### 5. Açılış Məsləhətçisi və İnteraktiv Məşq ("Səhvini Özün Tap")
- **Açılışlar tabı:** Son 20 oyun üzrə Ağ və Qara fiqurlarla qələbə faizlərini və ən güclü/zəif açılış ailələrini hesablayır.
- **Nəzəriyyədən çıxdığın an:** Lichess Masters Opening Explorer API (`https://explorer.lichess.ovh/masters?fen={fen}`) vasitəsilə ustad oyunları nəzəriyyəsindən ilk yayınmanı tapır, taxtada oxlarla göstərir və ustadların praktik alternativlərini + mühərrik tövsiyəsini təqdim edir.
- **Məşq tabı ("Səhvini Özün Tap"):** Analiz edilmiş oyunlardakı kobud səhvləri və tələsik gedişləri avtomatik olaraq interaktiv tapşırıqlara çevirir. İstifadəçi AI məşqçinin izahını görməzdən əvvəl taxtada ən yaxşı gedişi özü tapmalıdır.

### 6. Mobil PWA (iOS və Android "Add to Home Screen")
- `public/manifest.json`, `public/sw.js` (Service Worker), `180x180`, `192x192`, `512x512` ölçülü tətbiq ikonları və mobil viewport meta teqləri ilə tam PWA dəstəyi.
- Qaranlıq rejim (dark mode) və baş barmaq üçün rahat 3 tablı alt naviqasiya: **Analiz**, **Açılışlar**, **Məşq**.

---

## 🛠️ Texnoloji Stek

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript 5
- **Stil:** Tailwind CSS v4 (`@tailwindcss/postcss`)
- **Şahmat Məntiqi və Taxta:** `chess.js` + `react-chessboard` (v5)
- **Şahmat Mühərriki:** Lichess Cloud Eval API + `stockfish` v19 (WebAssembly, single-threaded lite NNUE)
- **Açılış Bazası:** Lichess Masters Opening Explorer API
- **Süni İntellekt:** `@google/genai` (Gemini Flash modelləri)
- **Yerləşdirmə:** Vercel (Production) + GitHub CLI

---

## 🧠 Mühəndislik Qeydləri (Engineering Notes)

1. **Stockfish 19 Single-Threaded WASM (`scripts/copy-stockfish.mjs`):**
   - Köhnə `stockfish.js` v10 paketi əvəzinə rəsmi `stockfish` v19 paketinin tək axınlı (`stockfish-19-lite-single.js` + `.wasm`, ~1.8 MB) versiyası istifadə olunur.
   - Bu yanaşma `SharedArrayBuffer` və `Cross-Origin-Embedder-Policy (COEP)` başlıqları tələb etmir, bütün mobil brauzerlərdə (iOS Safari və Android Chrome) problemsiz işləyir və `postinstall`/`build` zamanı avtomatik olaraq `public/stockfish/` qovluğuna kopyalanır.
2. **Gemini Model Fallback Zənciri (`app/api/coach/route.ts`):**
   - Yeni Google API açarlarında `gemini-2.5-flash` modeli `404` qaytardığı üçün avtomatik model ardıcıllığı qurulub: `process.env.GEMINI_MODEL || "gemini-2.5-flash"` → `"gemini-3.5-flash-lite"` → `"gemini-3.8-flash"` → `"gemini-3.1-flash-lite"`.
   - Hər cəhd üçün 18 saniyəlik `AbortSignal.timeout` tətbiq edilir; beləliklə həm köhnə, həm də yeni API açarları ~1–2 saniyə ərzində cavab alır.
3. **Məxfilik və Təhlükəsizlik:**
   - `.env.local` və bütün `.env*` faylları `.gitignore`-a daxil edilib. `GEMINI_API_KEY` yalnız şifrələnmiş Vercel Production mühit dəyişəni kimi saxlanılır.

---

## 🚀 Lokal Quraşdırma və İşə Salma

```bash
# 1. Asılılıqları quraşdırın (Stockfish WASM faylları avtomatik kopyalanır)
npm install

# 2. (İstəyə bağlı) Gemini API açarını əlavə edin
cp .env.example .env.local
# .env.local daxilində GEMINI_API_KEY=... təyin edin

# 3. İnkişaf serverini başladın
npm run dev
```

Production quruluşunu yoxlamaq üçün:

```bash
npm run build
npm run start
```

---

## 📱 Telefonda Quraşdırma (PWA)

1. Telefonunuzun brauzerində **[https://chess-coach-ai-liard.vercel.app](https://chess-coach-ai-liard.vercel.app)** ünvanını açın.
2. **iOS (Safari):** Paylaş (`Share`) düyməsinə toxunun → **"Add to Home Screen"** seçin.
3. **Android (Chrome):** Menyu (`⋮`) düyməsinə toxunun → **"Add to Home screen"** / **"Install app"** seçin.
