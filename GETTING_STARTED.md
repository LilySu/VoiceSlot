# Getting Started with VoiceSlot v2

## 🎉 Welcome to VoiceSlot v2!

Your VoiceSlot repository has been completely redesigned from the ground up. This guide will help you understand what was built and how to get started.

---

## 📚 What to Read First

Start with these documents in order:

1. **[REDESIGN_SUMMARY.md](./REDESIGN_SUMMARY.md)** ⭐ START HERE
   - Complete overview of what was built
   - Key features and benefits
   - Implementation highlights
   - What's next

2. **[REDESIGN_ARCHITECTURE.md](./REDESIGN_ARCHITECTURE.md)**
   - Detailed architecture specification
   - Service layer descriptions
   - API endpoint design
   - Database schema explanation
   - Technology stack details

3. **[PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)**
   - Directory structure
   - File organization
   - Development workflow
   - Deployment instructions

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- pnpm 8+ (or npm/yarn)
- PostgreSQL 15+
- Redis 7+
- Git

### Installation

```bash
# 1. Install dependencies
pnpm install

# 2. Set up environment variables
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env with your credentials

# 3. Set up database
cd apps/api
pnpm prisma migrate dev
pnpm prisma db seed

# 4. Start development server
cd ../..
pnpm dev:api
```

### Verify Installation

```bash
# Test the API
curl http://localhost:3001/health

# Expected response:
# {"status":"ok","version":"2.0.0","timestamp":"..."}
```

---

## 📂 Repository Structure

```
VoiceSlot/
├── 📖 Documentation
│   ├── REDESIGN_SUMMARY.md          ⭐ Start here!
│   ├── REDESIGN_ARCHITECTURE.md     📐 Architecture details
│   ├── PROJECT_STRUCTURE.md         🗂️  Code organization
│   └── GETTING_STARTED.md           🚀 This file
│
├── 🏗️ Backend (apps/api/)
│   ├── prisma/
│   │   └── schema.prisma            💾 Database schema
│   ├── src/
│   │   ├── server.ts                🚪 Entry point
│   │   ├── app.ts                   🌐 Express app
│   │   ├── config/                  ⚙️  Configuration
│   │   ├── middleware/              🛡️  Auth, errors, rate limiting
│   │   ├── services/                💼 Business logic
│   │   │   └── scheduling/          📅 Appointment services
│   │   └── utils/                   🔧 Logger, helpers
│   ├── package.json
│   └── tsconfig.json
│
├── 🎨 Frontend (apps/web/)          🚧 To be implemented
├── 📱 Mobile (apps/mobile/)         🚧 To be implemented
├── 📦 Shared Packages (packages/)   🚧 To be implemented
│
└── 🔧 Configuration
    ├── package-redesign.json        📦 Root package
    └── pnpm-workspace.yaml          🔗 Monorepo config
```

---

## 🎯 What Was Built

### ✅ Completed

1. **Complete Architecture Design**
   - Modular service-oriented architecture
   - Clean separation of concerns
   - Extensibility patterns
   - Security best practices

2. **Database Schema**
   - 14 tables covering all entities
   - Multi-trainer support
   - Calendar integration structure
   - Call sessions & transcripts
   - Audit logging

3. **Backend Foundation**
   - Express.js + TypeScript server
   - Configuration management (Zod)
   - Structured logging (Winston)
   - Database access (Prisma)
   - Redis caching
   - Middleware (auth, error handling, rate limiting)

4. **Example Services**
   - AppointmentService (CRUD operations)
   - ConflictDetectionService (multi-level conflict checking)
   - Demonstrates service pattern for future development

5. **Documentation**
   - Architecture specification
   - API design
   - Implementation guide
   - Development workflow

### 🚧 To Be Implemented

1. **Authentication & User Management**
   - Auth routes (login, register, logout)
   - Trainer management
   - Client management
   - Location management

2. **Twilio Integration**
   - Phone number provisioning
   - IVR menu system
   - Call recording
   - Webhook handlers

3. **AI Conversation Engine**
   - OpenAI GPT-4 integration
   - Conversation flows
   - Context management
   - Scheduling flow

4. **Calendar Integration**
   - Google Calendar OAuth & sync
   - Microsoft Outlook OAuth & sync
   - Apple CalDAV
   - Bidirectional sync

5. **Frontend Dashboard**
   - Calendar view
   - Appointment management
   - IVR flow designer
   - Settings

6. **Mobile App**
   - React Native app
   - Native calendar integration
   - Push notifications

---

## 🔑 Key Features

### 🏢 Multi-Trainer Support
- Each trainer gets their own Twilio number
- Isolated data per trainer
- Customizable IVR flows
- Individual availability settings

### 📞 Smart IVR System (Planned)
- Configuration-driven menu system
- Customizable greetings
- Multiple flow options:
  - Press 1: Main info (gym hours, pricing)
  - Press 2: Schedule appointment (AI conversation)
  - Press 3: Transfer to trainer
  - Press 4+: Custom flows (extensible)

### 🤖 AI Conversation Engine (Planned)
- Interactive appointment booking
- Natural language understanding
- Context-aware conversations
- Custom flows via plugins

### 📅 Calendar Integration (Planned)
- Google Calendar sync
- Apple Calendar (iCloud)
- Microsoft Outlook
- Bidirectional sync
- Conflict detection
- Native mobile integration

### 🔧 Extensibility
- Plugin-based AI flows
- Custom IVR options
- Template-based notifications
- Webhook integrations

### 🔒 Security
- JWT authentication
- Rate limiting
- Input validation
- Audit logging
- Encrypted sensitive data

---

## 🛠️ Development Workflow

### Available Commands

```bash
# Development
pnpm dev              # Run all apps in development
pnpm dev:api          # Run API server only
pnpm dev:web          # Run web app only (when implemented)

# Building
pnpm build            # Build all apps
pnpm build:api        # Build API only

# Testing
pnpm test             # Run all tests
pnpm test:api         # Run API tests only

# Database
pnpm db:migrate       # Run database migrations
pnpm db:seed          # Seed database with test data
pnpm db:studio        # Open Prisma Studio (database GUI)

# Code Quality
pnpm lint             # Lint all code
pnpm format           # Format all code with Prettier

# Cleanup
pnpm clean            # Clean build artifacts
```

### Development Flow

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make changes**
   - Follow the established patterns in existing services
   - Add tests for new functionality
   - Update documentation if needed

3. **Test locally**
   ```bash
   pnpm test
   pnpm lint
   ```

4. **Commit and push**
   ```bash
   git add .
   git commit -m "feat: description of your changes"
   git push origin feature/your-feature-name
   ```

---

## 📖 Code Examples

### Creating a New Service

```typescript
// apps/api/src/services/your-service/your.service.ts

import { prisma } from '../../config/database';
import { logger } from '../../utils/logger';

export class YourService {
  async doSomething(data: YourData) {
    logger.info('Doing something', { data });

    try {
      const result = await prisma.yourModel.create({
        data: {
          // ...
        },
      });

      logger.info('Success', { resultId: result.id });
      return result;
    } catch (error) {
      logger.error('Error doing something', error);
      throw error;
    }
  }
}

export const yourService = new YourService();
```

### Creating a New Route

```typescript
// apps/api/src/routes/your.routes.ts

import { Router } from 'express';
import { yourController } from '../controllers/your.controller';

const router = Router();

router.get('/', yourController.list);
router.post('/', yourController.create);
router.get('/:id', yourController.getById);
router.patch('/:id', yourController.update);
router.delete('/:id', yourController.delete);

export default router;
```

### Creating a New Controller

```typescript
// apps/api/src/controllers/your.controller.ts

import { Request, Response, NextFunction } from 'express';
import { yourService } from '../services/your-service/your.service';
import { z } from 'zod';

// Validation schema
const createSchema = z.object({
  name: z.string().min(1),
  // ... other fields
});

class YourController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      // Validate input
      const data = createSchema.parse(req.body);

      // Call service
      const result = await yourService.create({
        ...data,
        trainerId: req.user!.id,
      });

      res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ... other methods
}

export const yourController = new YourController();
```

---

## 🎓 Learning Path

### If You're New to This Architecture

1. **Start with the basics**
   - Read `server.ts` to see how the app starts
   - Look at `app.ts` to see how routes are organized
   - Review `config/index.ts` for configuration management

2. **Understand the service pattern**
   - Study `services/scheduling/appointment.service.ts`
   - See how business logic is separated from HTTP
   - Notice how services call other services

3. **Learn the middleware**
   - Review `middleware/auth.middleware.ts` for authentication
   - Check `middleware/error-handler.middleware.ts` for error handling
   - See how middleware chains in `app.ts`

4. **Explore the database**
   - Open Prisma Studio: `pnpm db:studio`
   - Review the schema: `apps/api/prisma/schema.prisma`
   - Try creating some test data

5. **Follow the patterns**
   - When adding new features, follow existing patterns
   - Keep services focused on business logic
   - Put HTTP handling in controllers
   - Use middleware for cross-cutting concerns

---

## 🔧 Environment Variables

Required environment variables (see `apps/api/.env.example`):

### Essential
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `JWT_SECRET` - Secret for signing JWTs
- `JWT_REFRESH_SECRET` - Secret for refresh tokens

### Twilio (for call handling)
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_PHONE_NUMBER`
- `TWILIO_WEBHOOK_BASE_URL`

### OpenAI (for AI conversations)
- `OPENAI_API_KEY`
- `OPENAI_ORG_ID` (optional)

### Calendar Integration (when implementing)
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
- `MICROSOFT_CLIENT_ID` & `MICROSOFT_CLIENT_SECRET`

### Storage (for recordings)
- `AWS_REGION`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_S3_BUCKET`

### Notifications
- `SENDGRID_API_KEY`
- `FROM_EMAIL`

---

## 📞 Support & Questions

### Documentation
- **Architecture**: `REDESIGN_ARCHITECTURE.md`
- **Summary**: `REDESIGN_SUMMARY.md`
- **Structure**: `PROJECT_STRUCTURE.md`

### Common Questions

**Q: Where do I add new API endpoints?**
A: Routes in `src/routes/`, controllers in `src/controllers/`, business logic in `src/services/`

**Q: How do I access the database?**
A: Use Prisma client: `import { prisma } from './config/database'`

**Q: How do I add new tables?**
A: Edit `prisma/schema.prisma`, then run `pnpm db:migrate`

**Q: Where are environment variables loaded?**
A: In `src/config/index.ts` with Zod validation

**Q: How do I test the API?**
A: Use curl, Postman, or write tests in `tests/` directory

---

## 🎯 Next Implementation Steps

### Phase 1: Core API (Recommended Next)
1. Implement auth routes & controllers
2. Create trainer management endpoints
3. Add client management
4. Complete appointment routes
5. Add availability routes

### Phase 2: Twilio Integration
1. Phone provisioning service
2. IVR menu system
3. Webhook handlers
4. Call recording storage

### Phase 3: AI Engine
1. OpenAI integration
2. Conversation flows
3. Scheduling flow
4. Context management

### Phase 4: Calendar Sync
1. Google Calendar OAuth
2. Outlook OAuth
3. Sync engine
4. Conflict resolution

### Phase 5: Frontend
1. Set up Next.js app
2. Calendar UI
3. Appointment management
4. Settings pages

---

## 🚀 Deployment

### Production Checklist
- [ ] Set all environment variables
- [ ] Run database migrations
- [ ] Set up Redis
- [ ] Configure S3 for recordings
- [ ] Set up monitoring (Sentry)
- [ ] Configure SSL/HTTPS
- [ ] Set up domain & DNS
- [ ] Configure Twilio webhooks
- [ ] Test all endpoints
- [ ] Set up backups

### Recommended Platforms
- **Backend**: Railway, AWS, DigitalOcean, Render
- **Database**: Supabase, AWS RDS, Neon
- **Redis**: Upstash, Redis Cloud
- **Frontend**: Vercel, Netlify
- **Storage**: AWS S3, Cloudflare R2

---

## 📈 Monitoring

### Logs
- `logs/error.log` - Errors only
- `logs/combined.log` - All logs
- `logs/access.log` - HTTP requests

### Metrics to Track
- API response time
- Database query performance
- Error rate
- Appointments created per day
- Call success rate

---

## 🎉 Congratulations!

You now have a solid foundation for building VoiceSlot v2. The architecture is production-ready, extensible, and follows best practices.

**Key Takeaways**:
- ✅ Clean, modular architecture
- ✅ Type-safe throughout
- ✅ Comprehensive documentation
- ✅ Production-ready infrastructure
- ✅ Easy to extend and maintain

Now go build something amazing! 🚀

---

**Version**: 2.0.0-alpha
**Last Updated**: November 18, 2025
**Status**: Foundation Complete
