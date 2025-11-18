# VoiceSlot Redesign Architecture v2.0

## Executive Summary

This document outlines the complete redesign of VoiceSlot from a proof-of-concept into a production-ready, scalable CRM system for gym trainers. The redesign addresses critical gaps in extensibility, calendar integration, and mobile-first user experience.

## Design Principles

1. **Separation of Concerns**: Clean boundaries between Twilio, AI, scheduling, and calendar services
2. **Mobile-First**: Native calendar integration and responsive design for phone access
3. **Extensibility**: Plugin-based architecture for easy feature additions
4. **Multi-Tenancy**: Full support for multiple trainers with isolated data
5. **Type Safety**: TypeScript throughout the stack
6. **Testability**: Modular design with dependency injection

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Web Client  │  │ Mobile App   │  │ Phone Calls  │      │
│  │  (Next.js)   │  │(React Native)│  │  (Twilio)    │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
└─────────┼──────────────────┼──────────────────┼─────────────┘
          │                  │                  │
          │                  │                  │
┌─────────┴──────────────────┴──────────────────┴─────────────┐
│                     API GATEWAY                               │
│               (Express.js + TypeScript)                       │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Authentication Middleware (JWT + Session)          │    │
│  │  Rate Limiting | CORS | Request Validation          │    │
│  └─────────────────────────────────────────────────────┘    │
└───────┬───────────────────────────────────────────────┬─────┘
        │                                               │
┌───────┴───────────────────────────────────────────────┴─────┐
│                   SERVICE LAYER                              │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         TWILIO INTEGRATION SERVICE                   │   │
│  │  • Phone Number Provisioning                         │   │
│  │  • IVR Menu System (DTMF)                           │   │
│  │  • Call Recording & Transcription                    │   │
│  │  • TwiML Response Generation                         │   │
│  │  • Call Routing & Transfer                           │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         AI CONVERSATION ENGINE                       │   │
│  │  • OpenAI GPT-4 Integration                          │   │
│  │  • Conversation Context Management                   │   │
│  │  • Intent Recognition & Entity Extraction            │   │
│  │  • Flow Registry (Plugin System)                     │   │
│  │  • Prompt Template Manager                           │   │
│  │  • Text-to-Speech (OpenAI TTS)                       │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         SCHEDULING ENGINE                            │   │
│  │  • Availability Calculation                          │   │
│  │  • Appointment CRUD Operations                       │   │
│  │  • Conflict Detection & Resolution                   │   │
│  │  • Time Zone Handling                                │   │
│  │  • Buffer Time Management                            │   │
│  │  • Recurring Appointments                            │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         CALENDAR SYNC SERVICE                        │   │
│  │  • Google Calendar Provider (OAuth 2.0)              │   │
│  │  • Apple iCloud Provider (CalDAV)                    │   │
│  │  • Outlook Provider (Microsoft Graph)                │   │
│  │  • Bidirectional Sync Engine                         │   │
│  │  • Conflict Resolution Strategy                      │   │
│  │  • Webhook Handlers (Push Notifications)             │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         NOTIFICATION SERVICE                         │   │
│  │  • SMS (Twilio)                                      │   │
│  │  • Email (SendGrid)                                  │   │
│  │  • Push Notifications (Firebase)                     │   │
│  │  • Template Management                               │   │
│  └──────────────────────────────────────────────────────┘   │
└───────┬───────────────────────────────────────────────┬─────┘
        │                                               │
┌───────┴───────────────────────────────────────────────┴─────┐
│                    DATA LAYER                                │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  PostgreSQL  │  │    Redis     │  │  S3 Storage  │      │
│  │  (Primary)   │  │  (Cache/     │  │ (Recordings) │      │
│  │              │  │   Sessions)  │  │              │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└───────────────────────────────────────────────────────────────┘
```

---

## Core Services Deep Dive

### 1. Twilio Integration Service

**Purpose**: Handle all telephony operations with a focus on extensibility

**Key Components**:
- **Phone Provisioning Manager**: Automatically provision Twilio numbers for new trainers
- **IVR Engine**: Dynamic menu system based on trainer configuration
- **Call Router**: Route calls based on DTMF input to appropriate flows
- **Recording Manager**: Handle call recordings with encryption and storage
- **TwiML Generator**: Create TwiML responses dynamically

**Configuration-Driven IVR**:
```typescript
interface IVRConfig {
  trainerId: string;
  greeting: {
    type: 'tts' | 'recording';
    content: string; // Text or S3 URL
    voice?: string;
  };
  options: IVROption[];
  timeout: number;
  maxRetries: number;
}

interface IVROption {
  digit: string; // '1', '2', '3', etc.
  label: string;
  action: 'info' | 'schedule' | 'transfer' | 'custom_flow';
  config: {
    // For 'info' action
    script?: string;

    // For 'transfer' action
    transferNumber?: string;

    // For 'custom_flow' action
    flowId?: string;
  };
}
```

**API Endpoints**:
```
POST   /api/twilio/provision-number          # Provision new Twilio number
POST   /api/twilio/webhook/incoming-call     # Handle incoming calls
POST   /api/twilio/webhook/call-status       # Call status updates
POST   /api/twilio/webhook/recording         # Recording available
GET    /api/twilio/numbers/:trainerId        # Get trainer's number
PATCH  /api/twilio/ivr-config/:trainerId     # Update IVR configuration
```

---

### 2. AI Conversation Engine

**Purpose**: Provide intelligent, context-aware conversations for appointment scheduling

**Architecture**:
```
┌─────────────────────────────────────────┐
│       Conversation Manager              │
│  • Session tracking                     │
│  • Context persistence                  │
│  • State machine management             │
└───────┬─────────────────────────────────┘
        │
        ├─► Flow Registry (Plugin System)
        │   ├─► Scheduling Flow
        │   ├─► Info Flow
        │   ├─► Cancellation Flow
        │   └─► Custom Flows (Extensible)
        │
        ├─► Prompt Template Manager
        │   ├─► System prompts
        │   ├─► User-configured scripts
        │   └─► Dynamic variables
        │
        └─► OpenAI Integration
            ├─► GPT-4 (conversation)
            ├─► Whisper (STT - future)
            └─► TTS (text-to-speech)
```

**Flow Registry Pattern**:
```typescript
// Base interface for all conversational flows
interface ConversationFlow {
  id: string;
  name: string;
  description: string;

  // Initialize the flow
  initialize(context: ConversationContext): Promise<FlowState>;

  // Process user input and determine next step
  processMessage(
    message: string,
    context: ConversationContext
  ): Promise<FlowResult>;

  // Check if flow is complete
  isComplete(context: ConversationContext): boolean;
}

// Flow Registry for dynamic loading
class FlowRegistry {
  private flows: Map<string, ConversationFlow> = new Map();

  register(flow: ConversationFlow): void {
    this.flows.set(flow.id, flow);
  }

  getFlow(id: string): ConversationFlow | undefined {
    return this.flows.get(id);
  }

  getAllFlows(): ConversationFlow[] {
    return Array.from(this.flows.values());
  }
}

// Example: Scheduling Flow Implementation
class SchedulingFlow implements ConversationFlow {
  id = 'scheduling';
  name = 'Appointment Scheduling';
  description = 'Help clients book appointments';

  async initialize(context: ConversationContext): Promise<FlowState> {
    return {
      stage: 'greeting',
      collectedData: {},
      nextPrompt: 'I can help you schedule an appointment. May I have your name?'
    };
  }

  async processMessage(
    message: string,
    context: ConversationContext
  ): Promise<FlowResult> {
    const stage = context.state.stage;

    switch (stage) {
      case 'greeting':
        return this.handleNameCollection(message, context);
      case 'name_collected':
        return this.handleDateSelection(message, context);
      case 'date_selected':
        return this.handleTimeSelection(message, context);
      case 'time_selected':
        return this.handleConfirmation(message, context);
      default:
        throw new Error(`Unknown stage: ${stage}`);
    }
  }

  isComplete(context: ConversationContext): boolean {
    return context.state.stage === 'confirmed';
  }

  // Private helper methods for each stage
  private async handleNameCollection(...) { /* ... */ }
  private async handleDateSelection(...) { /* ... */ }
  private async handleTimeSelection(...) { /* ... */ }
  private async handleConfirmation(...) { /* ... */ }
}
```

**Extensibility: Adding Custom Flows**

Trainers can add custom flows through the UI:
1. **Script Reading Flow**: Read a custom script (e.g., pricing, gym hours)
2. **Webhook Flow**: Call external webhook for custom logic
3. **Survey Flow**: Collect feedback or information
4. **Upsell Flow**: Promote additional services

---

### 3. Scheduling Engine

**Purpose**: Manage trainer availability and appointments with conflict detection

**Key Features**:
- Working hours per location
- Buffer time between appointments
- Recurring availability patterns
- Holiday/blackout dates
- Multi-location support
- Time zone handling

**Data Model**:
```typescript
interface Availability {
  id: string;
  trainerId: string;
  locationId: string;

  // Recurring pattern
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  startTime: string; // HH:mm
  endTime: string;

  // Or specific date override
  specificDate?: string; // YYYY-MM-DD

  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface Appointment {
  id: string;
  trainerId: string;
  clientId: string;
  locationId: string;

  startTime: Date; // Full timestamp with timezone
  endTime: Date;
  timezone: string;

  type: string; // 'training', 'consultation', etc.
  status: 'scheduled' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';

  // Call metadata
  callSid?: string;
  conversationTranscriptId?: string;

  // Calendar sync
  externalCalendarEvents: ExternalCalendarEvent[];

  notes?: string;
  createdBy: 'ai' | 'manual' | 'client_portal';

  createdAt: Date;
  updatedAt: Date;
}

interface ExternalCalendarEvent {
  provider: 'google' | 'apple' | 'outlook';
  eventId: string;
  lastSyncedAt: Date;
}
```

**Conflict Detection Algorithm**:
```typescript
class ConflictDetector {
  async checkConflicts(
    trainerId: string,
    proposedStart: Date,
    proposedEnd: Date,
    excludeAppointmentId?: string
  ): Promise<Conflict[]> {
    // 1. Check against existing appointments
    const appointments = await this.getAppointments(trainerId, proposedStart);

    // 2. Check against trainer's availability
    const availability = await this.getAvailability(trainerId, proposedStart);

    // 3. Check buffer time requirements
    const bufferTime = await this.getBufferTime(trainerId);

    // 4. Check against external calendar events
    const externalEvents = await this.getExternalEvents(trainerId, proposedStart);

    return this.analyzeConflicts(
      appointments,
      availability,
      bufferTime,
      externalEvents,
      proposedStart,
      proposedEnd
    );
  }
}
```

---

### 4. Calendar Sync Service

**Purpose**: Bidirectional sync with external calendar providers

**Supported Providers**:
1. **Google Calendar** (OAuth 2.0 + Calendar API)
2. **Apple iCloud** (CalDAV protocol)
3. **Microsoft Outlook** (OAuth 2.0 + Microsoft Graph API)

**Sync Strategy**:
```
┌─────────────────────────────────────────────────────────┐
│              Calendar Sync Flow                         │
└─────────────────────────────────────────────────────────┘

1. Appointment Created in VoiceSlot
   ↓
2. Create Event in External Calendar(s)
   ↓
3. Store External Event ID
   ↓
4. Set up Webhook for External Calendar Changes
   ↓
5. On External Change:
   - If deleted externally → Cancel in VoiceSlot
   - If rescheduled externally → Update VoiceSlot (with conflict check)
   - If updated externally → Sync changes
   ↓
6. On VoiceSlot Change:
   - Update all connected external calendars
   - Handle sync failures gracefully
```

**OAuth Flow**:
```
GET  /api/calendar/connect/:provider
  ↓
Redirect to provider OAuth URL
  ↓
Provider redirects back to:
GET  /api/calendar/callback/:provider?code=...
  ↓
Exchange code for access/refresh tokens
  ↓
Store tokens (encrypted)
  ↓
Test connection by fetching calendars
  ↓
Return success to frontend
```

**Conflict Resolution**:
When external calendar has event at same time:
1. **Prevent mode**: Block booking if external event exists
2. **Warn mode**: Show warning but allow booking
3. **Sync mode**: Import external events as blocked time

---

## Database Schema

### Core Tables

```sql
-- Trainers
CREATE TABLE trainers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  phone_number VARCHAR(50),

  -- Twilio
  twilio_phone_number VARCHAR(50) UNIQUE,
  twilio_phone_sid VARCHAR(255),

  -- Configuration
  timezone VARCHAR(100) DEFAULT 'America/Los_Angeles',
  session_duration_minutes INTEGER DEFAULT 60,
  buffer_time_minutes INTEGER DEFAULT 15,

  -- IVR Configuration
  ivr_config JSONB DEFAULT '{
    "greeting": {"type": "tts", "content": "Thank you for calling."},
    "options": []
  }'::jsonb,

  -- Info Scripts
  main_info_script TEXT,
  custom_greeting TEXT,

  -- Status
  is_active BOOLEAN DEFAULT true,
  onboarding_completed BOOLEAN DEFAULT false,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Clients
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  full_name VARCHAR(255),
  phone_number VARCHAR(50) NOT NULL,
  email VARCHAR(255),

  -- Client notes
  notes TEXT,

  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(trainer_id, phone_number)
);

-- Locations
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  name VARCHAR(255) NOT NULL,
  address TEXT,
  color VARCHAR(7) DEFAULT '#7C4DFF', -- Hex color for UI

  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Availability (recurring patterns)
CREATE TABLE availability_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,
  location_id UUID REFERENCES locations(id) ON DELETE CASCADE,

  -- Recurring pattern
  day_of_week INTEGER CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,

  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Availability overrides (specific dates)
CREATE TABLE availability_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,
  location_id UUID REFERENCES locations(id) ON DELETE CASCADE,

  specific_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,

  -- NULL times means unavailable (blocked)
  is_available BOOLEAN DEFAULT true,
  reason VARCHAR(255), -- e.g., "Holiday", "Vacation"

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Appointments
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  location_id UUID REFERENCES locations(id) ON DELETE SET NULL,

  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  timezone VARCHAR(100) NOT NULL,

  type VARCHAR(100) DEFAULT 'training',
  status VARCHAR(50) DEFAULT 'scheduled',
    CHECK (status IN ('scheduled', 'confirmed', 'cancelled', 'completed', 'no_show')),

  -- Call metadata
  call_sid VARCHAR(255),
  conversation_transcript_id UUID,

  notes TEXT,
  created_by VARCHAR(50) DEFAULT 'manual',
    CHECK (created_by IN ('ai', 'manual', 'client_portal')),

  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Calendar Connections (OAuth)
CREATE TABLE calendar_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  provider VARCHAR(50) NOT NULL,
    CHECK (provider IN ('google', 'apple', 'outlook')),
  account_email VARCHAR(255) NOT NULL,

  -- OAuth tokens (encrypted at application level)
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,

  -- Selected calendar ID (providers may have multiple calendars)
  calendar_id VARCHAR(255),

  -- Sync settings
  sync_enabled BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  sync_status VARCHAR(50) DEFAULT 'active',

  -- Webhook
  webhook_channel_id VARCHAR(255),
  webhook_expires_at TIMESTAMPTZ,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(trainer_id, provider, account_email)
);

-- External Calendar Events (for sync tracking)
CREATE TABLE external_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
  calendar_connection_id UUID REFERENCES calendar_connections(id) ON DELETE CASCADE,

  provider VARCHAR(50) NOT NULL,
  external_event_id VARCHAR(255) NOT NULL,

  last_synced_at TIMESTAMPTZ DEFAULT NOW(),
  sync_error TEXT,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(calendar_connection_id, external_event_id)
);

-- Call Sessions
CREATE TABLE call_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  call_sid VARCHAR(255) UNIQUE NOT NULL,
  caller_phone_number VARCHAR(50) NOT NULL,

  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  duration_seconds INTEGER,

  -- Flow tracking
  ivr_path JSONB DEFAULT '[]'::jsonb, -- ['main_menu', 'schedule', 'confirm']
  selected_option VARCHAR(10),

  -- Outcome
  outcome VARCHAR(100),
    CHECK (outcome IN ('appointment_booked', 'transferred', 'info_provided',
                       'abandoned', 'error', 'voicemail')),

  -- Recording
  recording_url TEXT,
  recording_duration INTEGER,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Conversation Transcripts
CREATE TABLE conversation_transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_session_id UUID REFERENCES call_sessions(id) ON DELETE CASCADE,
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  -- Full transcript as structured data
  messages JSONB DEFAULT '[]'::jsonb,
  /* Example structure:
  [
    {"role": "assistant", "content": "Hello! How can I help?", "timestamp": "2025-01-15T10:30:00Z"},
    {"role": "user", "content": "I want to book an appointment", "timestamp": "2025-01-15T10:30:05Z"}
  ]
  */

  -- Summary
  summary TEXT,
  extracted_entities JSONB, -- Names, dates, times extracted by AI

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Custom AI Flows
CREATE TABLE custom_flows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  name VARCHAR(255) NOT NULL,
  description TEXT,

  flow_type VARCHAR(50) NOT NULL,
    CHECK (flow_type IN ('script_read', 'webhook', 'ai_conversation')),

  -- Configuration based on flow_type
  config JSONB NOT NULL,
  /* Examples:
     - script_read: {"script": "Our gym is open 6am-10pm..."}
     - webhook: {"url": "https://...", "method": "POST"}
     - ai_conversation: {"prompt": "...", "goal": "..."}
  */

  -- IVR integration
  ivr_digit VARCHAR(10), -- Which key triggers this flow

  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Notifications Queue
CREATE TABLE notification_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE CASCADE,

  type VARCHAR(50) NOT NULL,
    CHECK (type IN ('sms', 'email', 'push')),

  recipient VARCHAR(255) NOT NULL,
  subject VARCHAR(255),
  body TEXT NOT NULL,

  template_id VARCHAR(100),
  template_variables JSONB,

  status VARCHAR(50) DEFAULT 'pending',
    CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),

  scheduled_for TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  error_message TEXT,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Audit Log
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID REFERENCES trainers(id) ON DELETE SET NULL,

  entity_type VARCHAR(100) NOT NULL, -- 'appointment', 'availability', etc.
  entity_id UUID,

  action VARCHAR(50) NOT NULL, -- 'created', 'updated', 'deleted'
  changes JSONB, -- Old and new values

  performed_by VARCHAR(100), -- 'system', 'ai', 'trainer', 'client'
  ip_address INET,
  user_agent TEXT,

  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_appointments_trainer_time ON appointments(trainer_id, start_time);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_availability_patterns_trainer ON availability_patterns(trainer_id, day_of_week);
CREATE INDEX idx_call_sessions_trainer ON call_sessions(trainer_id, start_time);
CREATE INDEX idx_clients_trainer_phone ON clients(trainer_id, phone_number);
CREATE INDEX idx_external_calendar_events_appointment ON external_calendar_events(appointment_id);
```

---

## API Endpoints

### Authentication
```
POST   /api/auth/register              # Trainer registration
POST   /api/auth/login                 # Login (JWT)
POST   /api/auth/logout                # Logout
POST   /api/auth/refresh-token         # Refresh JWT
GET    /api/auth/me                    # Get current user
POST   /api/auth/forgot-password       # Password reset
POST   /api/auth/reset-password        # Reset password with token
```

### Trainer Management
```
GET    /api/trainers/profile           # Get profile
PATCH  /api/trainers/profile           # Update profile
PATCH  /api/trainers/settings          # Update settings
GET    /api/trainers/onboarding-status # Check onboarding progress
POST   /api/trainers/complete-onboarding
```

### Locations
```
GET    /api/locations                  # List trainer's locations
POST   /api/locations                  # Create location
PATCH  /api/locations/:id              # Update location
DELETE /api/locations/:id              # Delete location
```

### Availability
```
GET    /api/availability/patterns      # Get recurring patterns
POST   /api/availability/patterns      # Create pattern
PATCH  /api/availability/patterns/:id  # Update pattern
DELETE /api/availability/patterns/:id  # Delete pattern

GET    /api/availability/overrides     # Get date-specific overrides
POST   /api/availability/overrides     # Create override
DELETE /api/availability/overrides/:id # Delete override

GET    /api/availability/slots         # Get available time slots
  ?date=YYYY-MM-DD&locationId=...&duration=60
```

### Appointments
```
GET    /api/appointments               # List appointments
  ?startDate=...&endDate=...&status=...
GET    /api/appointments/:id           # Get appointment details
POST   /api/appointments               # Create appointment (manual)
PATCH  /api/appointments/:id           # Update appointment
DELETE /api/appointments/:id           # Cancel appointment

GET    /api/appointments/:id/transcript # Get conversation transcript
POST   /api/appointments/:id/reschedule # Reschedule appointment
```

### Clients
```
GET    /api/clients                    # List clients
GET    /api/clients/:id                # Get client details
POST   /api/clients                    # Create client (manual)
PATCH  /api/clients/:id                # Update client
DELETE /api/clients/:id                # Delete client
```

### Calendar Integration
```
GET    /api/calendar/providers         # List available providers
GET    /api/calendar/connections       # Get connected calendars

# OAuth flows
GET    /api/calendar/connect/google    # Initiate Google OAuth
GET    /api/calendar/connect/outlook   # Initiate Outlook OAuth
GET    /api/calendar/connect/apple     # Get CalDAV setup instructions

# Callbacks
GET    /api/calendar/callback/google?code=...
GET    /api/calendar/callback/outlook?code=...

POST   /api/calendar/disconnect/:id    # Disconnect calendar
POST   /api/calendar/sync              # Trigger manual sync
GET    /api/calendar/sync-status       # Get sync status

# Webhooks (called by external providers)
POST   /api/calendar/webhook/google
POST   /api/calendar/webhook/outlook
```

### IVR Configuration
```
GET    /api/ivr/config                 # Get current IVR config
PATCH  /api/ivr/config                 # Update IVR config
POST   /api/ivr/upload-greeting        # Upload custom greeting audio
GET    /api/ivr/test                   # Test IVR flow (returns simulation)
```

### Custom Flows
```
GET    /api/flows                      # List custom flows
POST   /api/flows                      # Create custom flow
GET    /api/flows/:id                  # Get flow details
PATCH  /api/flows/:id                  # Update flow
DELETE /api/flows/:id                  # Delete flow
POST   /api/flows/:id/test             # Test flow
```

### Call History & Transcripts
```
GET    /api/calls                      # List call sessions
GET    /api/calls/:id                  # Get call details
GET    /api/calls/:id/transcript       # Get call transcript
GET    /api/calls/:id/recording        # Get recording URL (redirects to S3)
GET    /api/calls/stats                # Get call statistics
```

### Twilio Webhooks (called by Twilio)
```
POST   /api/webhook/twilio/incoming-call       # Handle incoming call
POST   /api/webhook/twilio/call-status         # Call status updates
POST   /api/webhook/twilio/recording-complete  # Recording available
POST   /api/webhook/twilio/transcription       # Transcription available
```

### AI Conversation (internal)
```
POST   /api/ai/conversation/start      # Start new conversation
POST   /api/ai/conversation/message    # Send message to AI
POST   /api/ai/conversation/complete   # Mark conversation complete
GET    /api/ai/flows                   # List available AI flows
```

---

## Mobile-First Calendar Integration

### Native Calendar Access

**iOS (Apple Calendar)**:
```typescript
// Use EventKit framework through React Native
import { Calendar } from 'react-native-calendar-events';

// Request permissions
const status = await Calendar.requestPermissions();

// Create event
const eventId = await Calendar.saveEvent('Training Session', {
  location: 'Planet Fitness',
  startDate: '2025-02-15T10:00:00.000Z',
  endDate: '2025-02-15T11:00:00.000Z',
  notes: 'Client: John Doe',
});

// Sync bidirectionally
// Listen for calendar changes and sync back to server
```

**Android (Google Calendar)**:
```typescript
// Use Google Calendar API through React Native
import { GoogleCalendar } from '@react-native-google-signin/google-signin';

// Similar API to iOS
```

**Web**:
- Generate `.ics` files for download
- Provide subscribe URL for automatic sync
- Deep links to add to calendar

### iCal Subscribe URL

Trainers get a private subscribe URL:
```
webcal://voiceslot.com/api/calendar/subscribe/[PRIVATE_TOKEN]
```

This URL updates automatically and works with:
- Apple Calendar (iOS, macOS)
- Google Calendar (as external calendar)
- Outlook
- Any iCal-compatible client

---

## Technology Stack

### Backend
- **Runtime**: Node.js 20+ LTS
- **Language**: TypeScript 5+
- **Framework**: Express.js (with TypeScript)
- **Database**: PostgreSQL 15+ (via Supabase or self-hosted)
- **Cache**: Redis 7+ (sessions, rate limiting)
- **Queue**: Bull (background jobs, notifications)
- **ORM**: Prisma (type-safe database access)
- **Validation**: Zod (runtime type validation)
- **Testing**: Jest + Supertest

### Frontend (Web)
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript 5+
- **Styling**: Tailwind CSS 4
- **UI Components**: shadcn/ui
- **State Management**: Zustand or TanStack Query
- **Forms**: React Hook Form + Zod
- **Calendar UI**: FullCalendar or react-big-calendar
- **Testing**: Jest + React Testing Library

### Frontend (Mobile)
- **Framework**: React Native with Expo
- **Language**: TypeScript 5+
- **Navigation**: React Navigation
- **State**: Same as web (Zustand)
- **UI**: React Native Paper or NativeBase
- **Calendar**: react-native-calendars

### External Services
- **Telephony**: Twilio Voice API
- **AI**: OpenAI API (GPT-4, TTS)
- **Storage**: AWS S3 (call recordings)
- **Email**: SendGrid
- **SMS**: Twilio Messaging
- **Calendar APIs**:
  - Google Calendar API
  - Microsoft Graph API
  - CalDAV (Apple iCloud)

### Infrastructure
- **Hosting**: Vercel (frontend) + AWS/Railway (backend)
- **Database**: Supabase (PostgreSQL + Auth + Storage)
- **CDN**: Cloudflare
- **Monitoring**: Sentry (errors) + DataDog (APM)
- **CI/CD**: GitHub Actions

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1-2)
- [ ] Set up monorepo structure (pnpm workspaces)
- [ ] Database schema implementation (Prisma)
- [ ] Core API scaffolding (Express + TypeScript)
- [ ] Authentication system (JWT)
- [ ] Basic CRUD for trainers, clients, locations

### Phase 2: Twilio Integration (Week 3)
- [ ] Phone number provisioning
- [ ] Basic IVR system
- [ ] Call recording & storage
- [ ] Configuration-driven IVR

### Phase 3: AI Conversation Engine (Week 4-5)
- [ ] OpenAI GPT-4 integration
- [ ] Conversation state management
- [ ] Flow registry implementation
- [ ] Scheduling flow (core)
- [ ] Info flow
- [ ] Prompt template system

### Phase 4: Scheduling Engine (Week 6)
- [ ] Availability management
- [ ] Conflict detection
- [ ] Appointment CRUD
- [ ] Time zone handling
- [ ] Buffer time logic

### Phase 5: Calendar Integration (Week 7-8)
- [ ] Google Calendar OAuth + sync
- [ ] Microsoft Outlook OAuth + sync
- [ ] Apple CalDAV setup
- [ ] Bidirectional sync engine
- [ ] Conflict resolution
- [ ] Webhook handlers

### Phase 6: Trainer Dashboard (Week 9-11)
- [ ] Calendar view (day/week/month)
- [ ] Appointment management UI
- [ ] Availability editor
- [ ] IVR flow designer (visual)
- [ ] Call transcript viewer
- [ ] Settings & configuration
- [ ] Mobile responsive design

### Phase 7: Mobile App (Week 12-14)
- [ ] React Native app setup
- [ ] Native calendar integration
- [ ] Core screens (calendar, appointments)
- [ ] Push notifications
- [ ] Offline support

### Phase 8: Extensibility & Polish (Week 15-16)
- [ ] Custom flow creator UI
- [ ] Webhook flow support
- [ ] Template system for notifications
- [ ] Analytics dashboard
- [ ] End-to-end testing
- [ ] Documentation

---

## Security Considerations

1. **API Security**
   - JWT with short expiration (15 min) + refresh tokens
   - Rate limiting per IP and per user
   - CORS whitelist
   - Input validation with Zod
   - SQL injection protection (Prisma ORM)

2. **Data Privacy**
   - Encrypt sensitive data at rest (calendar tokens, recordings)
   - GDPR compliance (data export, right to deletion)
   - Call recording consent (configurable per trainer)
   - PII minimization

3. **Twilio Security**
   - Webhook signature verification
   - IP whitelisting
   - Secure credential storage (environment variables)

4. **OAuth Security**
   - PKCE for mobile OAuth flows
   - Encrypted token storage
   - Automatic token refresh
   - Revocation handling

---

## Monitoring & Observability

### Key Metrics
- **Business Metrics**:
  - Appointments booked per day
  - Booking success rate (calls that result in appointments)
  - Average call duration
  - Trainer adoption rate

- **Technical Metrics**:
  - API response times (p50, p95, p99)
  - Database query performance
  - Calendar sync success rate
  - AI API latency
  - Error rates by endpoint

### Logging
- Structured logging (JSON format)
- Log levels: ERROR, WARN, INFO, DEBUG
- Correlation IDs for request tracing
- Sensitive data redaction

### Alerting
- Critical: API down, database connection lost
- High: High error rate, AI API failures
- Medium: Calendar sync failures
- Low: Performance degradation

---

## Next Steps

1. **Review this architecture document** - Provide feedback on any sections
2. **Prioritize features** - Which features are MVP vs. nice-to-have?
3. **Set up development environment** - Docker Compose for local development
4. **Begin implementation** - Start with Phase 1 (Foundation)

---

**Document Version**: 2.0
**Last Updated**: November 18, 2025
**Status**: Design Complete, Ready for Implementation
