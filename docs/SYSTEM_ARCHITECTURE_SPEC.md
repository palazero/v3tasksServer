# 系統架構規範文檔

## 1. 系統概述

### 1.1 系統名稱
**v3Tasks Server** - 任務管理系統後端服務

### 1.2 系統目標
提供一個高效、可擴展、類型安全的任務管理後端服務，支援多用戶協作、項目管理、任務追蹤等功能。

### 1.3 技術棧規範

| 層級 | 技術選型 | 版本要求 | 用途說明 |
|------|----------|----------|----------|
| 運行環境 | Node.js | ≥ 18.0.0 | JavaScript 運行時 |
| 程式語言 | TypeScript | ≥ 5.0.0 | 類型安全的 JavaScript 超集 |
| Web 框架 | Express | ≥ 5.0.0 | 輕量級 Web 應用框架 |
| ORM | Prisma | ≥ 5.0.0 | 現代化資料庫工具套件 |
| 資料庫 | PostgreSQL/SQL Server | PG ≥ 14 / MSSQL ≥ 2019 | 關聯式資料庫 |
| 驗證 | Zod | ≥ 3.0.0 | Schema 宣告與驗證 |
| 認證 | JWT | - | 無狀態的認證機制 |
| 加密 | bcryptjs | ≥ 2.4.0 | 密碼加密 |

## 2. 系統架構設計

### 2.1 分層架構

```
┌─────────────────────────────────────────┐
│           Client Layer                   │
│         (Web/Mobile App)                 │
└────────────────┬────────────────────────┘
                 │ HTTPS
┌────────────────▼────────────────────────┐
│           API Gateway                    │
│    (Express + Middleware + Routes)       │
├─────────────────────────────────────────┤
│         Controllers Layer                │
│    (Request Handling & Response)         │
├─────────────────────────────────────────┤
│          Services Layer                  │
│      (Business Logic & Rules)            │
├─────────────────────────────────────────┤
│        Repositories Layer                │
│       (Data Access Abstraction)          │
├─────────────────────────────────────────┤
│           Prisma ORM                     │
│       (Database Abstraction)             │
├─────────────────────────────────────────┤
│           Database Layer                 │
│      (PostgreSQL / SQL Server)           │
└─────────────────────────────────────────┘
```

### 2.2 目錄結構規範

```
v3tasksServer/
├── src/
│   ├── config/         # 配置文件
│   │   ├── app.config.ts
│   │   └── auth.config.ts
│   ├── controllers/    # 控制器層
│   │   ├── UserController.ts
│   │   ├── ProjectController.ts
│   │   └── TaskController.ts
│   ├── services/       # 服務層
│   │   ├── auth.service.ts
│   │   ├── user.service.ts
│   │   └── task.service.ts
│   ├── repositories/   # 數據訪問層
│   │   ├── base.repository.ts
│   │   └── *.repository.ts
│   ├── middlewares/    # 中間件
│   │   ├── auth.middleware.ts
│   │   ├── validation.middleware.ts
│   │   └── error-handler.ts
│   ├── routes/        # 路由定義
│   │   ├── index.ts
│   │   └── *.routes.ts
│   ├── validators/    # 數據驗證
│   │   └── *.validator.ts
│   ├── utils/        # 工具函數
│   │   ├── prisma-client.ts
│   │   ├── logger.ts
│   │   └── response-helper.ts
│   ├── types/        # TypeScript 類型定義
│   │   ├── express.d.ts
│   │   └── environment.d.ts
│   ├── app.ts        # Express 應用入口
│   └── server.ts     # 服務器啟動文件
├── prisma/
│   ├── schema.prisma  # 資料庫模型定義
│   ├── migrations/    # 資料庫遷移
│   └── seed.ts       # 種子數據
├── docs/             # 文檔
├── tests/            # 測試文件
└── dist/             # 編譯輸出
```

### 2.3 模組職責定義

#### 2.3.1 Controllers（控制器）
- **職責**：處理 HTTP 請求和響應
- **規範**：
  - 不包含業務邏輯
  - 調用服務層處理業務
  - 處理請求參數提取
  - 返回統一格式響應

#### 2.3.2 Services（服務）
- **職責**：實現業務邏輯
- **規範**：
  - 包含所有業務規則
  - 調用多個 Repository 協調數據
  - 處理事務邏輯
  - 不直接訪問資料庫

#### 2.3.3 Repositories（儲存庫）
- **職責**：數據訪問抽象
- **規範**：
  - 封裝資料庫操作
  - 實現 CRUD 操作
  - 處理數據查詢邏輯
  - 繼承 BaseRepository

#### 2.3.4 Middlewares（中間件）
- **職責**：請求預處理
- **規範**：
  - 認證授權檢查
  - 請求數據驗證
  - 錯誤統一處理
  - 請求日誌記錄

## 3. 數據流規範

### 3.1 請求處理流程

```
請求進入 → 中間件鏈 → 路由匹配 → 控制器 → 服務層 → 數據層 → 響應返回
         ↓                                              ↑
    錯誤處理 ←─────────────── 異常捕獲 ←─────────────────┘
```

### 3.2 數據驗證流程

```typescript
// 1. 定義驗證 Schema
const createUserSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(2).max(100),
  }),
});

// 2. 應用驗證中間件
router.post('/users', 
  validate(createUserSchema),
  userController.create
);

// 3. 控制器使用已驗證數據
async create(req: Request, res: Response) {
  const validatedData = req.body; // 已通過驗證的數據
}
```

## 4. 安全規範

### 4.1 認證機制
- **JWT Token**：無狀態認證
- **Refresh Token**：支援 Token 刷新
- **Token 過期時間**：Access Token 24小時，Refresh Token 7天

### 4.2 授權機制
- **角色權限**：ADMIN > MANAGER > MEMBER > VIEWER
- **資源權限**：基於所有權和角色的複合權限
- **中間件保護**：敏感操作需要相應權限

### 4.3 數據安全
- **密碼加密**：bcrypt with 10 rounds
- **SQL 注入防護**：Prisma 參數化查詢
- **XSS 防護**：輸入驗證和轉義
- **CORS 配置**：限制允許的來源
- **Rate Limiting**：API 訪問頻率限制

## 5. 性能規範

### 5.1 數據庫優化
- **索引設計**：為常用查詢字段建立索引
- **查詢優化**：使用 Prisma 的 select 和 include 優化
- **分頁查詢**：大數據集必須分頁
- **軟刪除**：保留數據，標記刪除狀態

### 5.2 緩存策略
- **連接池**：數據庫連接池配置
- **Prisma Client**：單例模式避免重複創建
- **靜態資源**：使用 CDN 或緩存頭

### 5.3 異步處理
- **Promise/Async-Await**：統一使用異步模式
- **並行處理**：使用 Promise.all 並行執行
- **錯誤處理**：異步錯誤統一捕獲

## 6. 錯誤處理規範

### 6.1 錯誤分類

| 錯誤類型 | HTTP 狀態碼 | 使用場景 |
|----------|-------------|----------|
| BadRequestError | 400 | 請求參數錯誤 |
| UnauthorizedError | 401 | 未認證 |
| ForbiddenError | 403 | 無權限 |
| NotFoundError | 404 | 資源不存在 |
| ConflictError | 409 | 資源衝突 |
| ValidationError | 422 | 驗證失敗 |
| InternalError | 500 | 服務器錯誤 |

### 6.2 錯誤響應格式

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "錯誤描述",
    "details": {} // 可選的詳細信息
  }
}
```

## 7. 日誌規範

### 7.1 日誌級別
- **DEBUG**：開發調試信息
- **INFO**：一般信息記錄
- **WARN**：警告信息
- **ERROR**：錯誤信息

### 7.2 日誌格式
```
[時間戳] [級別] 消息 {元數據}
```

## 8. 測試規範

### 8.1 測試類型
- **單元測試**：服務層和工具函數
- **集成測試**：API 端點測試
- **E2E 測試**：完整業務流程

### 8.2 測試覆蓋率
- **目標覆蓋率**：> 80%
- **關鍵路徑**：100% 覆蓋

## 9. 版本控制規範

### 9.1 分支策略
- **main**：生產環境代碼
- **develop**：開發環境代碼
- **feature/**：功能開發分支
- **bugfix/**：錯誤修復分支
- **release/**：發布準備分支

### 9.2 提交規範
```
<type>(<scope>): <subject>

<body>

<footer>
```

類型（type）：
- feat：新功能
- fix：錯誤修復
- docs：文檔更新
- style：代碼格式
- refactor：重構
- test：測試相關
- chore：構建相關

## 10. 部署規範

### 10.1 環境配置
- **開發環境**：development
- **測試環境**：testing
- **預發環境**：staging
- **生產環境**：production

### 10.2 環境變量
必須通過環境變量配置：
- 數據庫連接
- JWT 密鑰
- API 端口
- CORS 來源
- 日誌級別

### 10.3 健康檢查
- **端點**：`/health`
- **檢查項目**：
  - 服務狀態
  - 數據庫連接
  - 依賴服務

## 11. 監控規範

### 11.1 性能監控
- API 響應時間
- 數據庫查詢時間
- 錯誤率統計
- 併發請求數

### 11.2 業務監控
- 活躍用戶數
- API 調用統計
- 業務操作日誌
- 異常行為檢測

## 12. 文檔規範

### 12.1 代碼文檔
- 使用 JSDoc 註釋
- 複雜邏輯必須註釋
- 公共 API 必須文檔化

### 12.2 API 文檔
- 使用 OpenAPI/Swagger
- 包含請求/響應示例
- 說明認證要求
- 標註廢棄接口

## 13. 維護規範

### 13.1 依賴更新
- 每月檢查依賴更新
- 安全更新立即處理
- 主版本更新需評估

### 13.2 代碼審查
- 所有代碼需要 PR
- 至少一人審查
- 通過測試後合併

### 13.3 定期優化
- 每季度性能評估
- 數據庫索引優化
- 代碼重構計劃

---

**文檔版本**: 1.0.0  
**最後更新**: 2024-01-13  
**維護者**: v3Tasks 開發團隊