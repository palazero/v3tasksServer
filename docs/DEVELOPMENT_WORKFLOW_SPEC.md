# 開發流程規範文檔

## 1. 開發流程概述

### 1.1 開發週期
- **版本週期**：2週一個迭代
- **發布頻率**：每個迭代末發布一個版本
- **熱修復**：嚴重問題24小時內發布熱修復

### 1.2 開發模式
採用 **GitFlow** 工作流程，結合敏捷開發實踐

```
main ────────────────────●────────────────────●──────
     ╲                 ╱                    ╱
      release/v1.1 ────●                    ╱
                      ╱ ╲                  ╱
develop ──●──────────●───●──────────────────●────────
          ╲         ╱     ╲               ╱
           feature/xxx      hotfix/urgent-fix
```

## 2. 分支管理規範

### 2.1 分支類型與命名

| 分支類型 | 命名規範 | 用途 | 生命週期 |
|---------|----------|------|----------|
| main | `main` | 生產環境代碼 | 永久 |
| develop | `develop` | 開發環境代碼 | 永久 |
| feature | `feature/{issue-id}-{description}` | 功能開發 | 臨時 |
| bugfix | `bugfix/{issue-id}-{description}` | Bug 修復 | 臨時 |
| release | `release/v{major}.{minor}` | 發布準備 | 臨時 |
| hotfix | `hotfix/v{major}.{minor}.{patch}` | 緊急修復 | 臨時 |

### 2.2 分支創建與合併規則

#### Feature 分支
```bash
# 創建 feature 分支
git checkout develop
git pull origin develop
git checkout -b feature/123-add-user-authentication

# 開發完成後合併
git checkout develop
git pull origin develop
git merge --no-ff feature/123-add-user-authentication
git branch -d feature/123-add-user-authentication
git push origin develop
```

#### Release 分支
```bash
# 創建 release 分支
git checkout develop
git checkout -b release/v1.2

# 完成測試後合併到 main 和 develop
git checkout main
git merge --no-ff release/v1.2
git tag -a v1.2.0 -m "Release version 1.2.0"

git checkout develop  
git merge --no-ff release/v1.2
git branch -d release/v1.2
```

## 3. 提交規範（Conventional Commits）

### 3.1 提交消息格式

```
<type>(<scope>): <subject>

<body>

<footer>
```

### 3.2 Type 類型規範

| Type | 說明 | 範例 |
|------|------|------|
| feat | 新功能 | `feat(auth): add JWT authentication` |
| fix | Bug 修復 | `fix(api): handle null pointer in user service` |
| docs | 文檔更新 | `docs(readme): update installation guide` |
| style | 代碼格式調整 | `style(auth): fix linting warnings` |
| refactor | 重構 | `refactor(db): simplify user query logic` |
| test | 測試相關 | `test(api): add unit tests for user controller` |
| chore | 構建/工具相關 | `chore(deps): update prisma to v5.0.0` |
| perf | 性能優化 | `perf(db): optimize task query with indexing` |
| ci | CI/CD 相關 | `ci(github): add automated testing workflow` |

### 3.3 Scope 範圍規範

| Scope | 說明 |
|-------|------|
| auth | 認證授權相關 |
| api | API 接口相關 |
| db | 資料庫相關 |
| ui | 使用者介面 |
| config | 配置相關 |
| docs | 文檔相關 |
| test | 測試相關 |
| build | 構建相關 |

### 3.4 提交消息範例

```bash
# ✅ 好的提交消息
feat(auth): implement JWT refresh token mechanism

- Add refresh token generation and validation
- Update authentication middleware to handle token refresh
- Add refresh endpoint to auth routes
- Update user model to store refresh token hash

Closes #123

# ✅ 另一個好例子
fix(api): resolve task status update validation error

The task status validation was incorrectly rejecting valid status 
transitions from IN_PROGRESS to DONE. Updated the validation logic
to allow this transition.

Fixes #456

# ❌ 不好的提交消息
update code
fix bug
add feature
```

## 4. 代碼審查規範

### 4.1 Pull Request 規範

#### PR 標題格式
```
[TYPE] Brief description of the change
```

#### PR 描述模板
```markdown
## 變更說明
<!-- 簡述本次變更的內容和目的 -->

## 變更類型
- [ ] Bug 修復 (fix)
- [ ] 新功能 (feature)
- [ ] 重構 (refactor)
- [ ] 文檔更新 (docs)
- [ ] 其他

## 測試確認
- [ ] 單元測試通過
- [ ] 集成測試通過
- [ ] 手動測試完成
- [ ] 性能測試完成（如適用）

## 檢查清單
- [ ] 代碼遵循項目編碼規範
- [ ] 添加了適當的註釋和文檔
- [ ] 沒有引入新的 ESLint 警告
- [ ] TypeScript 編譯無錯誤
- [ ] 沒有使用 `any` 類型（除非必要且已註釋）

## 相關 Issue
<!-- 關聯的 Issue 編號，如：Closes #123 -->

## 截圖或影片
<!-- 如果是 UI 變更，請提供截圖或影片 -->

## 其他說明
<!-- 任何額外的說明或注意事項 -->
```

### 4.2 審查檢查清單

#### 4.2.1 代碼質量檢查
- [ ] **類型安全**：無 `any` 類型使用（除非必要且有註釋）
- [ ] **錯誤處理**：適當的錯誤處理和異常捕獲
- [ ] **性能考量**：無明顯的性能問題
- [ ] **安全性**：無安全漏洞或敏感信息洩露
- [ ] **代碼重複**：遵循 DRY 原則
- [ ] **命名規範**：變量、函數、類名遵循項目規範

#### 4.2.2 架構與設計檢查
- [ ] **分層架構**：代碼放在正確的層級
- [ ] **依賴關係**：避免循環依賴
- [ ] **接口設計**：API 設計符合 RESTful 規範
- [ ] **資料庫設計**：符合正規化要求

#### 4.2.3 測試檢查
- [ ] **測試覆蓋**：關鍵邏輯有單元測試
- [ ] **測試質量**：測試案例覆蓋正常和異常情況
- [ ] **集成測試**：API 端點有集成測試

### 4.3 審查流程

```mermaid
flowchart TD
    A[開發者創建 PR] --> B[自動檢查]
    B --> C{檢查通過?}
    C -->|No| D[修復問題]
    D --> A
    C -->|Yes| E[分配審查者]
    E --> F[代碼審查]
    F --> G{審查通過?}
    G -->|需要修改| H[請求修改]
    H --> I[開發者修改]
    I --> F
    G -->|通過| J[合併到目標分支]
```

## 5. 開發環境設置

### 5.1 必要工具安裝

```bash
# Node.js (版本 18+)
nvm install 18
nvm use 18

# 包管理器
npm install -g npm@latest

# 開發工具
npm install -g @prisma/cli
npm install -g typescript
npm install -g nodemon
```

### 5.2 項目設置

```bash
# 克隆項目
git clone <repository-url>
cd v3tasksServer

# 安裝依賴
npm install

# 設置環境變量
cp .env.example .env
# 編輯 .env 文件設置數據庫連接等

# 生成 Prisma Client
npx prisma generate

# 運行數據庫遷移
npx prisma migrate dev

# 填充種子數據
npx prisma db seed

# 啟動開發服務器
npm run dev
```

### 5.3 IDE 配置

#### VS Code 推薦設置
```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "typescript.preferences.importModuleSpecifier": "relative",
  "typescript.suggest.autoImports": true
}
```

#### 推薦擴展
- TypeScript Importer
- Prisma
- ESLint
- Prettier
- GitLens
- REST Client

## 6. 測試策略

### 6.1 測試分層

```
E2E 測試 (10%)          ←─ 完整業務流程測試
    ↑
集成測試 (20%)          ←─ API 端點測試
    ↑  
單元測試 (70%)          ←─ 函數/類測試
```

### 6.2 測試命名規範

```typescript
// 測試文件命名：{filename}.test.ts 或 {filename}.spec.ts
// 用戶服務測試：user.service.test.ts
// API 控制器測試：user.controller.spec.ts

// 測試描述格式
describe('UserService', () => {
  describe('createUser', () => {
    it('should create user with valid data', async () => {
      // 測試實現
    });
    
    it('should throw error when email already exists', async () => {
      // 測試實現
    });
    
    it('should hash password before saving', async () => {
      // 測試實現
    });
  });
});
```

### 6.3 測試執行

```bash
# 運行所有測試
npm run test

# 運行監視模式
npm run test:watch

# 運行覆蓋率報告
npm run test:coverage

# 運行特定測試文件
npm run test -- user.service.test.ts

# 運行集成測試
npm run test:integration

# 運行 E2E 測試
npm run test:e2e
```

## 7. 持續集成/持續部署 (CI/CD)

### 7.1 GitHub Actions 工作流

```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: v3tasks_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Generate Prisma Client
      run: npx prisma generate
    
    - name: Run migrations
      run: npx prisma migrate deploy
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/v3tasks_test
    
    - name: Run lint
      run: npm run lint
    
    - name: Run type check
      run: npm run build
    
    - name: Run tests
      run: npm run test:coverage
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/v3tasks_test
    
    - name: Upload coverage to Codecov
      uses: codecov/codecov-action@v3
```

### 7.2 部署流程

```mermaid
flowchart LR
    A[代碼提交] --> B[自動測試]
    B --> C{測試通過?}
    C -->|No| D[通知開發者]
    C -->|Yes| E[構建應用]
    E --> F[部署到 Staging]
    F --> G[自動化測試]
    G --> H{測試通過?}
    H -->|No| I[回滾]
    H -->|Yes| J[部署到 Production]
```

## 8. 版本管理

### 8.1 語義化版本控制

採用 [Semantic Versioning](https://semver.org/) 規範：

```
版本格式：MAJOR.MINOR.PATCH

MAJOR：不兼容的 API 變更
MINOR：向下兼容的功能新增
PATCH：向下兼容的 Bug 修復
```

### 8.2 版本發布流程

```bash
# 1. 創建 release 分支
git checkout develop
git checkout -b release/v1.3

# 2. 更新版本號
npm version minor  # 或 major, patch

# 3. 更新 CHANGELOG
# 手動更新 CHANGELOG.md

# 4. 提交變更
git add .
git commit -m "chore(release): prepare v1.3.0"

# 5. 合併到 main
git checkout main
git merge --no-ff release/v1.3

# 6. 創建標籤
git tag -a v1.3.0 -m "Release v1.3.0"

# 7. 合併回 develop
git checkout develop
git merge --no-ff release/v1.3

# 8. 推送所有變更
git push origin main develop --tags

# 9. 刪除 release 分支
git branch -d release/v1.3
```

### 8.3 變更日誌維護

```markdown
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- New feature description

### Changed
- Changed feature description

### Deprecated
- Deprecated feature description

### Removed
- Removed feature description

### Fixed
- Bug fix description

### Security
- Security fix description

## [1.3.0] - 2024-01-13

### Added
- JWT refresh token mechanism
- Custom field support for projects
- Task dependency management

### Fixed
- Task status validation error
- Memory leak in task queries

## [1.2.0] - 2024-01-01

### Added
- User role management
- Project member permissions
- Soft delete functionality
```

## 9. 錯誤處理與日誌

### 9.1 錯誤分類

```typescript
// 自定義錯誤類別
export enum ErrorCode {
  // 認證錯誤 (1000-1099)
  UNAUTHORIZED = 1001,
  TOKEN_EXPIRED = 1002,
  INVALID_TOKEN = 1003,
  
  // 權限錯誤 (1100-1199) 
  FORBIDDEN = 1101,
  INSUFFICIENT_PERMISSIONS = 1102,
  
  // 驗證錯誤 (1200-1299)
  VALIDATION_ERROR = 1201,
  INVALID_INPUT = 1202,
  MISSING_REQUIRED_FIELD = 1203,
  
  // 資源錯誤 (1300-1399)
  RESOURCE_NOT_FOUND = 1301,
  RESOURCE_ALREADY_EXISTS = 1302,
  RESOURCE_CONFLICT = 1303,
  
  // 系統錯誤 (1400-1499)
  INTERNAL_SERVER_ERROR = 1401,
  DATABASE_ERROR = 1402,
  EXTERNAL_SERVICE_ERROR = 1403,
}
```

### 9.2 日誌級別與格式

```typescript
// 日誌配置
export const loggerConfig = {
  level: process.env.LOG_LEVEL || 'info',
  format: {
    timestamp: 'YYYY-MM-DD HH:mm:ss',
    level: 'uppercase',
    message: 'string',
    metadata: 'json'
  }
};

// 日誌使用示例
logger.info('User created successfully', {
  userId: user.id,
  email: user.email,
  requestId: req.id
});

logger.error('Database connection failed', {
  error: error.message,
  stack: error.stack,
  timestamp: new Date().toISOString()
});
```

## 10. 性能監控

### 10.1 監控指標

```typescript
// 性能監控指標
export interface PerformanceMetrics {
  // API 性能
  responseTime: number;      // 響應時間（毫秒）
  throughput: number;        // 吞吐量（請求/秒）
  errorRate: number;         // 錯誤率（%）
  
  // 數據庫性能
  queryTime: number;         // 查詢時間（毫秒）
  connectionPool: number;    // 連接池使用率（%）
  slowQueries: number;       // 慢查詢數量
  
  // 系統性能
  cpuUsage: number;          // CPU 使用率（%）
  memoryUsage: number;       // 記憶體使用率（%）
  diskUsage: number;         // 磁碟使用率（%）
}
```

### 10.2 性能基準

| 指標 | 目標值 | 警告閾值 | 危險閾值 |
|------|--------|----------|----------|
| API 響應時間 | < 200ms | > 500ms | > 1s |
| 數據庫查詢時間 | < 100ms | > 300ms | > 1s |
| 錯誤率 | < 0.1% | > 1% | > 5% |
| CPU 使用率 | < 70% | > 80% | > 90% |
| 記憶體使用率 | < 80% | > 85% | > 95% |

## 11. 安全開發規範

### 11.1 安全檢查清單

- [ ] **認證安全**：使用強密碼政策和 JWT
- [ ] **授權控制**：實施細粒度權限控制
- [ ] **輸入驗證**：所有用戶輸入必須驗證
- [ ] **SQL 注入防護**：使用參數化查詢
- [ ] **XSS 防護**：輸出編碼和 CSP 設置
- [ ] **CSRF 防護**：使用 CSRF Token
- [ ] **敏感數據**：加密存儲，避免日誌洩露
- [ ] **HTTPS 強制**：所有通信使用 HTTPS
- [ ] **依賴安全**：定期更新依賴，掃描漏洞

### 11.2 安全測試

```bash
# 依賴漏洞掃描
npm audit

# 自動修復已知漏洞
npm audit fix

# 安全測試
npm run test:security
```

---

**文檔版本**: 1.0.0  
**最後更新**: 2024-01-13  
**維護者**: v3Tasks 開發團隊