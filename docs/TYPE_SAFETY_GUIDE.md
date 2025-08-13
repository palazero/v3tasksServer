# TypeScript 類型安全指導

本項目已配置嚴格的 TypeScript 類型檢查，禁用 `any` 類型以確保代碼質量和類型安全。

## 🚫 禁止使用的類型

### 1. 明確禁止 `any`
```typescript
// ❌ 錯誤
function badFunction(data: any) {
  return data.something;
}

// ✅ 正確
function goodFunction(data: Record<string, unknown>) {
  if (typeof data === 'object' && data !== null && 'something' in data) {
    return data.something;
  }
}
```

## ✅ 推薦的類型替代方案

### 1. 使用 `unknown` 代替 `any`
```typescript
// ✅ 用於未知類型，需要類型檢查
function handleUnknown(value: unknown) {
  if (typeof value === 'string') {
    return value.toUpperCase();
  }
  if (typeof value === 'number') {
    return value.toFixed(2);
  }
}
```

### 2. 使用 `Record<string, unknown>` 代替對象 `any`
```typescript
// ✅ 用於對象類型
interface ApiResponse {
  data: Record<string, unknown>;
  status: number;
}
```

### 3. 使用聯合類型
```typescript
// ✅ 明確的聯合類型
type Status = 'pending' | 'completed' | 'failed';
type ID = string | number;
```

### 4. 使用泛型
```typescript
// ✅ 泛型函數
function processData<T>(data: T): T {
  // 處理邏輯
  return data;
}
```

## 📝 類型定義最佳實踐

### 1. 定義明確的接口
```typescript
// ✅ 明確的接口定義
interface User {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  role: UserRole;
}

interface CreateUserDto {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}
```

### 2. 使用類型守衛
```typescript
// ✅ 類型守衛函數
function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isUser(obj: unknown): obj is User {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'email' in obj &&
    'name' in obj
  );
}
```

### 3. 錯誤處理的類型安全
```typescript
// ✅ 安全的錯誤處理
try {
  await someOperation();
} catch (error: unknown) {
  if (error instanceof Error) {
    logger.error('Operation failed:', error.message);
  } else {
    logger.error('Unknown error:', String(error));
  }
}
```

## 🔧 Prisma 相關類型處理

### 1. Repository 模式
```typescript
// ✅ 使用 Prisma 生成的類型
export class UserRepository extends BaseRepository<User, UserCreateInput, UserUpdateInput> {
  protected model = prisma.user;
  
  async findByEmail(email: string): Promise<User | null> {
    return this.model.findUnique({ where: { email } });
  }
}
```

### 2. 有限的 `any` 使用
```typescript
// ✅ 僅在必要時使用 any（需要 ESLint 禁用註釋）
export abstract class BaseRepository<T, TCreateInput, TUpdateInput> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected abstract model: any; // Prisma delegate 類型過於複雜
}
```

## 📋 驗證和中間件

### 1. Zod 驗證器
```typescript
// ✅ 使用 Zod 進行運行時驗證
export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(2).max(100),
  }),
});

export type CreateUserDto = z.infer<typeof createUserSchema>['body'];
```

### 2. 驗證中間件
```typescript
// ✅ 類型安全的驗證中間件
export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      }) as ParsedRequest;
      
      // 安全的類型轉換
      if (result.body) req.body = result.body;
      if (result.query) req.query = result.query as ParsedQs;
      if (result.params) req.params = result.params as ParamsDictionary;
      
      next();
    } catch (error: unknown) {
      // 處理錯誤
    }
  };
};
```

## ⚙️ TypeScript 配置

### 1. 嚴格模式配置
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "noImplicitReturns": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  }
}
```

### 2. ESLint 規則
```javascript
{
  "rules": {
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-unused-vars": ["error", { 
      "argsIgnorePattern": "^_",
      "varsIgnorePattern": "^_"
    }]
  }
}
```

## 🔍 調試和開發技巧

### 1. 使用類型斷言時要謹慎
```typescript
// ⚠️ 謹慎使用類型斷言
const data = response.data as User; // 只在確定類型時使用

// ✅ 更安全的方式
if (isUser(response.data)) {
  const data = response.data; // TypeScript 知道這是 User 類型
}
```

### 2. 漸進式類型改進
```typescript
// 📝 TODO: 改進此處的類型定義
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function legacyFunction(data: any) {
  // 暫時使用 any，後續改進
}
```

## 📚 參考資源

- [TypeScript 官方文檔](https://www.typescriptlang.org/docs/)
- [TypeScript ESLint 規則](https://typescript-eslint.io/rules/)
- [Prisma 類型安全](https://www.prisma.io/docs/concepts/components/prisma-client/type-safety)
- [Zod 驗證庫](https://zod.dev/)

## 🎯 總結

通過嚴格的類型檢查和禁用 `any` 類型，我們確保了：

1. **編譯時錯誤檢測**：在開發階段就能發現潛在問題
2. **更好的智能提示**：IDE 能提供準確的代碼補全和錯誤提示
3. **代碼重構安全性**：修改類型定義時能自動檢測影響範圍
4. **團隊協作一致性**：統一的類型規範提高代碼可讀性
5. **運行時錯誤減少**：類型檢查減少運行時的類型相關錯誤

記住：**類型安全是代碼質量的重要保證**，投入時間進行正確的類型定義能在長期開發中節省大量調試時間。