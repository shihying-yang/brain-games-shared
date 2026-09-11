# brain-games-shared

三款 Brain Games（`zhuyin-game`、`one-character-clue`、`zhuyin-hunt`）共用的基礎設施程式碼。**這份不發布到 npm registry**，各遊戲直接引用這個公開 GitHub repo，不需要任何 token 或認證設定。

## 在遊戲 repo 裡引用

在 `package.json` 的 `dependencies` 加一行（把 `vX.Y.Z` 換成實際要用的 tag）：

```json
{
  "dependencies": {
    "brain-games-shared": "github:shihying-yang/brain-games-shared#v1.0.0"
  }
}
```

然後執行 `npm install`，npm 會直接 clone 這個公開 repo 的指定 tag，放到 `node_modules/brain-games-shared`。因為是公開 repo，`docker compose build` 不需要任何額外設定或 secret。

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
- 記憶體內的 `RateLimiter`。

需要依賴遊戲設定的薄包裝（例如 `COOKIE_SECRET`、`SECURE_COOKIES`、`MAX_BODY_BYTES`）仍留在各遊戲；共用模組不讀取任何遊戲的環境設定。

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
