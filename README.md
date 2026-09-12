# brain-games-shared

三款 Brain Games（`zhuyin-game`、`one-character-clue`、`zhuyin-hunt`）共用的基礎設施程式碼。**這份不發布到 npm registry**，各遊戲直接引用這個公開 GitHub repo，不需要任何 token 或認證設定。

## 在遊戲 repo 裡引用

本機四個 repository 的 canonical 開發方式是把 shared repo 放在遊戲 repo
旁邊，使用 `file:../brain-games-shared`。這樣四款遊戲都直接使用同一份
source；獨立 clone 或部署時，才改用 GitHub 的固定 tag。

本機開發的 `package.json` 依賴如下：

```json
{
  "dependencies": {
    "brain-games-shared": "file:../brain-games-shared"
  }
}
```

在四個 repo 的同層目錄執行 `npm install`，npm 會建立本機依賴連結，
不需要下載 registry 套件。若要讓某個獨立 checkout 固定 shared 版本，才
把值改成例如 `github:shihying-yang/brain-games-shared#v1.0.0`，並在文件中
記錄實際 tag；四個遊戲的 release/tag 編號不需要一致。

## Build output

Run npm run build to recreate the tracked dist/ directory. The directory mirrors
the package files that can be consumed or published from this repository.
dist/ is generated output: edit src/ or bin/ as the source of truth, then rebuild
and commit the resulting dist/ changes together with the source changes.

## 模組

### `brain-games-shared/admin-auth`

```js
import { hashPassword, verifyPassword, parseScryptHash, MIN_PASSWORD_LENGTH } from "brain-games-shared/admin-auth";
```

- `hashPassword(password)`：將明文密碼雜湊成 `scrypt$<hex>$<hex>` 格式；密碼不足 `MIN_PASSWORD_LENGTH`（12 字元）會 throw。
- `verifyPassword(password, encoded)`：驗證明文密碼是否符合已存的雜湊，使用 constant-time 比對。
- `parseScryptHash(encoded)`：解析 `scrypt$<hex>$<hex>` 字串，回傳 `{ salt, hash }` Buffer 或 `null`。

這個格式與 `zhuyin-game`、`one-character-clue` 現有的 `scripts/hash-password.mjs` 完全相容。

### `brain-games-shared/http`

三款遊戲共用的 HTTP 基礎工具集中在這個模組：

- Cookie 解析與 Cookie header 產生。
- HMAC signed token 與 opaque token hash。
- JSON response 與 request body 讀取（含大小限制與物件驗證選項）。
- 共用 HTTP 錯誤 envelope、same-origin 驗證與錯誤狀態轉換 helper。
- `isValidActionId(value)`：接受 12–80 個 ASCII 字元（`A–Z`、`a–z`、`0–9`、`_`、`-`）的重試識別碼。
- 記憶體內的 `RateLimiter`。

Action ID 只負責讓同一個請求安全重試；各遊戲仍必須在自己的 transaction
中把它綁定到房間、玩家、遊戲／回合與動作類型。跨房間、跨玩家、跨回合或
跨動作類型重用同一 ID 必須回傳 `ACTION_ID_REUSED`，不可回傳別人的個人化
結果。

需要依賴遊戲設定的薄包裝（例如 `COOKIE_SECRET`、`SECURE_COOKIES`、`MAX_BODY_BYTES`）仍留在各遊戲；共用模組不讀取任何遊戲的環境設定。

### `brain-games-shared/identity`

三款遊戲共用玩家與房間識別規則：

- `normalizeNickname(input)`：NFC 正規化、去除前後空白、合併連續空白，限制為 1–20 個 Unicode 字元，並拒絕控制字元。
- `randomRoomCode()`：使用密碼學安全亂數產生六碼房間碼，排除容易混淆的 `0`、`O`、`1`、`I`、`L`。

各遊戲的前端輸入欄位與 server validation 都必須遵循這個上限；不要在單一遊戲重新定義不同的暱稱規則。

### `brain-games-shared/time`

- `localDateKey(date, timezone)`：取得指定時區的本地日期。
- `localWeekKey(date, timezone)`：取得以週日 00:00 開始的本地週期 key。
- `localWeekKeyFromDateKey(localDate)`：把既有的本地日期資料安全轉成週日週期，供資料 migration 使用。

預設時區是 `America/New_York`；遊戲可以用 `APP_TIMEZONE` 覆寫，但所有同一遊戲的資料與文件必須使用同一個設定。

### CLI

```bash
npx --package=github:shihying-yang/brain-games-shared#v1.0.0 bgs-hash-password
```

或在已安裝這個依賴的遊戲 repo 裡：

```bash
node node_modules/brain-games-shared/bin/hash-password.mjs
```

## 重要：`zhuyin-hunt` 遷移注意事項

`zhuyin-hunt` 之前的 `src/create-admin-hash.ts` 用的是 **base64** 編碼、環境變數輸入、沒有長度檢查。改用這個共用模組後，格式改成 **hex**，代表：

1. `zhuyin-hunt/src/admin.ts` 的驗證邏輯也必須同步改成 hex 解析（否則舊雜湊驗證會失敗）。
2. Pi 上已經設定過的 `ADMIN_PASSWORD_HASH`（base64 格式）會**失效**，需要用新的 hex 格式重新產生一次、更新 `.env`，管理員密碼等於重設一次（可以用同一組密碼，只是重新跑一次產生指令）。

## 未來規劃（尚未實作）

- `brain-games-shared/config`：通用 `.env` 驗證 helper
- `brain-games-shared/db`：SQLite 連線、備份 helper
- `brain-games-shared/room`：即時房間事件與狀態廣播基礎架構（Server-Sent Events / SSE）
