# 部署與維運規範文檔

## 1. 部署環境概述

### 1.1 環境分類

| 環境 | 用途 | 配置 | 訪問權限 |
|------|------|------|----------|
| **Development** | 本地開發 | 開發者機器 | 開發團隊 |
| **Testing** | 自動化測試 | CI/CD 環境 | 自動化系統 |
| **Staging** | 預發布測試 | 類生產環境 | 開發&QA 團隊 |
| **Production** | 正式服務 | 高可用配置 | 運維團隊 |

### 1.2 環境隔離策略

```mermaid
graph TB
    A[開發環境] --> B[測試環境]
    B --> C[預發環境]
    C --> D[生產環境]
    
    subgraph "資源隔離"
    E[獨立資料庫]
    F[獨立網路]
    G[獨立密鑰]
    end
```

## 2. 容器化部署

### 2.1 Docker 配置

#### 2.1.1 Dockerfile

```dockerfile
# 多階段構建 Dockerfile
FROM node:18-alpine AS builder

WORKDIR /app

# 複製 package files
COPY package*.json ./
COPY prisma ./prisma/

# 安裝依賴
RUN npm ci --only=production && npm cache clean --force

# 生成 Prisma Client
RUN npx prisma generate

# 複製源代碼並構建
COPY . .
RUN npm run build

# 生產階段
FROM node:18-alpine AS production

# 創建非 root 用戶
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

WORKDIR /app

# 複製依賴和構建結果
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./

# 安全設置
RUN chmod -R 755 /app

USER nodejs

EXPOSE 3000

# 健康檢查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node dist/health-check.js

CMD ["node", "dist/server.js"]
```

#### 2.1.2 Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: 
      context: .
      dockerfile: Dockerfile
      target: production
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - JWT_SECRET=${JWT_SECRET}
      - PORT=3000
    depends_on:
      - postgres
      - redis
    restart: unless-stopped
    networks:
      - app-network

  postgres:
    image: postgres:14-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backups:/backups
    restart: unless-stopped
    networks:
      - app-network

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: unless-stopped
    networks:
      - app-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/ssl
    depends_on:
      - app
    restart: unless-stopped
    networks:
      - app-network

volumes:
  postgres_data:
  redis_data:

networks:
  app-network:
    driver: bridge
```

### 2.2 環境變量管理

#### 2.2.1 環境配置檔案

```bash
# .env.production
NODE_ENV=production
PORT=3000

# 資料庫配置
DATABASE_URL=postgresql://username:password@postgres:5432/v3tasks
REDIS_URL=redis://redis:6379

# 認證配置
JWT_SECRET=your-super-secure-jwt-secret-key-here
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_SECRET=your-refresh-token-secret
REFRESH_TOKEN_EXPIRES_IN=7d

# 應用配置
API_BASE_URL=https://api.v3tasks.com
FRONTEND_URL=https://app.v3tasks.com
CORS_ORIGINS=https://app.v3tasks.com,https://v3tasks.com

# 日誌配置
LOG_LEVEL=info
LOG_FORMAT=json

# 安全配置
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# 檔案上傳
UPLOAD_MAX_FILE_SIZE=10485760
UPLOAD_ALLOWED_TYPES=image/jpeg,image/png,application/pdf

# 監控配置
SENTRY_DSN=https://your-sentry-dsn
HEALTH_CHECK_TIMEOUT=5000
```

#### 2.2.2 機密管理

```yaml
# Kubernetes Secrets
apiVersion: v1
kind: Secret
metadata:
  name: v3tasks-secrets
type: Opaque
data:
  database-url: <base64-encoded-database-url>
  jwt-secret: <base64-encoded-jwt-secret>
  refresh-token-secret: <base64-encoded-refresh-secret>
```

## 3. Kubernetes 部署

### 3.1 Deployment 配置

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: v3tasks-api
  labels:
    app: v3tasks-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: v3tasks-api
  template:
    metadata:
      labels:
        app: v3tasks-api
    spec:
      containers:
      - name: api
        image: v3tasks/api:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: v3tasks-secrets
              key: database-url
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: v3tasks-secrets
              key: jwt-secret
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
```

### 3.2 Service 配置

```yaml
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: v3tasks-api-service
spec:
  selector:
    app: v3tasks-api
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: ClusterIP
```

### 3.3 Ingress 配置

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: v3tasks-ingress
  annotations:
    kubernetes.io/ingress.class: "nginx"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  tls:
  - hosts:
    - api.v3tasks.com
    secretName: v3tasks-tls
  rules:
  - host: api.v3tasks.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: v3tasks-api-service
            port:
              number: 80
```

## 4. CI/CD 管道

### 4.1 GitHub Actions 工作流

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [ main ]
    tags: [ 'v*' ]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    outputs:
      image-digest: ${{ steps.build.outputs.digest }}
    steps:
    - name: Checkout code
      uses: actions/checkout@v3

    - name: Set up Docker Buildx
      uses: docker/setup-buildx-action@v2

    - name: Log in to Container Registry
      uses: docker/login-action@v2
      with:
        registry: ${{ env.REGISTRY }}
        username: ${{ github.actor }}
        password: ${{ secrets.GITHUB_TOKEN }}

    - name: Extract metadata
      id: meta
      uses: docker/metadata-action@v4
      with:
        images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
        tags: |
          type=ref,event=branch
          type=ref,event=pr
          type=semver,pattern={{version}}
          type=semver,pattern={{major}}.{{minor}}

    - name: Build and push Docker image
      id: build
      uses: docker/build-push-action@v4
      with:
        context: .
        platforms: linux/amd64,linux/arm64
        push: true
        tags: ${{ steps.meta.outputs.tags }}
        labels: ${{ steps.meta.outputs.labels }}
        cache-from: type=gha
        cache-to: type=gha,mode=max

  deploy-staging:
    needs: build-and-push
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    environment: staging
    steps:
    - name: Deploy to staging
      run: |
        echo "Deploying to staging environment"
        # 部署到 staging 環境的命令

  deploy-production:
    needs: [build-and-push, deploy-staging]
    runs-on: ubuntu-latest
    if: startsWith(github.ref, 'refs/tags/v')
    environment: production
    steps:
    - name: Deploy to production
      run: |
        echo "Deploying to production environment"
        # 部署到生產環境的命令
```

### 4.2 部署腳本

```bash
#!/bin/bash
# scripts/deploy.sh

set -euo pipefail

# 配置變量
ENVIRONMENT=${1:-production}
VERSION=${2:-latest}
NAMESPACE="v3tasks-${ENVIRONMENT}"

echo "🚀 Deploying v3Tasks API to ${ENVIRONMENT}"
echo "📦 Version: ${VERSION}"
echo "🌐 Namespace: ${NAMESPACE}"

# 檢查 kubectl 連接
if ! kubectl cluster-info > /dev/null 2>&1; then
    echo "❌ kubectl is not configured or cluster is not reachable"
    exit 1
fi

# 更新 deployment 鏡像
kubectl set image deployment/v3tasks-api api=v3tasks/api:${VERSION} -n ${NAMESPACE}

# 等待 rollout 完成
echo "⏳ Waiting for rollout to complete..."
kubectl rollout status deployment/v3tasks-api -n ${NAMESPACE} --timeout=300s

# 檢查部署狀態
READY_REPLICAS=$(kubectl get deployment v3tasks-api -n ${NAMESPACE} -o jsonpath='{.status.readyReplicas}')
DESIRED_REPLICAS=$(kubectl get deployment v3tasks-api -n ${NAMESPACE} -o jsonpath='{.spec.replicas}')

if [ "${READY_REPLICAS}" = "${DESIRED_REPLICAS}" ]; then
    echo "✅ Deployment successful!"
    echo "📊 Ready replicas: ${READY_REPLICAS}/${DESIRED_REPLICAS}"
else
    echo "❌ Deployment failed!"
    echo "📊 Ready replicas: ${READY_REPLICAS}/${DESIRED_REPLICAS}"
    kubectl describe deployment v3tasks-api -n ${NAMESPACE}
    exit 1
fi

# 執行健康檢查
echo "🏥 Running health checks..."
sleep 10

for i in {1..5}; do
    if curl -f -s "https://api-${ENVIRONMENT}.v3tasks.com/health" > /dev/null; then
        echo "✅ Health check passed"
        break
    else
        echo "⚠️  Health check attempt ${i} failed, retrying..."
        sleep 10
    fi
    
    if [ ${i} -eq 5 ]; then
        echo "❌ Health check failed after 5 attempts"
        exit 1
    fi
done

echo "🎉 Deployment completed successfully!"
```

## 5. 資料庫遷移與維護

### 5.1 遷移策略

```bash
#!/bin/bash
# scripts/migrate.sh

set -euo pipefail

ENVIRONMENT=${1:-production}
DATABASE_URL=${2}

echo "🗄️  Running database migration for ${ENVIRONMENT}"

# 備份資料庫
echo "📋 Creating database backup..."
pg_dump "${DATABASE_URL}" > "backup_$(date +%Y%m%d_%H%M%S).sql"

# 執行遷移
echo "🔄 Running Prisma migrations..."
npx prisma migrate deploy

# 驗證遷移
echo "✅ Verifying migration..."
npx prisma migrate status

echo "🎉 Database migration completed!"
```

### 5.2 資料庫備份策略

```yaml
# k8s/cronjob-backup.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: db-backup
spec:
  schedule: "0 2 * * *"  # 每天凌晨 2 點
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: postgres-backup
            image: postgres:14-alpine
            env:
            - name: PGPASSWORD
              valueFrom:
                secretKeyRef:
                  name: postgres-secret
                  key: password
            command:
            - /bin/sh
            - -c
            - |
              DATE=$(date +%Y%m%d_%H%M%S)
              pg_dump -h postgres-service -U postgres v3tasks > /backup/backup_${DATE}.sql
              find /backup -name "*.sql" -mtime +7 -delete
            volumeMounts:
            - name: backup-volume
              mountPath: /backup
          volumes:
          - name: backup-volume
            persistentVolumeClaim:
              claimName: backup-pvc
          restartPolicy: OnFailure
```

## 6. 監控與日誌

### 6.1 應用監控

#### 6.1.1 健康檢查端點

```typescript
// src/routes/health.ts
import { Router } from 'express';
import { prisma } from '../utils/prisma-client';

const router = Router();

// 基本健康檢查
router.get('/health', async (req, res) => {
  try {
    // 檢查資料庫連接
    await prisma.$queryRaw`SELECT 1`;
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV,
      version: process.env.npm_package_version,
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// 就緒檢查
router.get('/health/ready', async (req, res) => {
  try {
    // 更詳細的就緒檢查
    const checks = await Promise.all([
      checkDatabase(),
      checkRedis(),
      checkExternalServices(),
    ]);
    
    const allHealthy = checks.every(check => check.healthy);
    
    res.status(allHealthy ? 200 : 503).json({
      ready: allHealthy,
      checks,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      ready: false,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
```

#### 6.1.2 Prometheus 指標

```typescript
// src/middleware/metrics.ts
import prometheus from 'prom-client';

// 創建指標
export const httpDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

export const httpRequests = new prometheus.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

export const activeConnections = new prometheus.Gauge({
  name: 'http_active_connections',
  help: 'Number of active HTTP connections'
});

// 中間件
export const metricsMiddleware = (req, res, next) => {
  const start = Date.now();
  
  activeConnections.inc();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const labels = {
      method: req.method,
      route: req.route?.path || req.url,
      status_code: res.statusCode
    };
    
    httpDuration.observe(labels, duration);
    httpRequests.inc(labels);
    activeConnections.dec();
  });
  
  next();
};
```

### 6.2 日誌管理

#### 6.2.1 結構化日誌

```typescript
// src/utils/logger.ts
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'v3tasks-api',
    version: process.env.npm_package_version,
    environment: process.env.NODE_ENV
  },
  transports: [
    new winston.transports.File({ 
      filename: 'logs/error.log', 
      level: 'error' 
    }),
    new winston.transports.File({ 
      filename: 'logs/combined.log' 
    })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

export default logger;
```

#### 6.2.2 ELK Stack 配置

```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.5.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"
    volumes:
      - elasticsearch_data:/usr/share/elasticsearch/data

  logstash:
    image: docker.elastic.co/logstash/logstash:8.5.0
    ports:
      - "5044:5044"
    volumes:
      - ./logstash/pipeline:/usr/share/logstash/pipeline
    depends_on:
      - elasticsearch

  kibana:
    image: docker.elastic.co/kibana/kibana:8.5.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200
    depends_on:
      - elasticsearch

volumes:
  elasticsearch_data:
```

## 7. 安全配置

### 7.1 網路安全

```nginx
# nginx/nginx.conf
upstream app_servers {
    server app:3000;
}

server {
    listen 80;
    server_name api.v3tasks.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.v3tasks.com;

    ssl_certificate /etc/ssl/cert.pem;
    ssl_certificate_key /etc/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # 安全標頭
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    # 速率限制
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
    limit_req zone=api burst=20 nodelay;

    location / {
        proxy_pass http://app_servers;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 7.2 應用安全

```typescript
// src/middleware/security.ts
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';

// Helmet 配置
export const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
});

// 速率限制
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分鐘
  max: 100, // 每個 IP 限制 100 請求
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

// CORS 配置
export const corsConfig = cors({
  origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});
```

## 8. 災難恢復

### 8.1 備份策略

```bash
#!/bin/bash
# scripts/backup.sh

set -euo pipefail

BACKUP_DIR="/backups"
DATE=$(date +%Y%m%d_%H%M%S)
DATABASE_URL=${1}
S3_BUCKET=${2:-"v3tasks-backups"}

echo "🗄️  Starting backup process..."

# 創建資料庫備份
echo "📋 Creating database backup..."
pg_dump "${DATABASE_URL}" | gzip > "${BACKUP_DIR}/db_backup_${DATE}.sql.gz"

# 上傳到 S3
echo "☁️  Uploading to S3..."
aws s3 cp "${BACKUP_DIR}/db_backup_${DATE}.sql.gz" "s3://${S3_BUCKET}/database/"

# 清理本地舊備份（保留 7 天）
find "${BACKUP_DIR}" -name "*.sql.gz" -mtime +7 -delete

echo "✅ Backup completed: db_backup_${DATE}.sql.gz"
```

### 8.2 恢復程序

```bash
#!/bin/bash
# scripts/restore.sh

set -euo pipefail

BACKUP_FILE=${1}
DATABASE_URL=${2}
CONFIRM=${3:-false}

if [ "${CONFIRM}" != "yes" ]; then
    echo "⚠️  WARNING: This will overwrite the existing database!"
    echo "Usage: ./restore.sh <backup_file> <database_url> yes"
    exit 1
fi

echo "🔄 Starting database restore..."
echo "📁 Backup file: ${BACKUP_FILE}"

# 創建恢復前備份
echo "📋 Creating pre-restore backup..."
pg_dump "${DATABASE_URL}" > "pre_restore_$(date +%Y%m%d_%H%M%S).sql"

# 恢復資料庫
echo "🗄️  Restoring database..."
if [[ "${BACKUP_FILE}" == *.gz ]]; then
    gunzip -c "${BACKUP_FILE}" | psql "${DATABASE_URL}"
else
    psql "${DATABASE_URL}" < "${BACKUP_FILE}"
fi

# 執行遷移
echo "🔄 Running migrations..."
npx prisma migrate deploy

echo "✅ Database restore completed!"
```

## 9. 性能優化

### 9.1 應用優化

```typescript
// src/middleware/compression.ts
import compression from 'compression';

export const compressionMiddleware = compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  threshold: 1024,
  level: 6,
});

// src/middleware/cache.ts
import redis from 'redis';

const client = redis.createClient({
  url: process.env.REDIS_URL
});

export const cacheMiddleware = (ttl = 300) => {
  return async (req, res, next) => {
    if (req.method !== 'GET') {
      return next();
    }
    
    const key = `cache:${req.originalUrl}`;
    
    try {
      const cached = await client.get(key);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
      
      const originalSend = res.json;
      res.json = function(data) {
        client.setex(key, ttl, JSON.stringify(data));
        return originalSend.call(this, data);
      };
      
      next();
    } catch (error) {
      next();
    }
  };
};
```

### 9.2 資料庫優化

```sql
-- 性能監控查詢
-- 查找慢查詢
SELECT 
    query,
    mean_time,
    calls,
    total_time,
    rows,
    100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;

-- 檢查未使用的索引
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch,
    idx_scan
FROM pg_stat_user_indexes 
WHERE idx_scan < 10 
ORDER BY idx_scan;
```

## 10. 故障排除

### 10.1 常見問題

#### 10.1.1 應用無法啟動

```bash
# 檢查日誌
docker logs v3tasks-api

# 檢查環境變量
kubectl describe pod <pod-name>

# 檢查資料庫連接
kubectl exec -it <pod-name> -- node -e "console.log(process.env.DATABASE_URL)"
```

#### 10.1.2 資料庫連接問題

```bash
# 測試資料庫連接
psql $DATABASE_URL -c "SELECT version();"

# 檢查連接數
SELECT count(*) FROM pg_stat_activity;

# 檢查鎖定情況
SELECT * FROM pg_locks WHERE granted = false;
```

#### 10.1.3 記憶體洩漏

```bash
# 監控記憶體使用
kubectl top pods

# 生成堆快照
kill -USR2 <node-process-pid>

# 分析堆快照
node --inspect-brk dist/server.js
```

### 10.2 緊急回滾程序

```bash
#!/bin/bash
# scripts/rollback.sh

set -euo pipefail

ENVIRONMENT=${1:-production}
PREVIOUS_VERSION=${2}

echo "🔄 Rolling back to version ${PREVIOUS_VERSION}"

# 回滾 Kubernetes deployment
kubectl rollout undo deployment/v3tasks-api -n v3tasks-${ENVIRONMENT}

# 等待回滾完成
kubectl rollout status deployment/v3tasks-api -n v3tasks-${ENVIRONMENT}

# 如果需要，回滾資料庫
if [ ! -z "${PREVIOUS_VERSION}" ]; then
    echo "🗄️  Rolling back database..."
    # 資料庫回滾邏輯
fi

echo "✅ Rollback completed!"
```

---

**文檔版本**: 1.0.0  
**最後更新**: 2024-01-13  
**維護者**: v3Tasks DevOps 團隊