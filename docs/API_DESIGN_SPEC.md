# API 設計規範文檔

## 1. API 設計原則

### 1.1 RESTful 規範
- 使用標準 HTTP 方法（GET, POST, PUT, PATCH, DELETE）
- 資源導向的 URL 設計
- 使用複數形式命名資源
- 使用連字符（kebab-case）分隔單詞

### 1.2 版本控制
- URL 路徑版本控制：`/api/v1/`
- 主版本號變更表示不兼容的 API 變更
- 次版本號變更表示向後兼容的功能新增

## 2. URL 設計規範

### 2.1 基本結構
```
https://api.domain.com/api/v1/{resource}/{id}/{sub-resource}
```

### 2.2 資源命名規範

| 資源類型 | URL 模式 | 範例 |
|----------|----------|------|
| 集合 | `/resources` | `/api/v1/users` |
| 單一資源 | `/resources/{id}` | `/api/v1/users/123` |
| 子資源 | `/resources/{id}/sub-resources` | `/api/v1/projects/456/tasks` |
| 動作 | `/resources/{id}/action` | `/api/v1/users/123/activate` |

### 2.3 查詢參數規範

```http
GET /api/v1/tasks?status=pending&priority=high&page=1&limit=20&sort=-createdAt
```

| 參數類型 | 用途 | 範例 |
|----------|------|------|
| 過濾 | 篩選資源 | `?status=active` |
| 排序 | 結果排序 | `?sort=-createdAt,name` |
| 分頁 | 結果分頁 | `?page=2&limit=20` |
| 欄位選擇 | 指定返回欄位 | `?fields=id,name,email` |
| 搜尋 | 全文搜尋 | `?q=keyword` |

## 3. HTTP 方法規範

### 3.1 方法對應操作

| HTTP 方法 | CRUD 操作 | 說明 | 冪等性 |
|-----------|-----------|------|--------|
| GET | Read | 獲取資源 | ✅ |
| POST | Create | 創建資源 | ❌ |
| PUT | Update | 完整更新 | ✅ |
| PATCH | Update | 部分更新 | ✅ |
| DELETE | Delete | 刪除資源 | ✅ |

### 3.2 方法使用範例

```http
# 獲取用戶列表
GET /api/v1/users

# 獲取特定用戶
GET /api/v1/users/123

# 創建新用戶
POST /api/v1/users

# 完整更新用戶
PUT /api/v1/users/123

# 部分更新用戶
PATCH /api/v1/users/123

# 刪除用戶
DELETE /api/v1/users/123
```

## 4. 請求規範

### 4.1 請求頭

| Header | 必需 | 說明 | 範例 |
|--------|------|------|------|
| Content-Type | ✅ | 請求內容類型 | `application/json` |
| Accept | ✅ | 接受的響應類型 | `application/json` |
| Authorization | 條件 | 認證令牌 | `Bearer {token}` |
| X-Request-ID | 建議 | 請求追蹤 ID | `uuid` |

### 4.2 請求體格式

```json
{
  "data": {
    "type": "user",
    "attributes": {
      "name": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

## 5. 響應規範

### 5.1 成功響應格式

```json
{
  "success": true,
  "data": {
    "id": "123",
    "type": "user",
    "attributes": {
      "name": "John Doe",
      "email": "john@example.com"
    }
  },
  "meta": {
    "timestamp": "2024-01-13T10:00:00Z",
    "version": "1.0.0"
  }
}
```

### 5.2 分頁響應格式

```json
{
  "success": true,
  "data": [...],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5
    }
  },
  "links": {
    "self": "/api/v1/users?page=1",
    "first": "/api/v1/users?page=1",
    "last": "/api/v1/users?page=5",
    "next": "/api/v1/users?page=2",
    "prev": null
  }
}
```

### 5.3 錯誤響應格式

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ]
  },
  "meta": {
    "timestamp": "2024-01-13T10:00:00Z",
    "requestId": "abc-123"
  }
}
```

## 6. 狀態碼規範

### 6.1 成功狀態碼

| 狀態碼 | 含義 | 使用場景 |
|--------|------|----------|
| 200 OK | 成功 | GET, PUT, PATCH 成功 |
| 201 Created | 創建成功 | POST 創建資源成功 |
| 204 No Content | 無內容 | DELETE 成功 |
| 206 Partial Content | 部分內容 | 範圍請求 |

### 6.2 客戶端錯誤狀態碼

| 狀態碼 | 含義 | 使用場景 |
|--------|------|----------|
| 400 Bad Request | 錯誤請求 | 請求格式錯誤 |
| 401 Unauthorized | 未認證 | 缺少或無效的認證 |
| 403 Forbidden | 禁止訪問 | 無權限執行操作 |
| 404 Not Found | 未找到 | 資源不存在 |
| 405 Method Not Allowed | 方法不允許 | HTTP 方法不支援 |
| 409 Conflict | 衝突 | 資源狀態衝突 |
| 422 Unprocessable Entity | 無法處理 | 驗證錯誤 |
| 429 Too Many Requests | 請求過多 | 超過速率限制 |

### 6.3 服務器錯誤狀態碼

| 狀態碼 | 含義 | 使用場景 |
|--------|------|----------|
| 500 Internal Server Error | 內部錯誤 | 服務器異常 |
| 502 Bad Gateway | 網關錯誤 | 上游服務錯誤 |
| 503 Service Unavailable | 服務不可用 | 服務維護或過載 |
| 504 Gateway Timeout | 網關超時 | 上游服務超時 |

## 7. 認證與授權

### 7.1 認證方式

```http
# Bearer Token (JWT)
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# API Key
X-API-Key: your-api-key-here
```

### 7.2 權限控制

```json
{
  "requireAuth": true,
  "requiredRoles": ["ADMIN", "MANAGER"],
  "requiredPermissions": ["user:read", "user:write"]
}
```

## 8. API 端點規範

### 8.1 用戶相關 API

```yaml
# 認證
POST   /api/v1/auth/register    # 註冊
POST   /api/v1/auth/login       # 登入
POST   /api/v1/auth/logout      # 登出
POST   /api/v1/auth/refresh     # 刷新令牌
POST   /api/v1/auth/forgot-password  # 忘記密碼
POST   /api/v1/auth/reset-password   # 重設密碼

# 用戶管理
GET    /api/v1/users            # 獲取用戶列表
POST   /api/v1/users            # 創建用戶
GET    /api/v1/users/{id}       # 獲取用戶詳情
PUT    /api/v1/users/{id}       # 更新用戶
DELETE /api/v1/users/{id}       # 刪除用戶
GET    /api/v1/users/me         # 獲取當前用戶
PATCH  /api/v1/users/me         # 更新當前用戶
```

### 8.2 項目相關 API

```yaml
GET    /api/v1/projects                    # 項目列表
POST   /api/v1/projects                    # 創建項目
GET    /api/v1/projects/{id}              # 項目詳情
PUT    /api/v1/projects/{id}              # 更新項目
DELETE /api/v1/projects/{id}              # 刪除項目
GET    /api/v1/projects/{id}/members      # 項目成員
POST   /api/v1/projects/{id}/members      # 添加成員
DELETE /api/v1/projects/{id}/members/{userId}  # 移除成員
```

### 8.3 任務相關 API

```yaml
GET    /api/v1/tasks                      # 任務列表
POST   /api/v1/tasks                      # 創建任務
GET    /api/v1/tasks/{id}                 # 任務詳情
PUT    /api/v1/tasks/{id}                 # 更新任務
DELETE /api/v1/tasks/{id}                 # 刪除任務
GET    /api/v1/tasks/{id}/comments        # 任務評論
POST   /api/v1/tasks/{id}/comments        # 添加評論
GET    /api/v1/tasks/{id}/attachments     # 任務附件
POST   /api/v1/tasks/{id}/attachments     # 上傳附件
```

## 9. 數據驗證規範

### 9.1 輸入驗證

```typescript
// Zod Schema 定義
const createTaskSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200),
    description: z.string().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
    dueDate: z.string().datetime().optional(),
    assigneeId: z.string().uuid().optional(),
  }),
});
```

### 9.2 驗證錯誤響應

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "body.title",
        "message": "Title must be between 1 and 200 characters",
        "code": "too_small"
      }
    ]
  }
}
```

## 10. 安全規範

### 10.1 HTTPS 強制
所有 API 必須使用 HTTPS 協議

### 10.2 CORS 配置
```javascript
{
  origin: ['https://app.domain.com'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}
```

### 10.3 速率限制
```yaml
默認限制: 100 requests/15 minutes
認證用戶: 1000 requests/15 minutes
登入接口: 5 requests/15 minutes
```

### 10.4 輸入清理
- 所有輸入必須驗證
- 防止 SQL 注入
- 防止 XSS 攻擊
- 文件上傳類型限制

## 11. 性能優化

### 11.1 響應時間目標
- 簡單查詢：< 100ms
- 複雜查詢：< 500ms
- 批量操作：< 2000ms

### 11.2 分頁規範
```javascript
{
  page: 1,        // 當前頁碼
  limit: 20,      // 每頁數量 (最大 100)
  total: 1000,    // 總記錄數
  totalPages: 50  // 總頁數
}
```

### 11.3 快取策略
```http
# 快取控制頭
Cache-Control: private, max-age=3600
ETag: "123456"
Last-Modified: Wed, 13 Jan 2024 10:00:00 GMT
```

## 12. API 文檔

### 12.1 OpenAPI 規範
使用 OpenAPI 3.0 規範定義 API

### 12.2 文檔要求
- 所有端點必須文檔化
- 包含請求/響應示例
- 說明認證要求
- 列出可能的錯誤碼

### 12.3 範例文檔
```yaml
/api/v1/users/{id}:
  get:
    summary: 獲取用戶詳情
    description: 根據用戶 ID 獲取詳細信息
    tags:
      - Users
    parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          format: uuid
    responses:
      200:
        description: 成功獲取用戶信息
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/User'
      404:
        description: 用戶不存在
```

## 13. 版本升級策略

### 13.1 向後兼容原則
- 新增欄位不影響舊版本
- 不刪除必需欄位
- 不改變欄位類型
- 不改變端點路徑

### 13.2 棄用流程
1. 標記為棄用（Deprecated）
2. 提供遷移指南
3. 設定棄用時間表
4. 保持至少 6 個月過渡期

### 13.3 版本通知
```http
# 響應頭中的版本信息
X-API-Version: 1.0.0
X-API-Deprecation-Date: 2024-12-31
X-API-Sunset-Date: 2025-06-30
```

## 14. 測試規範

### 14.1 測試覆蓋
- 所有端點必須有測試
- 成功和失敗場景都要覆蓋
- 邊界條件測試
- 權限測試

### 14.2 測試類型
- 單元測試：業務邏輯
- 集成測試：API 端點
- 負載測試：性能驗證
- 安全測試：漏洞掃描

## 15. 監控與日誌

### 15.1 監控指標
- API 響應時間
- 錯誤率
- 請求量
- 並發數

### 15.2 日誌記錄
```json
{
  "timestamp": "2024-01-13T10:00:00Z",
  "level": "INFO",
  "method": "POST",
  "path": "/api/v1/users",
  "statusCode": 201,
  "responseTime": 45,
  "userId": "123",
  "requestId": "abc-def-ghi"
}
```

---

**文檔版本**: 1.0.0  
**最後更新**: 2024-01-13  
**維護者**: v3Tasks API 團隊