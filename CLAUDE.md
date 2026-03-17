# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ES-CLM is a comprehensive Contract Lifecycle Management platform modeled after Ironclad. It covers the full contract lifecycle: intake requests, template-based drafting with variable substitution, clause library management, approval workflows with SLA tracking, AI-powered risk analysis, redlining/track changes, e-signatures, counterparty sharing, obligation tracking, renewal management, and analytics/reporting.

## Production Functionality by Module

### 1. Authentication & Workspace Management
- **Google OAuth SSO**: Users sign in via Google. On first login, a workspace is auto-created from the email domain (e.g. `@acme.com` → workspace "Acme"). The first user becomes workspace admin; subsequent users from the same domain are assigned as creators.
- **Role-Based Access (RBAC)**: Three roles — admin (full access), creator (create/edit contracts), viewer (read-only). Enforced on every API endpoint.
- **Workspace Isolation**: All data is scoped to the user's workspace. Users in workspace A cannot see workspace B's contracts, templates, clauses, or any other data. Enforced at the queryset level in BaseRBACViewSet.
- **User Management (Admin)**: Admins can list all users, change roles, activate/deactivate accounts, and search users.
- **Organization Management**: CRUD for counterparty organizations (vendors, clients) within a workspace. Tracks contract count per organization.

### 2. Contract Lifecycle Management
- **Contract Repository**: Searchable, filterable table of all contracts. Filter by status (draft/review/approved/executed/archived), category (NDA, MSA, SOW, etc.), and tags. Sortable by date, value.
- **4-Step Creation Wizard**: Step 1: contract details (title, status, category, value, dates, renewal, tags). Step 2: document upload (drag-drop, multi-file). Step 3: approval workflow (select template or build custom). Step 4: review & create.
- **Contract Categories**: NDA, MSA, SOW, Employment, Vendor, Lease, Licensing, Partnership, Other.
- **Tags**: Color-coded tags (M2M) for flexible contract classification. Admin-managed per workspace.
- **Contract Cloning**: One-click duplicate of any contract (copies all fields, tags, resets to draft).
- **Status Progression**: Buttons on contract detail to advance status (Submit for Review → Approve → Mark Executed → Archive). Status changes logged in audit trail with notifications to owner.
- **Renewal Tracking**: Contracts can have renewal_date, auto_renew flag, and renewal_notice_days. Renewal calendar view shows upcoming renewals with urgency badges. Celery task sends alerts within the notice window.
- **Expiration Alerts**: Dashboard shows contracts expiring within 30 days. Daily Celery task notifies owners.
- **Bulk Operations**: Multi-select contracts → batch status change or delete. CSV export of filtered contract list.
- **Custom Fields**: Admins define custom metadata fields (text, number, date, boolean, select, multiselect, URL, email) per workspace. Values stored per contract via CustomFieldValue. Bulk set endpoint for efficiency.

### 3. Document Management
- **Upload & Storage**: PDF, DOCX, DOC files. Drag-drop or click-to-browse. Local filesystem (dev) or Google Cloud Storage (prod). Auto-versioning when same filename uploaded to same contract.
- **Text Extraction**: Automatic on upload — pdfplumber for text-based PDFs, python-docx for DOCX. OCR fallback via Google Cloud Vision for scanned/image PDFs (triggers when pdfplumber extracts < 50 chars).
- **Content Hashing**: SHA-256 hash computed on upload for deduplication detection.
- **In-App Preview**: PDF files render in an iframe modal with fullscreen toggle. DOCX shows download prompt. File type badge and metadata displayed.
- **Version Comparison**: Select two documents → unified diff view with green (additions) and red (deletions) highlighting. Uses Python difflib on extracted text.

### 4. AI Intelligence
- **Contract Summarization**: On document upload, Celery task sends extracted text to Vertex AI Gemini 1.5 Pro. Returns plain-text summary of purpose, obligations, and key dates. Displayed in contract detail under "AI Summary".
- **Semantic Search**: Summary text embedded via textembedding-gecko@003 (768-dim vectors). Stored in pgvector column. Search queries embedded at runtime, matched via L2 distance. Top 10 results returned. Falls back to full-text search if Vertex AI unavailable.
- **Full-Text Document Search**: Searches across contract titles, summaries, AND document extracted_text. Returns contracts with matching text snippets highlighted. Three-tier fallback: semantic → fulltext → basic title search.
- **AI Clause Detection & Risk Analysis**: After summarization, a second Celery task sends text to Gemini with structured JSON prompt. Identifies clauses across 14 types (indemnification, termination, IP rights, etc.), assigns risk levels (low/medium/high/critical) with explanations, and computes aggregate risk score (0-100). Results stored as ContractClause records. Risk score displayed as badge on contract detail and in dashboard.
- **Risk Dashboard**: SVG circular gauge showing risk score with color gradient. List of detected clauses as cards with type badge, text snippet, risk level, and AI explanation.

### 5. Contract Templates & Drafting
- **Contract Templates**: Admin-created templates with name, description, category, rich-text content (via TipTap editor), and defined variables. Grid view with search and category filter.
- **Template Variables**: Each template defines variables with name, type (text/number/date/select), and default value. Variables used as `{{Variable_Name}}` placeholders in content.
- **Variable Substitution ("Use Template")**: When using a template, a form presents all defined variables with appropriate input types. Live preview shows content with variables replaced in real-time. On submit, backend performs regex substitution and creates a new contract with populated content.
- **Clause Library**: Searchable library of reusable clauses organized by category (indemnification, termination, confidentiality, etc.). Each clause has title, content, standard/custom badge. Copy-to-clipboard for easy insertion into the editor.
- **Rich Text Editor**: TipTap-based editor with bold, italic, strike, H1/H2, bullet/ordered lists, and a "Insert Variable" button that prompts for a variable name and inserts `{{Name}}` syntax.

### 6. Approval Workflows
- **Workflow Templates**: Admin-designed reusable templates with sequential approval steps. Each step has a name, approver role (legal/finance/executive/admin), step type (approval/review/signature).
- **Conditional Steps**: Steps can have conditions evaluated at instantiation (e.g., "require executive approval only if contract value > $100,000"). Conditions use field/operator/value logic with AND/OR grouping. Fields: contract_value, contract_status, document_count.
- **SLA Tracking**: Template steps can define `sla_hours`. When instantiated, a deadline timestamp is computed. WorkflowStep has `is_sla_breached` property. Celery task checks every 30 minutes and notifies owners of overdue steps.
- **Approval Flow**: Each step shows status (pending/approved/rejected) with approve/reject buttons. Comments captured on each action. When all steps approved, contract auto-transitions to "approved" status. Rejection logs reason in audit trail.
- **Auto-Complete**: All workflow steps approved → contract status automatically set to `approved`. Notifications sent to contract owner.

### 7. E-Signatures
- **Signature Requests**: Contract owner sends a signature request to one or more users. Each signer gets an individual Signature record. Notification sent to each signer.
- **Signing Flow**: Signer types their name, checks consent checkbox ("I agree to sign this document electronically"). IP address and timestamp captured on sign.
- **Decline**: Signers can decline with the entire request marked as declined. Requester notified.
- **Auto-Execute**: When all signatures on a request are collected, contract status auto-transitions to "executed". Audit trail and notification created.

### 8. Redlining / Track Changes
- **Redline Sessions**: Users create named sessions (e.g., "Legal Review Round 1") on a contract. Each session stores the original HTML for reference.
- **Change Suggestions**: Three types — insertion (add new text), deletion (remove text), replacement (change text). Each suggestion has original_text, suggested_text, comment, and position. Suggestions shown with red strikethrough (deletions) and green highlights (insertions).
- **Accept/Reject Per Suggestion**: Each suggestion can be individually accepted or rejected. Resolved by user and timestamp recorded.
- **Accept All / Reject All**: Bulk actions on all pending suggestions. "Accept All" applies the revised HTML to the contract content. Session marked as resolved.

### 9. Counterparty / External Sharing
- **Share Links**: Generate a unique token-based URL for external parties. Configure permission level: view only, view & comment, or view/comment/suggest changes. Optional expiration date.
- **Public Access**: External parties access contracts via `/shared/{token}` without needing an account. See contract details, summary, and document list.
- **External Comments**: External parties with comment permission can post comments attributed to their name/email. Comments stored separately as ExternalComment. Contract owner notified of each external comment.
- **Access Tracking**: Each share link tracks access count and last accessed timestamp. Links can be revoked by the contract owner.

### 10. Contract Intake / Request Portal
- **Intake Form Builder (Admin)**: Admins create request forms with a dynamic field builder. Each field has name, label, type (text/number/date/email/textarea/select), required flag, and options (for select). Forms can link to a contract template (for auto-population) and a workflow template (for auto-routing).
- **Request Submission (User)**: Business users browse active intake forms, fill out the dynamic form, and submit. On submission, a contract is auto-created in draft status with data mapped from the form fields. If a workflow template is linked, an approval workflow is auto-instantiated.
- **Submission Tracking**: Users see their previous submissions with status badges (submitted/in_review/approved/rejected/completed). Admins can approve or reject submissions.

### 11. Obligation & Reminder Management
- **Obligation Tracking**: Create obligations tied to contracts with title, description, due date, status (pending/in_progress/completed/overdue), and assignee.
- **Quick Actions**: Inline "Start" (pending → in_progress) and "Complete" (in_progress → completed) buttons. Full edit modal for all fields. Delete with confirmation.
- **Status Filtering**: Filter obligation list by status.
- **Reminders**: Create reminders on obligations with trigger dates. Daily Celery task checks for due reminders and sends in-app + email notifications to assignees.

### 12. Comments & Collaboration
- **Threaded Comments**: Post comments on contracts. Supports nested replies (self-referential parent FK). Each comment shows user avatar (colored circle with initial), username, timestamp, and content.
- **Audit Trail / Activity Feed**: Every contract action is logged — creation, status changes, document uploads, comments, approvals, rejections, signatures, amendments. Timeline view with color-coded dots per action type. CSV export for compliance.
- **Amendments**: Create amendment records on contracts with title, reason, and effective date. Amendment history shown in the Amendments tab. Logged in audit trail.

### 13. Negotiation Playbooks
- **Playbook Management**: Admin creates playbooks scoped to contract categories (e.g., "NDA Negotiation Playbook"). Each playbook contains entries organized by clause type.
- **Position Levels**: Each entry has a position — preferred (green), acceptable (blue), fallback (amber), walk away (red). Provides guidance text and sample clause language for each position.
- **Contextual Lookup**: API endpoint `/playbooks/for_clause/?clause_type=X&category=Y` returns relevant playbook entries for a specific clause type during negotiation.

### 14. Notifications
- **In-App Notifications**: Bell icon in navbar with unread count badge. Dropdown shows recent notifications. Full notification center page with type filtering and mark-as-read.
- **Notification Types**: approval_required, approval_completed, comment, document_uploaded, contract_expiring, obligation_due, renewal_upcoming, risk_alert, status_change, signature_required, signature_completed.
- **Email Notifications**: HTML-formatted emails sent via Django mail. Styled templates for approval requests, comments, and general notifications. Users configure preferences (email_on_approval, email_on_comment, email_on_expiry, email_on_obligation).
- **Polling**: Frontend polls for unread count every 30 seconds.

### 15. Analytics & Reporting
- **Dashboard KPIs**: Total contracts, executed value, pipeline value, expiring soon (30 days), renewals due, high-risk count.
- **Charts**: Status distribution (donut), monthly trends (dual-axis line: count + value), contracts by organization (horizontal bar), risk distribution (donut), category distribution (bar).
- **Pre-Built Reports**: Contract Summary (CSV download), Audit Trail (CSV download), Contract Trends (data table), Contracts by Organization (data table), Risk Summary (data table).
- **CSV Export**: Contract list exportable as CSV with all fields. Audit trail exportable as CSV filtered by contract.

### 16. Administration
- **User Management**: List all workspace users. Change roles (admin/creator/viewer). Activate/deactivate accounts. Search by name/email.
- **Organization Management**: CRUD for counterparty organizations. Shows contract count per org.
- **Webhook Integrations**: Register outbound webhooks with URL, HMAC secret, and event subscriptions (10 event types). Test webhook delivery. View delivery log with response status and payload.
- **Bulk Import**: Drag-drop multiple PDF/DOCX files. Each file auto-creates a contract + document. Text extraction and AI processing triggered for each. Results summary with success/error counts.
- **Batch Generation**: Provide a template ID and array of variable sets. Creates one contract per entry with variable substitution. Mail-merge style bulk contract generation.
- **Per-Contract Access Controls**: Grant specific users view/edit/manage permissions on individual contracts beyond their role-based access.

### 17. Search
- **Semantic Search**: Vertex AI embeddings + pgvector L2 distance. Searches against contract summary embeddings for meaning-based results.
- **Full-Text Search**: Searches across contract titles, summaries, and all document extracted_text content. Returns snippets showing the match context.
- **Three-Tier Fallback**: UI tries semantic search first → falls back to full-text search → falls back to basic title/status search. Ensures search always works even without AI infrastructure.

### 18. Mobile Experience
- **Responsive Navigation**: Hamburger menu (visible on small screens) slides out a full-height sidebar with all navigation links. Admin section conditionally shown based on role. Backdrop overlay, escape key to close, body scroll lock.
- **My Tasks Dashboard**: Personal view showing pending approvals (with SLA badges), obligations due, and pending signature requests. Quick action buttons for approve/reject/start/complete/sign.

## Tech Stack

### Backend
- **Language**: Python 3.11
- **Framework**: Django 4.2 + Django REST Framework 3.16
- **Database**: PostgreSQL 15 with pgvector extension (semantic search)
- **Async/Queue**: Celery 5.6 + Redis 7 (broker), Django Celery Results (backend)
- **AI/ML**: Google Cloud Vertex AI (Gemini 1.5 Pro for summarization/clause analysis, textembedding-gecko@003 for 768-dim embeddings)
- **Auth**: django-allauth (Google OAuth + email), session-based with CSRF
- **Document Processing**: pdfplumber (PDF), python-docx (DOCX), Google Cloud Vision (OCR fallback)
- **API Docs**: drf-spectacular (OpenAPI at `/api/schema/`)
- **Storage**: Local filesystem (dev), Google Cloud Storage (prod via django-storages)

### Frontend
- **Framework**: React 18.3 + TypeScript 5.6
- **Build**: Vite 5.4
- **Styling**: Tailwind CSS 4.2 + @tailwindcss/typography
- **Icons**: @heroicons/react 2.2 (24/outline set)
- **Charts**: Recharts 3.8 (PieChart, LineChart, BarChart)
- **Rich Text**: TipTap 3.20 (StarterKit + Placeholder + Mention)
- **HTTP**: Axios 1.13 with CSRF token interceptor
- **Dates**: date-fns 4.1
- **Router**: react-router-dom 7.13 (installed, state-based nav used currently)

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **CI/CD**: GitHub Actions (`.github/workflows/`)
- **Production**: Google Cloud Run + Container Registry
- **Secrets**: Google Secret Manager (prod), .env files (dev)
- **Database Image**: `ankane/pgvector:v0.4.2`

## Development Commands

### Docker (full stack)
```bash
docker-compose up -d          # Start all services (db, redis, backend, celery, frontend)
docker-compose down           # Stop all services
docker-compose logs -f <svc>  # Tail logs (backend, frontend, celery_worker)
```

### Backend
```bash
cd backend && source venv/bin/activate
python manage.py runserver 0.0.0.0:8000
python manage.py migrate
python manage.py makemigrations
python manage.py createsuperuser
python manage.py test                        # All tests
python manage.py test contracts.tests        # Single app
celery -A config worker -l info              # Celery worker
celery -A config beat -l info                # Celery Beat (scheduled tasks)
```

### Frontend
```bash
cd frontend
npm run dev       # Dev server with HMR on :5173
npm run build     # Production build (tsc -b && vite build)
npm run lint      # ESLint
```

## Architecture

### Backend Structure (`/backend`)

**Django project config** — `config/` (settings, urls, celery, wsgi/asgi)

**Core app** — `core/`
- `models.py` — Workspace, User (extends AbstractUser with workspace FK + role), Organization
- `views.py` — WorkspaceViewSet, UserViewSet (with me/deactivate/activate/change_role), OrganizationViewSet (workspace-scoped)
- `adapters.py` — Custom allauth adapter: auto-creates workspace from Google email domain, first user = admin
- `permissions.py` — IsAdminRole, IsCreatorOrAdminRole, IsViewerOrHigherRole

**Contracts app** — `contracts/` (models split into domain files, all imported at bottom of `models.py`)

| File | Models | Purpose |
|------|--------|---------|
| `models.py` | Contract, Document | Core contract + document with embeddings |
| `workflow_models.py` | ApprovalWorkflow, WorkflowStep, AuditTrail | Approval flow with SLA, audit logging |
| `workflow_template_models.py` | WorkflowTemplate, WorkflowTemplateStep, StepCondition | Reusable workflow templates with conditions |
| `obligation_models.py` | Obligation, Reminder | Obligation tracking with reminders |
| `tag_models.py` | Tag | M2M tags for contracts |
| `template_models.py` | ContractTemplate, ClauseLibrary | Document templates + clause library |
| `comment_models.py` | Comment | Threaded comments (self-referential) |
| `amendment_models.py` | Amendment | Contract amendment tracking |
| `notification_models.py` | Notification, NotificationPreference | In-app + email notifications |
| `risk_models.py` | ContractClause | AI-detected clauses with risk levels |
| `signature_models.py` | SignatureRequest, Signature | E-signature workflow |
| `redline_models.py` | RedlineSession, RedlineSuggestion | Track changes / redlining |
| `share_models.py` | ContractShare, ExternalComment | Token-based external sharing |
| `intake_models.py` | IntakeForm, IntakeSubmission | Self-service contract request forms |
| `custom_field_models.py` | CustomFieldDefinition, CustomFieldValue | User-defined metadata fields |
| `playbook_models.py` | Playbook, PlaybookEntry | Negotiation playbooks |
| `access_models.py` | ContractAccess | Per-contract access controls |
| `webhook_models.py` | Webhook, WebhookDelivery | Outbound webhook integrations |

**Key backend files:**
- `views.py` — All ViewSets (~1550 lines), extends BaseRBACViewSet with auto workspace scoping
- `tasks.py` — Celery tasks: extract_contract_details, analyze_contract_clauses, process_daily_reminders, check_contract_expirations, check_renewal_alerts, check_sla_breaches
- `extraction.py` — PDF (pdfplumber), DOCX (python-docx), OCR (Cloud Vision) text extraction
- `notification_utils.py` — create_notification() with HTML email templates
- `webhook_utils.py` — dispatch_webhook() with HMAC signing

### Frontend Structure (`/frontend/src`)

**Entry**: `main.tsx` → `App.tsx` (17 views, mobile nav, notification bell, user profile dropdown)

**Components** (27 total):

| Component | Purpose |
|-----------|---------|
| `Dashboard.tsx` | 6 KPI cards, 4 charts (status pie, trends line, org bar, risk pie, category bar) |
| `ContractList.tsx` | Table with filters, tags, bulk operations, CSV export, 4-step creation wizard |
| `ContractDetail.tsx` | Full view with 8 tabs: Comments, Activity, Risk, Signatures, Amendments, Redline, Sharing |
| `TemplateManager.tsx` | Template CRUD with variable builder, live preview variable substitution |
| `ClauseLibrary.tsx` | Clause CRUD with category filter, copy-to-clipboard |
| `ContractEditor.tsx` | TipTap rich text editor with toolbar + variable insertion |
| `ObligationTracker.tsx` | Obligation CRUD with quick status buttons, edit/delete, status filter |
| `RenewalCalendar.tsx` | Expiration/renewal tracking with urgency badges |
| `WorkflowDesigner.tsx` | Workflow template builder with conditional step logic |
| `CommentThread.tsx` | Threaded comments with avatars, inline replies |
| `ActivityFeed.tsx` | Color-coded audit timeline with CSV export |
| `RiskDashboard.tsx` | SVG risk gauge + AI clause cards with risk levels |
| `SignaturePanel.tsx` | E-signature request/sign/decline flow |
| `RedlineEditor.tsx` | Track changes: sessions, suggestions (insert/delete/replace), accept/reject |
| `SharePanel.tsx` | External sharing with token links, permission levels, access tracking |
| `NotificationBell.tsx` | Navbar bell with unread badge, dropdown, 30s polling |
| `NotificationCenter.tsx` | Full notification list with type filtering |
| `AdminPanel.tsx` | User management (role change, activate/deactivate) + Organization CRUD |
| `IntakeFormBuilder.tsx` | Admin: create intake forms with dynamic field builder |
| `IntakeFormView.tsx` | User: fill out intake forms, view submissions |
| `PlaybookManager.tsx` | Negotiation playbook CRUD with position levels per clause type |
| `BulkImport.tsx` | Multi-file drag-drop import with progress and results |
| `ReportBuilder.tsx` | 5 pre-built reports (CSV downloads + data tables) |
| `DocumentPreview.tsx` | Modal PDF viewer (iframe) with fullscreen toggle |
| `VersionCompare.tsx` | Side-by-side document diff with color highlighting |
| `MyTasks.tsx` | Personal dashboard: pending approvals, obligations, signatures |
| `MobileNav.tsx` | Hamburger menu with slide-out sidebar for mobile |
| `SearchBar.tsx` | Semantic search → fulltext search → basic search (3-tier fallback) |

### API Endpoints

All registered via DRF router at `/api/`. Key custom actions:

**Contracts**: `semantic_search`, `fulltext_search`, `analytics`, `analytics_trends`, `analytics_by_org`, `export` (CSV), `bulk_update_status`, `clone`
**Documents**: `compare` (version diff)
**Workflow Steps**: `approve`, `reject`
**Workflow Templates**: `instantiate` (with conditional evaluation)
**Contract Templates**: `instantiate` (with variable substitution)
**Notifications**: `mark_read`, `mark_all_read`, `unread_count`
**Signatures**: `sign`, `decline`; Requests: `send`
**Redline Sessions**: `accept_all`, `reject_all`; Suggestions: `accept`, `reject`
**Contract Shares**: `revoke`; Shared (public): `comment`
**Intake Submissions**: `approve`, `reject`
**Playbooks**: `for_clause` (contextual lookup)
**Webhooks**: `test`
**Custom Field Values**: `bulk_set`
**Bulk Import**: `upload`
**Batch Generate**: `generate`

### Authentication & Authorization

- **Google OAuth**: django-allauth at `/accounts/google/login/`. Custom adapter auto-creates workspace from email domain (user@company.com → workspace "Company"). First user in workspace = admin.
- **Session auth**: DRF SessionAuthentication. Frontend sends CSRF token via `X-CSRFToken` header (interceptor in `api/client.ts`).
- **RBAC**: admin > creator > viewer. Enforced via BaseRBACViewSet.get_permissions().
- **Workspace isolation**: BaseRBACViewSet.get_queryset() auto-filters by user.workspace for models with workspace or contract.workspace FK.
- **Per-contract ACLs**: ContractAccess model for fine-grained view/edit/manage per user.

### AI Pipeline

1. Document uploaded → `DocumentViewSet.perform_create()` extracts text (PDF/DOCX/OCR)
2. Triggers `extract_contract_details_task` (Celery) → Vertex AI Gemini summarization → embedding generation
3. Chains `analyze_contract_clauses_task` → AI detects 14 clause types, assigns risk levels, computes risk_score (0-100)
4. Semantic search uses pgvector L2Distance on 768-dim embeddings

### Scheduled Tasks (Celery Beat)

| Task | Schedule | Purpose |
|------|----------|---------|
| `process_daily_reminders` | Daily 8:00 | Send obligation reminder notifications |
| `check_contract_expirations` | Daily 9:00 | Alert on contracts expiring within 30 days |
| `check_renewal_alerts` | Daily 9:30 | Alert on upcoming renewal dates |
| `check_sla_breaches` | Every 30 min | Flag overdue workflow steps |

### Database

- PostgreSQL 15 with pgvector extension
- Docker maps port **5433** → 5432 (local `.env` uses `POSTGRES_PORT=5433`)
- All models use UUID primary keys
- Migrations: 0001-0014 (14 migration files)

### Key Environment Variables

```
# Database
POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST, POSTGRES_PORT

# Redis/Celery
REDIS_URL, CELERY_BROKER_URL

# AI
VERTEX_AI_PROJECT, VERTEX_AI_LOCATION (+ GCP credentials)

# Storage
USE_GCS (True for Cloud Storage), GS_BUCKET_NAME

# Email
EMAIL_BACKEND (django.core.mail.backends.smtp.EmailBackend for prod)
EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD

# Auth
GCP_PROJECT (enables Secret Manager)
```

### Model Patterns (follow when adding new models)

- UUID primary keys: `id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)`
- Timestamps: `created_at = models.DateTimeField(auto_now_add=True)`, `updated_at = models.DateTimeField(auto_now=True)`
- ForeignKeys use meaningful `related_name` values
- New model files: create `<domain>_models.py` + `<domain>_serializers.py`, import at bottom of `contracts/models.py`
- Serializers: `fields = '__all__'`, computed `*_name` fields for FK display via `source='fk.field'`
- ViewSets: extend `BaseRBACViewSet` for auto RBAC + workspace scoping

## Contract Status Flow

`draft` → `review` → `approved` → `executed` → `archived`

Auto-transitions: all workflow steps approved → contract status set to `approved`; all signatures collected → status set to `executed`.

## Deployment

- CI/CD: GitHub Actions (`.github/workflows/deploy.yml`, `deploy-staging.yml`)
- Production: Google Cloud Run (us-central1)
- Build: `docker compose build` → push to Container Registry → deploy to Cloud Run
- Secrets: Google Secret Manager (`GCP_PROJECT` env var enables it)
- CORS: configured for `localhost:5173` (add production origins as needed)

## TypeScript Config

Strict mode: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. Target ES2020. Build: `tsc -b && vite build`.
