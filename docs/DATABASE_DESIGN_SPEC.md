# 資料庫設計規範文檔

## 1. 資料庫設計原則

### 1.1 設計理念
- **數據完整性**：確保數據的一致性和準確性
- **性能優化**：優化查詢性能和存儲效率
- **可擴展性**：支援未來功能擴展
- **類型安全**：充分利用 Prisma 的類型系統
- **多數據庫支援**：同時支援 PostgreSQL 和 SQL Server

### 1.2 核心原則

| 原則 | 說明 | 實作方式 |
|-----|------|----------|
| 單一職責 | 每個表只負責一個業務領域 | 按業務邏輯劃分表結構 |
| 正規化 | 消除數據冗餘 | 遵循第三正規化 |
| 性能考量 | 適度反正規化提升性能 | 策略性添加冗餘字段 |
| 軟刪除 | 保留歷史數據 | 使用 deletedAt 字段 |
| 審計追蹤 | 記錄數據變更 | createdAt/updatedAt 字段 |

## 2. 資料庫架構設計

### 2.1 支援的數據庫系統

```prisma
// 主要資料庫：PostgreSQL（推薦）
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// 備選資料庫：SQL Server
datasource db {
  provider = "sqlserver"
  url      = env("DATABASE_URL")
}
```

### 2.2 資料庫連接配置

```typescript
// PostgreSQL 連接字符串
DATABASE_URL="postgresql://username:password@localhost:5432/v3tasks?schema=public"

// SQL Server 連接字符串  
DATABASE_URL="sqlserver://localhost:1433;database=v3tasks;user=sa;password=your_password;encrypt=true"
```

## 3. 核心資料模型設計

### 3.1 用戶系統（User System）

```prisma
model User {
  id          String   @id @default(uuid())
  email       String   @unique
  password    String
  name        String
  avatar      String?
  role        UserRole @default(MEMBER)
  isActive    Boolean  @default(true)
  settings    Json?    @db.Json // 用戶設置
  
  // 審計字段
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?
  
  // 關聯關係
  ownedProjects     Project[]
  assignedTasks     Task[]    @relation("AssignedTasks")
  createdTasks      Task[]    @relation("CreatedTasks")
  projectMembers    ProjectMember[]
  comments          Comment[]
  createdViews      View[]
  
  @@map("users")
}

enum UserRole {
  ADMIN
  MANAGER  
  MEMBER
  VIEWER
}
```

#### 設計說明：
- **UUID 主鍵**：使用 UUID 避免 ID 衝突，提高安全性
- **軟刪除**：使用 `deletedAt` 實現軟刪除
- **JSON 設置**：使用 JSON 字段存儲靈活的用戶設置
- **角色權限**：使用枚舉定義用戶角色層次

### 3.2 項目管理（Project Management）

```prisma
model Project {
  id          String        @id @default(uuid())
  name        String
  description String?
  code        String        @unique // 項目代號，如 "PROJ001"
  icon        String?       // 項目圖標
  color       String?       // 項目主題色
  status      ProjectStatus @default(ACTIVE)
  settings    Json?         @db.Json // 項目設置
  
  // 外鍵關聯
  ownerId     String
  owner       User          @relation(fields: [ownerId], references: [id])
  
  // 審計字段
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?
  
  // 關聯關係
  members     ProjectMember[]
  tasks       Task[]
  customFields CustomField[]
  views       View[]
  
  @@map("projects")
}

model ProjectMember {
  id        String   @id @default(uuid())
  role      UserRole @default(MEMBER)
  
  // 外鍵關聯
  projectId String
  project   Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  // 審計字段
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@unique([projectId, userId])
  @@map("project_members")
}

enum ProjectStatus {
  ACTIVE
  ARCHIVED
  ON_HOLD
}
```

#### 設計說明：
- **項目代號**：使用唯一的項目代號便於引用
- **級聯刪除**：項目成員關聯使用級聯刪除
- **複合唯一索引**：確保用戶在項目中的唯一性

### 3.3 任務管理（Task Management）

```prisma
model Task {
  id            String     @id @default(uuid())
  title         String
  description   String?
  code          String     @unique // 任務編號，如 "PROJ001-123"
  priority      Priority   @default(MEDIUM)
  status        TaskStatus @default(TODO)
  
  // 時間管理
  estimatedHours Float?
  actualHours    Float?     @default(0)
  progress       Int        @default(0) // 0-100
  dueDate        DateTime?
  startDate      DateTime?
  completedAt    DateTime?
  
  // 層次結構
  parentId      String?
  parent        Task?      @relation("TaskHierarchy", fields: [parentId], references: [id])
  subtasks      Task[]     @relation("TaskHierarchy")
  
  // 外鍵關聯
  projectId     String
  project       Project    @relation(fields: [projectId], references: [id], onDelete: Cascade)
  creatorId     String
  creator       User       @relation("CreatedTasks", fields: [creatorId], references: [id])
  assigneeId    String?
  assignee      User?      @relation("AssignedTasks", fields: [assigneeId], references: [id])
  
  // 審計字段
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt
  deletedAt     DateTime?
  
  // 關聯關係
  comments           Comment[]
  customFieldValues  CustomFieldValue[]
  attachments        Attachment[]
  dependencies       TaskDependency[] @relation("DependentTask")
  dependents         TaskDependency[] @relation("DependsOnTask")
  
  @@map("tasks")
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  IN_REVIEW
  DONE
  CANCELLED
}
```

#### 設計說明：
- **任務層次**：支援父子任務關係
- **時間跟蹤**：記錄估時、實際工時和進度
- **狀態機**：明確的任務狀態流轉

### 3.4 任務依賴（Task Dependencies）

```prisma
model TaskDependency {
  id              String @id @default(uuid())
  
  dependentTaskId String
  dependentTask   Task   @relation("DependentTask", fields: [dependentTaskId], references: [id], onDelete: Cascade)
  
  dependsOnTaskId String
  dependsOnTask   Task   @relation("DependsOnTask", fields: [dependsOnTaskId], references: [id], onDelete: Cascade)
  
  createdAt       DateTime @default(now())
  
  @@unique([dependentTaskId, dependsOnTaskId])
  @@map("task_dependencies")
}
```

### 3.5 自定義字段（Custom Fields）

```prisma
model CustomField {
  id          String            @id @default(uuid())
  name        String            // 字段名稱（系統用）
  label       String            // 字段標籤（顯示用）
  type        CustomFieldType
  isRequired  Boolean           @default(false)
  options     Json?             @db.Json // SELECT/MULTI_SELECT 選項
  position    Int               @default(0)
  
  // 外鍵關聯
  projectId   String
  project     Project           @relation(fields: [projectId], references: [id], onDelete: Cascade)
  
  // 審計字段
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt
  
  // 關聯關係
  values      CustomFieldValue[]
  
  @@unique([projectId, name])
  @@map("custom_fields")
}

model CustomFieldValue {
  id            String      @id @default(uuid())
  value         Json        @db.Json // 支援各種數據類型
  
  // 外鍵關聯
  customFieldId String
  customField   CustomField @relation(fields: [customFieldId], references: [id], onDelete: Cascade)
  taskId        String
  task          Task        @relation(fields: [taskId], references: [id], onDelete: Cascade)
  
  // 審計字段
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  
  @@unique([customFieldId, taskId])
  @@map("custom_field_values")
}

enum CustomFieldType {
  TEXT
  NUMBER
  DATE
  BOOLEAN
  SELECT
  MULTI_SELECT
  USER
}
```

#### 設計說明：
- **靈活性**：支援多種字段類型
- **JSON 存儲**：使用 JSON 存儲選項和值
- **項目級別**：自定義字段屬於特定項目

### 3.6 評論系統（Comments）

```prisma
model Comment {
  id        String   @id @default(uuid())
  content   String
  
  // 外鍵關聯
  taskId    String
  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  authorId  String
  author    User     @relation(fields: [authorId], references: [id])
  
  // 審計字段
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
  
  @@map("comments")
}
```

### 3.7 視圖系統（Views）

```prisma
model View {
  id        String    @id @default(uuid())
  name      String
  type      ViewType  @default(LIST)
  isDefault Boolean   @default(false)
  isPublic  Boolean   @default(false)
  config    Json?     @db.Json // 視圖配置
  columns   Json?     @db.Json // 列配置
  position  Int       @default(0)
  
  // 外鍵關聯
  projectId String
  project   Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  creatorId String
  creator   User      @relation(fields: [creatorId], references: [id])
  
  // 審計字段
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?
  
  @@map("views")
}

enum ViewType {
  LIST
  BOARD
  CALENDAR
  GANTT
}
```

### 3.8 附件系統（Attachments）

```prisma
model Attachment {
  id        String   @id @default(uuid())
  filename  String   // 原始檔名
  mimeType  String   // MIME 類型
  size      BigInt   // 檔案大小（字節）
  url       String   // 檔案 URL
  
  // 外鍵關聯
  taskId    String
  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  
  // 審計字段
  createdAt DateTime @default(now())
  
  @@map("attachments")
}
```

## 4. 索引設計規範

### 4.1 主要索引

```sql
-- 用戶相關索引
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_deleted_at ON users(deleted_at);

-- 項目相關索引
CREATE INDEX idx_projects_owner_id ON projects(owner_id);
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_projects_code ON projects(code);

-- 任務相關索引
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_parent_id ON tasks(parent_id);

-- 複合索引
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX idx_tasks_assignee_status ON tasks(assignee_id, status);
```

### 4.2 性能優化索引

```sql
-- 查詢優化索引
CREATE INDEX idx_project_members_user_project ON project_members(user_id, project_id);
CREATE INDEX idx_custom_field_values_task ON custom_field_values(task_id);
CREATE INDEX idx_comments_task_created ON comments(task_id, created_at DESC);
```

## 5. 數據完整性約束

### 5.1 外鍵約束

```prisma
// 級聯刪除規則
model ProjectMember {
  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
}

// 限制刪除規則  
model Task {
  creator  User @relation("CreatedTasks", fields: [creatorId], references: [id], onDelete: Restrict)
  assignee User @relation("AssignedTasks", fields: [assigneeId], references: [id], onDelete: SetNull)
}
```

### 5.2 檢查約束

```sql
-- 進度值檢查
ALTER TABLE tasks ADD CONSTRAINT chk_progress 
CHECK (progress >= 0 AND progress <= 100);

-- 工時檢查
ALTER TABLE tasks ADD CONSTRAINT chk_hours 
CHECK (estimated_hours >= 0 AND actual_hours >= 0);

-- 狀態一致性檢查
ALTER TABLE tasks ADD CONSTRAINT chk_completed_status
CHECK (
  (status = 'DONE' AND completed_at IS NOT NULL) OR
  (status != 'DONE' AND completed_at IS NULL)
);
```

## 6. 軟刪除實現

### 6.1 Prisma 中間件

```typescript
// 軟刪除中間件實現
export const softDeleteMiddleware: Prisma.Middleware = async (params, next) => {
  const modelsWithSoftDelete = ['User', 'Project', 'Task', 'Comment', 'View'];
  
  if (modelsWithSoftDelete.includes(params.model || '')) {
    if (params.action === 'delete') {
      // 將 delete 轉換為 update
      params.action = 'update';
      params.args.data = { deletedAt: new Date() };
    }
    
    if (params.action === 'deleteMany') {
      // 將 deleteMany 轉換為 updateMany
      params.action = 'updateMany';
      params.args.data = { deletedAt: new Date() };
    }
  }
  
  return next(params);
};
```

### 6.2 查詢過濾

```typescript
// 自動過濾已刪除記錄
export const excludeDeletedMiddleware: Prisma.Middleware = async (params, next) => {
  const modelsWithSoftDelete = ['User', 'Project', 'Task', 'Comment', 'View'];
  
  if (modelsWithSoftDelete.includes(params.model || '')) {
    if (params.action === 'findMany' || params.action === 'findFirst') {
      params.args.where = {
        ...params.args.where,
        deletedAt: null,
      };
    }
  }
  
  return next(params);
};
```

## 7. 數據遷移規範

### 7.1 遷移命名規範

```bash
# 格式：YYYYMMDD_HHMMSS_description
20240113_120000_create_users_table
20240113_120100_add_soft_delete_to_tasks
20240113_120200_create_project_members_index
```

### 7.2 遷移最佳實踐

```sql
-- ✅ 正確的遷移示例
BEGIN;

-- 添加新列（可為空）
ALTER TABLE tasks ADD COLUMN estimated_hours DECIMAL(10,2);

-- 創建索引（並行）
CREATE INDEX CONCURRENTLY idx_tasks_estimated_hours ON tasks(estimated_hours);

-- 更新數據
UPDATE tasks SET estimated_hours = 0 WHERE estimated_hours IS NULL;

-- 添加非空約束
ALTER TABLE tasks ALTER COLUMN estimated_hours SET NOT NULL;

COMMIT;
```

## 8. 備份與恢復策略

### 8.1 備份策略

```yaml
# 備份計劃
Daily Backup:
  - 時間: 每日 02:00 AM
  - 類型: 完整備份
  - 保留: 7 天

Weekly Backup:
  - 時間: 每週日 01:00 AM  
  - 類型: 完整備份
  - 保留: 4 週

Monthly Backup:
  - 時間: 每月 1 日 00:00 AM
  - 類型: 完整備份
  - 保留: 12 個月
```

### 8.2 恢復程序

```bash
# PostgreSQL 恢復
pg_restore --verbose --clean --no-acl --no-owner \
  -h localhost -U username -d v3tasks backup_file.dump

# SQL Server 恢復  
sqlcmd -S localhost -d master \
  -Q "RESTORE DATABASE v3tasks FROM DISK = 'C:\backup\v3tasks.bak'"
```

## 9. 監控與維護

### 9.1 性能監控指標

```sql
-- 查詢性能監控
SELECT 
    schemaname,
    tablename,
    seq_scan,
    seq_tup_read,
    idx_scan,
    idx_tup_fetch
FROM pg_stat_user_tables;

-- 索引使用率
SELECT 
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes;
```

### 9.2 維護計劃

```yaml
每日維護:
  - 檢查錯誤日誌
  - 監控查詢性能
  - 檢查磁碟空間

每週維護:
  - 更新表統計信息
  - 重建碎片化索引
  - 檢查慢查詢日誌

每月維護:
  - 完整數據庫檢查
  - 清理過期日誌
  - 性能調優評估
```

## 10. 數據安全規範

### 10.1 敏感數據處理

```typescript
// 密碼加密
export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 10);
};

// 敏感字段排除
export const excludePassword = (user: User) => {
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
};
```

### 10.2 數據訪問控制

```sql
-- 創建只讀用戶
CREATE USER readonly_user WITH PASSWORD 'secure_password';
GRANT CONNECT ON DATABASE v3tasks TO readonly_user;
GRANT USAGE ON SCHEMA public TO readonly_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;

-- 創建應用用戶
CREATE USER app_user WITH PASSWORD 'app_password';
GRANT CONNECT ON DATABASE v3tasks TO app_user;
GRANT USAGE, CREATE ON SCHEMA public TO app_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO app_user;
```

## 11. 測試數據管理

### 11.1 種子數據

```typescript
// 測試環境種子數據
export const seedTestData = async () => {
  // 創建測試用戶
  const testUsers = await createTestUsers();
  
  // 創建測試項目
  const testProject = await createTestProject(testUsers[0].id);
  
  // 創建測試任務
  await createTestTasks(testProject.id, testUsers);
};
```

### 11.2 數據清理

```typescript
// 測試後清理
export const cleanupTestData = async () => {
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.customFieldValue.deleteMany();
  await prisma.customField.deleteMany();
  await prisma.taskDependency.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
};
```

---

**文檔版本**: 1.0.0  
**最後更新**: 2024-01-13  
**維護者**: v3Tasks 數據庫團隊