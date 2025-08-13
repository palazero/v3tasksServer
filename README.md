# v3Tasks Server

A modern task management backend built with Node.js, TypeScript, Express, and Prisma.

## 🚀 Features

- **Modern TypeScript Architecture**: Full type safety with modern ES features
- **Database Flexibility**: Support for both PostgreSQL and SQL Server via Prisma ORM
- **Authentication & Authorization**: JWT-based auth with role-based access control
- **Repository Pattern**: Clean data access layer with transaction support
- **Comprehensive Validation**: Request validation using Zod schemas
- **Error Handling**: Centralized error handling with custom error classes
- **Soft Delete**: Built-in soft delete functionality for data preservation
- **API Documentation**: Well-structured RESTful API endpoints
- **Development Ready**: Hot reload, logging, and development tools included

## 🏗️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL / SQL Server
- **ORM**: Prisma
- **Validation**: Zod
- **Authentication**: JWT + bcrypt
- **Development**: tsx, nodemon

## 📦 Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd v3tasksServer
```

2. **Install dependencies**
```bash
npm install
```

3. **Setup environment variables**
```bash
cp .env.example .env
# Edit .env with your database configuration
```

4. **Setup database (using Docker)**
```bash
# Start PostgreSQL (default)
docker-compose up -d postgres

# Or start SQL Server
docker-compose up -d sqlserver
```

5. **Generate Prisma client**
```bash
npm run prisma:generate
```

6. **Run database migrations**
```bash
npm run prisma:migrate
```

7. **Seed the database (optional)**
```bash
npm run prisma:seed
```

## 🔧 Development

```bash
# Start development server with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Database commands
npm run prisma:studio    # Open Prisma Studio
npm run prisma:format    # Format schema file
npm run prisma:push      # Push schema without migration

# Code quality
npm run lint             # Check linting
npm run lint:fix         # Fix linting issues
```

## 🗄️ Database Configuration

### PostgreSQL (Default)
```env
DB_TYPE=postgresql
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/v3tasks_dev?schema=public
```

### SQL Server
```env
DB_TYPE=sqlserver
DATABASE_URL=sqlserver://localhost:1433;database=v3tasks_dev;user=sa;password=YourPassword123!;trustServerCertificate=true
```

## 📖 API Endpoints

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - Logout (planned)
- `PUT /api/v1/auth/change-password` - Change password

### Users
- `GET /api/v1/users` - List users (Admin/Manager)
- `POST /api/v1/users` - Create user (Admin)
- `GET /api/v1/users/:id` - Get user details
- `PUT /api/v1/users/:id` - Update user
- `DELETE /api/v1/users/:id` - Delete user (Admin)

### Projects
- `GET /api/v1/projects` - List user projects
- `POST /api/v1/projects` - Create project
- `GET /api/v1/projects/:id` - Get project details
- `PUT /api/v1/projects/:id` - Update project
- `DELETE /api/v1/projects/:id` - Delete project
- `POST /api/v1/projects/:id/members` - Add project member
- `DELETE /api/v1/projects/:id/members/:userId` - Remove member

### Tasks
- `GET /api/v1/projects/:projectId/tasks` - List project tasks
- `POST /api/v1/projects/:projectId/tasks` - Create task
- `GET /api/v1/tasks/:id` - Get task details
- `PUT /api/v1/tasks/:id` - Update task
- `DELETE /api/v1/tasks/:id` - Delete task

## 🔐 Authentication & Authorization

### User Roles
- **ADMIN**: Full system access
- **MANAGER**: Project management + team oversight
- **MEMBER**: Standard user access
- **VIEWER**: Read-only access

### JWT Token Structure
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "role": "MEMBER",
  "iat": 1234567890,
  "exp": 1234567890
}
```

## 📊 Data Models

### Core Entities
- **User**: Authentication and user management
- **Project**: Project organization and settings
- **Task**: Work items with hierarchy support
- **ProjectMember**: Project access control
- **CustomField**: Extensible field system
- **Activity**: Audit trail and notifications

### Key Features
- **Task Hierarchy**: Parent-child task relationships
- **Task Dependencies**: Block/depends-on relationships
- **Custom Fields**: Per-project extensible metadata
- **Soft Delete**: Data preservation with restore capability
- **Activity Tracking**: Comprehensive audit logs

## 🚦 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Server port | `3000` |
| `DATABASE_URL` | Database connection string | - |
| `JWT_SECRET` | JWT signing secret | - |
| `JWT_EXPIRES_IN` | Access token expiry | `24h` |
| `CORS_ORIGIN` | Allowed CORS origin | `http://localhost:9000` |

## 📝 Development Notes

### Code Style
- **Files**: kebab-case for general files, PascalCase for classes
- **Variables**: camelCase for variables and functions
- **Constants**: UPPER_SNAKE_CASE
- **Database**: snake_case for tables and columns
- **API Routes**: RESTful convention with kebab-case

### Error Handling
- Custom error classes for different scenarios
- Centralized error middleware with proper HTTP status codes
- Validation errors with detailed field-level feedback
- Prisma error mapping for database constraints

### Security Features
- JWT-based authentication with refresh tokens
- Bcrypt password hashing with configurable rounds
- Request rate limiting
- CORS protection
- Helmet security headers

## 🧪 Demo Data

Run `npm run prisma:seed` to create demo data:
- Admin user: `admin@v3tasks.com` (password: `password123`)
- Manager user: `manager@v3tasks.com` (password: `password123`)
- Member user: `member@v3tasks.com` (password: `password123`)
- Demo project with sample tasks and structure

## 📋 TODO

- [ ] Implement API controllers and routes
- [ ] Add comprehensive API tests
- [ ] Implement WebSocket for real-time updates
- [ ] Add file upload functionality
- [ ] Implement email notifications
- [ ] Add Docker production configuration
- [ ] API rate limiting per user
- [ ] Implement search functionality
- [ ] Add API documentation (Swagger/OpenAPI)

## 🤝 Contributing

1. Follow the established coding standards
2. Ensure all TypeScript types are properly defined
3. Add validation for all input data
4. Include proper error handling
5. Update documentation for new features

## 📄 License

This project is licensed under the ISC License.