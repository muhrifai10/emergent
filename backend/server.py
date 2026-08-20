import os
import uuid
import asyncio
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional

import httpx
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
from templates_data import TEMPLATES

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']
AI_PROVIDER = os.environ.get('AI_PROVIDER', 'openai')
AI_MODEL = os.environ.get('AI_MODEL', 'gpt-5.4')
ADMIN_EMAILS = [e.strip().lower() for e in os.environ.get('ADMIN_EMAILS', '').split(',') if e.strip()]

PLANS = {
    "free": {"name": "Free", "max_projects": 5, "monthly_generations": 20},
    "pro": {"name": "Pro", "max_projects": None, "monthly_generations": None},
    "enterprise": {"name": "Enterprise", "max_projects": None, "monthly_generations": None},
}

AUTH_API = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ---------- Models ----------
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None


class SessionRequest(BaseModel):
    session_id: str


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = ""
    product_type: str = ""
    target_users: str = ""
    business_goal: str = ""
    main_problem: str = ""
    desired_features: str = ""
    preferred_technology: str = ""
    design_preference: str = ""
    auth_requirement: str = ""
    payment_requirement: str = ""
    integrations: str = ""
    deployment_preference: str = ""
    additional_requirements: str = ""


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    product_type: Optional[str] = None
    target_users: Optional[str] = None
    business_goal: Optional[str] = None
    main_problem: Optional[str] = None
    desired_features: Optional[str] = None
    preferred_technology: Optional[str] = None
    design_preference: Optional[str] = None
    auth_requirement: Optional[str] = None
    payment_requirement: Optional[str] = None
    integrations: Optional[str] = None
    deployment_preference: Optional[str] = None
    additional_requirements: Optional[str] = None


class GenerateRequest(BaseModel):
    language: str = "id"


class PrdUpdate(BaseModel):
    content: str


class ShareToggle(BaseModel):
    enabled: bool


class AdminUserUpdate(BaseModel):
    plan: Optional[str] = None
    role: Optional[str] = None
    suspended: Optional[bool] = None


class TemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    tagline: str = ""
    icon: str = "sparkles"
    prefill: dict = {}


class ManualPaymentSettingsUpdate(BaseModel):
    bank_name: str = Field(min_length=1, max_length=80)
    account_number: str = Field(min_length=1, max_length=80)
    account_holder: str = Field(min_length=1, max_length=120)
    pro_price: int = Field(ge=0)
    pro_duration_days: int = Field(default=30, ge=1, le=3650)
    instructions: str = Field(default="", max_length=1000)


class ManualPaymentSubmission(BaseModel):
    sender_name: str = Field(min_length=1, max_length=120)
    sender_bank: str = Field(default="", max_length=80)
    transfer_reference: str = Field(default="", max_length=160)
    transfer_at: str = Field(min_length=1, max_length=40)
    notes: str = Field(default="", max_length=1000)


class PaymentReview(BaseModel):
    status: str
    rejection_reason: str = Field(default="", max_length=500)


# ---------- Auth ----------
def get_session_token(request: Request) -> str:
    token = request.cookies.get("session_token")
    if token:
        return token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:]
    raise HTTPException(status_code=401, detail="Not authenticated")


def as_utc_datetime(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


async def ensure_active_plan(user: dict) -> dict:
    if user.get("plan") != "pro" or not user.get("pro_expires_at"):
        return user
    if as_utc_datetime(user["pro_expires_at"]) > datetime.now(timezone.utc):
        return user
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"plan": "free"}, "$unset": {"pro_expires_at": ""}},
    )
    user["plan"] = "free"
    user.pop("pro_expires_at", None)
    return user


async def get_current_user(request: Request) -> dict:
    token = get_session_token(request)
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    if as_utc_datetime(session["expires_at"]) < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    if user.get("suspended"):
        raise HTTPException(status_code=403, detail="Account suspended")
    return await ensure_active_plan(user)


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@api_router.post("/auth/session")
async def create_session(body: SessionRequest, response: Response):
    async with httpx.AsyncClient() as hc:
        resp = await hc.get(AUTH_API, headers={"X-Session-ID": body.session_id})
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session id")
    data = resp.json()
    is_admin = data["email"].lower() in ADMIN_EMAILS
    existing = await db.users.find_one({"email": data["email"]}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        updates = {"name": data.get("name", ""), "picture": data.get("picture")}
        if is_admin:
            updates["role"] = "admin"
        await db.users.update_one({"user_id": user_id}, {"$set": updates})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": data["email"],
            "name": data.get("name", ""),
            "picture": data.get("picture"),
            "role": "admin" if is_admin else "user",
            "plan": "free",
            "suspended": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    session_token = data["session_token"]
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    response.set_cookie(
        key="session_token", value=session_token, httponly=True,
        secure=True, samesite="none", path="/", max_age=7 * 24 * 3600,
    )
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return user


@api_router.get("/auth/me")
async def auth_me(user: dict = Depends(get_current_user)):
    return user


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ---------- Projects ----------
def project_context(p: dict) -> str:
    fields = [
        ("Project Name", p.get("name")),
        ("Description", p.get("description")),
        ("Product Type", p.get("product_type")),
        ("Target Users", p.get("target_users")),
        ("Business Goal", p.get("business_goal")),
        ("Main Problem", p.get("main_problem")),
        ("Desired Features", p.get("desired_features")),
        ("Preferred Technology", p.get("preferred_technology")),
        ("Design Preference", p.get("design_preference")),
        ("Authentication Requirement", p.get("auth_requirement")),
        ("Payment Requirement", p.get("payment_requirement")),
        ("Third-party Integrations", p.get("integrations")),
        ("Deployment Preference", p.get("deployment_preference")),
        ("Additional Requirements", p.get("additional_requirements")),
    ]
    return "\n".join(f"- {k}: {v}" for k, v in fields if v)


@api_router.post("/projects")
async def create_project(body: ProjectCreate, user: dict = Depends(get_current_user)):
    plan = PLANS.get(user.get("plan", "free"), PLANS["free"])
    if plan["max_projects"] is not None:
        count = await db.projects.count_documents({"user_id": user["user_id"]})
        if count >= plan["max_projects"]:
            raise HTTPException(status_code=403, detail=f"Batas plan {plan['name']} tercapai ({plan['max_projects']} project). Upgrade untuk project tanpa batas.")
    doc = body.model_dump()
    doc.update({
        "id": str(uuid.uuid4()),
        "user_id": user["user_id"],
        "prd_status": "none",
        "prompt_status": "none",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    })
    await db.projects.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/projects")
async def list_projects(user: dict = Depends(get_current_user)):
    return await db.projects.find({"user_id": user["user_id"]}, {"_id": 0}).sort("updated_at", -1).to_list(200)


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user: dict = Depends(get_current_user)):
    p = await db.projects.find_one({"id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    return p


@api_router.put("/projects/{project_id}")
async def update_project(project_id: str, body: ProjectUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.projects.update_one({"id": project_id, "user_id": user["user_id"]}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    return await db.projects.find_one({"id": project_id}, {"_id": 0})


@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user: dict = Depends(get_current_user)):
    result = await db.projects.delete_one({"id": project_id, "user_id": user["user_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.prd_documents.delete_many({"project_id": project_id})
    await db.ai_prompts.delete_many({"project_id": project_id})
    return {"ok": True}


@api_router.get("/stats")
async def get_stats(user: dict = Depends(get_current_user)):
    uid = user["user_id"]
    total_projects = await db.projects.count_documents({"user_id": uid})
    total_prds = await db.prd_documents.count_documents({"user_id": uid})
    total_prompts = await db.ai_prompts.count_documents({"user_id": uid})
    total_generations = await db.usage_records.count_documents({"user_id": uid})
    recent = await db.projects.find({"user_id": uid}, {"_id": 0}).sort("updated_at", -1).to_list(5)
    return {
        "total_projects": total_projects,
        "total_prds": total_prds,
        "total_prompts": total_prompts,
        "total_generations": total_generations,
        "recent_projects": recent,
    }


# ---------- AI Generation ----------
PRD_SYSTEM = """You are PRD CreativeAI — a senior product manager, software architect, and technical writer.
You produce professional, production-grade Product Requirements Documents in clean Markdown.
Be specific and actionable: real page specs, real database tables with fields/types, real API endpoints with request/response shapes.
Never use placeholder text like 'TBD' or 'lorem ipsum'. If information is missing, make the safest reasonable assumption and list it under Assumptions."""

PRD_SECTIONS = """## 1. Product Overview
## 2. Product Vision
## 3. Problem Statement
## 4. Goals
## 5. Non Goals
## 6. Target Users
## 7. User Personas
## 8. User Journey
## 9. User Stories
## 10. Functional Requirements
## 11. Non Functional Requirements
## 12. Features
## 13. Frontend Requirements
## 14. Backend Requirements
## 15. Database Requirements
## 16. API Requirements
## 17. Authentication & Authorization
## 18. Payment Requirements
## 19. Third Party Integrations
## 20. Notification System
## 21. File Upload Requirements
## 22. Admin Dashboard Requirements
## 23. Security Requirements
## 24. Performance Requirements
## 25. SEO Requirements
## 26. Accessibility Requirements
## 27. Error Handling
## 28. Logging & Monitoring
## 29. Testing Strategy
## 30. Deployment Strategy
## 31. Environment Variables
## 32. Recommended Tech Stack
## 33. System Architecture
## 34. Database Schema
## 35. API Specification
## 36. Frontend Page Specification
## 37. Backend Module Specification
## 38. Integration Specification
## 39. Development Roadmap
## 40. Acceptance Criteria
## 41. Risks
## 42. Assumptions"""

PROMPT_SYSTEM = """You are PRD CreativeAI's Agent Prompt Generator.
You write extremely detailed implementation prompts for AI coding agents (Claude Code, Cursor, Codex, Windsurf, etc.).
The prompt you output MUST enforce a strict phased workflow: PHASE 1 FRONTEND -> PHASE 2 BACKEND -> PHASE 3 INTEGRATION.
The agent must NEVER work on a later phase before the previous phase is complete, and must produce a COMPLETION REPORT after each phase.
Output pure Markdown, ready to copy-paste into a coding agent."""


def prd_user_prompt(project: dict, language: str) -> str:
    lang = "Bahasa Indonesia" if language == "id" else "English"
    return f"""Generate a complete Product Requirements Document in {lang} for the following project.

PROJECT REQUIREMENTS:
{project_context(project)}

RULES:
- Start with: # Product Requirements Document — {project.get('name')}
- Include ALL 42 sections below, in exact order, using these exact heading levels:
{PRD_SECTIONS}
- Section 34 (Database Schema): markdown tables per entity with columns: field, type, nullable, default, index/unique, relation.
- Section 35 (API Specification): each endpoint with method, URL, auth requirement, request body, validation, success response, error responses.
- Section 36 (Frontend Page Specification): for each page include URL, purpose, user role, layout, components, forms, validation, loading/empty/error states, responsive behavior, API dependencies.
- Section 39 (Development Roadmap): phased as FRONTEND -> BACKEND -> INTEGRATION.
- Mark unclear items with "⚠ Needs Clarification" plus the assumption used.
- Be concise per section but complete — this document must be directly usable by developers."""


def agent_prompt_user_prompt(project: dict, prd_content: str, language: str) -> str:
    lang = "Bahasa Indonesia" if language == "id" else "English"
    return f"""Generate the AI Coding Agent Implementation Prompt in {lang} for this project.

PROJECT:
{project_context(project)}

PRD (source of truth):
{prd_content[:60000]}

The output prompt MUST contain these sections in order:
# ROLE
# PROJECT CONTEXT
# PRODUCT REQUIREMENTS
# TECH STACK
# DEVELOPMENT RULES
# ARCHITECTURE
# FILE STRUCTURE
# DATABASE
# API
# FRONTEND REQUIREMENTS
# BACKEND REQUIREMENTS
# INTEGRATION REQUIREMENTS
# TESTING
# SECURITY
# DEPLOYMENT
# IMPLEMENTATION PHASES

IMPLEMENTATION PHASES rules (mandatory, verbatim intent):
- PHASE 1 — FRONTEND: read PRD, build architecture, routing, layouts, pages, components, forms, validation, responsive UI, all states, use mock data. Backend work is FORBIDDEN until frontend is done. End with a FRONTEND COMPLETION REPORT (pages, components, routes, states, responsive verification, known issues).
- PHASE 2 — BACKEND: database schema, migrations, models, auth, authorization, services, controllers, validation, API, business logic, logging, tests. End with BACKEND COMPLETION REPORT.
- PHASE 3 — INTEGRATION: API integration, auth integration, forms, CRUD, error handling, loading states, pagination, search, AI/payment/third-party integration if needed, E2E testing. End with INTEGRATION COMPLETION REPORT.

DEVELOPMENT RULES must include: never work on all phases at once, never delete existing functionality without reason, record every assumption, no duplicate components/APIs, reusable components, clean architecture, validate all inputs, never hardcode secrets, use env variables, never store API keys in frontend, verify after each phase.
Make it detailed enough that a coding agent can start immediately."""


# In-memory generation jobs: survives proxy timeouts; clients poll for progress.
GENERATION_JOBS: dict = {}


async def run_generation_job(job_id: str, generation_type: str, project: dict, user: dict, system_msg: str, user_msg: str, language: str):
    job = GENERATION_JOBS[job_id]
    project_id = project["id"]
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"{generation_type}-{project_id}-{uuid.uuid4().hex[:8]}",
            system_message=system_msg,
        ).with_model(AI_PROVIDER, AI_MODEL)
        async for ev in chat.stream_message(UserMessage(text=user_msg)):
            if isinstance(ev, TextDelta):
                job["content"] += ev.content
            elif isinstance(ev, StreamDone):
                break
        content = job["content"]
        if len(content.strip()) < 200:
            raise ValueError("AI output too short / invalid")
        now = datetime.now(timezone.utc).isoformat()
        if generation_type == "prd":
            version = await db.prd_documents.count_documents({"project_id": project_id}) + 1
            await db.prd_documents.insert_one({
                "id": str(uuid.uuid4()), "project_id": project_id, "user_id": user["user_id"],
                "content": content, "version": version, "language": language,
                "edited": False, "created_at": now,
            })
            await db.projects.update_one({"id": project_id}, {"$set": {"prd_status": "completed", "updated_at": now}})
        else:
            version = await db.ai_prompts.count_documents({"project_id": project_id}) + 1
            await db.ai_prompts.insert_one({
                "id": str(uuid.uuid4()), "project_id": project_id, "user_id": user["user_id"],
                "content": content, "version": version, "language": language, "created_at": now,
            })
            await db.projects.update_one({"id": project_id}, {"$set": {"prompt_status": "completed", "updated_at": now}})
        await db.usage_records.insert_one({
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "project_id": project_id,
            "provider": AI_PROVIDER, "model": AI_MODEL, "generation_type": generation_type,
            "chars": len(content), "status": "success", "created_at": now,
        })
        job["status"] = "completed"
    except Exception as e:
        logger.exception("generation failed")
        job["status"] = "failed"
        job["error"] = str(e)
        await db.usage_records.insert_one({
            "id": str(uuid.uuid4()), "user_id": user["user_id"], "project_id": project_id,
            "provider": AI_PROVIDER, "model": AI_MODEL, "generation_type": generation_type,
            "status": "failed", "error": str(e), "created_at": datetime.now(timezone.utc).isoformat(),
        })


def start_generation_job(generation_type: str, project: dict, user: dict, system_msg: str, user_msg: str, language: str):
    job_id = str(uuid.uuid4())
    GENERATION_JOBS[job_id] = {"status": "running", "content": "", "error": None, "user_id": user["user_id"]}
    if len(GENERATION_JOBS) > 100:
        for k in [k for k, v in GENERATION_JOBS.items() if v["status"] != "running"][:50]:
            GENERATION_JOBS.pop(k, None)
    asyncio.create_task(run_generation_job(job_id, generation_type, project, user, system_msg, user_msg, language))
    return job_id


def month_start_iso() -> str:
    return datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()


async def check_generation_limit(user: dict):
    plan = PLANS.get(user.get("plan", "free"), PLANS["free"])
    limit = plan["monthly_generations"]
    if limit is None:
        return
    count = await db.usage_records.count_documents({"user_id": user["user_id"], "created_at": {"$gte": month_start_iso()}})
    if count >= limit:
        raise HTTPException(status_code=403, detail=f"Batas generasi bulanan plan {plan['name']} tercapai ({limit}/bulan). Upgrade untuk generasi tanpa batas.")


@api_router.get("/me/limits")
async def my_limits(user: dict = Depends(get_current_user)):
    plan_key = user.get("plan", "free")
    plan = PLANS.get(plan_key, PLANS["free"])
    projects_used = await db.projects.count_documents({"user_id": user["user_id"]})
    gens_used = await db.usage_records.count_documents({"user_id": user["user_id"], "created_at": {"$gte": month_start_iso()}})
    return {
        "plan": plan_key, "plan_name": plan["name"],
        "projects_used": projects_used, "max_projects": plan["max_projects"],
        "generations_used": gens_used, "monthly_generations": plan["monthly_generations"],
    }


# ---------- Manual payment ----------
PAYMENT_SETTINGS_ID = "manual-payment-settings"


async def get_manual_payment_settings() -> Optional[dict]:
    return await db.payment_settings.find_one({"id": PAYMENT_SETTINGS_ID}, {"_id": 0})


@api_router.get("/payments/manual-settings")
async def manual_payment_settings(user: dict = Depends(get_current_user)):
    settings = await get_manual_payment_settings()
    if not settings:
        return {"configured": False}
    return {"configured": True, **settings}


@api_router.get("/payments/my")
async def my_payments(user: dict = Depends(get_current_user)):
    return await db.payment_submissions.find(
        {"user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)


@api_router.post("/payments/manual")
async def submit_manual_payment(body: ManualPaymentSubmission, user: dict = Depends(get_current_user)):
    settings = await get_manual_payment_settings()
    if not settings:
        raise HTTPException(status_code=400, detail="Pembayaran manual belum dikonfigurasi oleh admin")
    existing = await db.payment_submissions.find_one(
        {"user_id": user["user_id"], "status": "pending"}, {"_id": 0, "payment_id": 1}
    )
    if existing:
        raise HTTPException(status_code=409, detail="Anda masih memiliki pengajuan pembayaran yang menunggu verifikasi")
    now = datetime.now(timezone.utc).isoformat()
    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    await db.payment_submissions.insert_one({
        "payment_id": payment_id,
        "user_id": user["user_id"],
        "plan": "pro",
        "amount": settings["pro_price"],
        "currency": "IDR",
        "status": "pending",
        "sender_name": body.sender_name,
        "sender_bank": body.sender_bank,
        "transfer_reference": body.transfer_reference,
        "transfer_at": body.transfer_at,
        "notes": body.notes,
        "bank_snapshot": {
            "bank_name": settings["bank_name"],
            "account_number": settings["account_number"],
            "account_holder": settings["account_holder"],
            "pro_duration_days": settings["pro_duration_days"],
        },
        "created_at": now,
        "updated_at": now,
    })
    return {"payment_id": payment_id, "status": "pending"}


@api_router.post("/projects/{project_id}/generate-prd")
async def generate_prd(project_id: str, body: GenerateRequest, user: dict = Depends(get_current_user)):
    await check_generation_limit(user)
    project = await db.projects.find_one({"id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    job_id = start_generation_job("prd", project, user, PRD_SYSTEM, prd_user_prompt(project, body.language), body.language)
    return {"job_id": job_id}


@api_router.post("/projects/{project_id}/generate-agent-prompt")
async def generate_agent_prompt(project_id: str, body: GenerateRequest, user: dict = Depends(get_current_user)):
    await check_generation_limit(user)
    project = await db.projects.find_one({"id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    prd = await db.prd_documents.find_one({"project_id": project_id}, {"_id": 0}, sort=[("version", -1)])
    if not prd:
        raise HTTPException(status_code=400, detail="Generate the PRD first")
    job_id = start_generation_job("agent_prompt", project, user, PROMPT_SYSTEM,
                                  agent_prompt_user_prompt(project, prd["content"], body.language), body.language)
    return {"job_id": job_id}


@api_router.get("/generations/{job_id}")
async def get_generation(job_id: str, user: dict = Depends(get_current_user)):
    job = GENERATION_JOBS.get(job_id)
    if not job or job["user_id"] != user["user_id"]:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"status": job["status"], "content": job["content"], "error": job["error"]}


@api_router.get("/projects/{project_id}/prd")
async def get_prd(project_id: str, user: dict = Depends(get_current_user)):
    prd = await db.prd_documents.find_one({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}, sort=[("version", -1)])
    if not prd:
        raise HTTPException(status_code=404, detail="PRD not found")
    return prd


@api_router.put("/projects/{project_id}/prd")
async def update_prd(project_id: str, body: PrdUpdate, user: dict = Depends(get_current_user)):
    prd = await db.prd_documents.find_one({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}, sort=[("version", -1)])
    if not prd:
        raise HTTPException(status_code=404, detail="PRD not found")
    await db.prd_documents.update_one({"id": prd["id"]}, {"$set": {"content": body.content, "edited": True}})
    return {"ok": True}


@api_router.get("/projects/{project_id}/prompt")
async def get_prompt(project_id: str, user: dict = Depends(get_current_user)):
    prompt = await db.ai_prompts.find_one({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}, sort=[("version", -1)])
    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")
    return prompt


# ---------- Share links ----------
@api_router.post("/projects/{project_id}/share")
async def toggle_share(project_id: str, body: ShareToggle, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if body.enabled:
        share_id = project.get("share_id") or uuid.uuid4().hex
        await db.projects.update_one({"id": project_id}, {"$set": {"share_id": share_id}})
        return {"share_id": share_id}
    await db.projects.update_one({"id": project_id}, {"$unset": {"share_id": ""}})
    return {"share_id": None}


@api_router.get("/public/share/{share_id}")
async def public_share(share_id: str):
    project = await db.projects.find_one({"share_id": share_id}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Share link not found")
    prd = await db.prd_documents.find_one({"project_id": project["id"]}, {"_id": 0, "content": 1, "version": 1, "created_at": 1}, sort=[("version", -1)])
    prompt = await db.ai_prompts.find_one({"project_id": project["id"]}, {"_id": 0, "content": 1, "version": 1, "created_at": 1}, sort=[("version", -1)])
    return {"project_name": project["name"], "prd": prd, "prompt": prompt}


# ---------- Admin ----------
@api_router.get("/admin/stats")
async def admin_stats(admin: dict = Depends(require_admin)):
    total_users = await db.users.count_documents({})
    total_projects = await db.projects.count_documents({})
    total_prds = await db.prd_documents.count_documents({})
    total_prompts = await db.ai_prompts.count_documents({})
    gens_ok = await db.usage_records.count_documents({"status": "success"})
    gens_fail = await db.usage_records.count_documents({"status": "failed"})
    gens_month = await db.usage_records.count_documents({"created_at": {"$gte": month_start_iso()}})
    return {
        "total_users": total_users, "total_projects": total_projects,
        "total_prds": total_prds, "total_prompts": total_prompts,
        "generations_success": gens_ok, "generations_failed": gens_fail,
        "generations_this_month": gens_month,
    }


@api_router.get("/admin/users")
async def admin_users(admin: dict = Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    proj_counts = {r["_id"]: r["n"] async for r in db.projects.aggregate([{"$group": {"_id": "$user_id", "n": {"$sum": 1}}}])}
    gen_counts = {r["_id"]: r["n"] async for r in db.usage_records.aggregate([{"$group": {"_id": "$user_id", "n": {"$sum": 1}}}])}
    for u in users:
        u["plan"] = u.get("plan", "free")
        u["suspended"] = u.get("suspended", False)
        u["projects_count"] = proj_counts.get(u["user_id"], 0)
        u["generations_count"] = gen_counts.get(u["user_id"], 0)
    return users


@api_router.put("/admin/users/{user_id}")
async def admin_update_user(user_id: str, body: AdminUserUpdate, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    updates = {}
    if body.plan is not None:
        if body.plan not in PLANS:
            raise HTTPException(status_code=400, detail="Invalid plan")
        updates["plan"] = body.plan
    if body.role is not None:
        if body.role not in ("user", "admin"):
            raise HTTPException(status_code=400, detail="Invalid role")
        updates["role"] = body.role
    if body.suspended is not None:
        updates["suspended"] = body.suspended
    if updates:
        operations = {"$set": updates}
        if body.plan in ("free", "enterprise"):
            operations["$unset"] = {"pro_expires_at": ""}
        await db.users.update_one({"user_id": user_id}, operations)
    return await db.users.find_one({"user_id": user_id}, {"_id": 0})


@api_router.get("/admin/usage")
async def admin_usage(admin: dict = Depends(require_admin)):
    records = await db.usage_records.find({}, {"_id": 0}).sort("created_at", -1).to_list(50)
    emails = {u["user_id"]: u["email"] for u in await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1}).to_list(500)}
    for r in records:
        r["user_email"] = emails.get(r["user_id"], "?")
    return records


@api_router.get("/admin/payment-settings")
async def admin_payment_settings(admin: dict = Depends(require_admin)):
    settings = await get_manual_payment_settings()
    return settings or {"configured": False}


@api_router.put("/admin/payment-settings")
async def update_admin_payment_settings(body: ManualPaymentSettingsUpdate, admin: dict = Depends(require_admin)):
    now = datetime.now(timezone.utc).isoformat()
    settings = body.model_dump()
    settings.update({"id": PAYMENT_SETTINGS_ID, "updated_at": now, "updated_by": admin["user_id"]})
    await db.payment_settings.update_one({"id": PAYMENT_SETTINGS_ID}, {"$set": settings}, upsert=True)
    return settings


@api_router.get("/admin/payments")
async def admin_payments(admin: dict = Depends(require_admin)):
    payments = await db.payment_submissions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    users = await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1, "name": 1}).to_list(500)
    user_lookup = {u["user_id"]: u for u in users}
    for payment in payments:
        payer = user_lookup.get(payment["user_id"], {})
        payment["user_email"] = payer.get("email", "?")
        payment["user_name"] = payer.get("name", "?")
    return payments


@api_router.put("/admin/payments/{payment_id}")
async def review_payment(payment_id: str, body: PaymentReview, admin: dict = Depends(require_admin)):
    if body.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid payment status")
    payment = await db.payment_submissions.find_one({"payment_id": payment_id}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment["status"] != "pending":
        raise HTTPException(status_code=409, detail="Payment sudah pernah ditinjau")
    now_dt = datetime.now(timezone.utc)
    updates = {
        "status": body.status,
        "reviewed_at": now_dt.isoformat(),
        "reviewed_by": admin["user_id"],
        "rejection_reason": body.rejection_reason if body.status == "rejected" else "",
        "updated_at": now_dt.isoformat(),
    }
    if body.status == "approved":
        duration = payment.get("bank_snapshot", {}).get("pro_duration_days", 30)
        target_user = await db.users.find_one({"user_id": payment["user_id"]}, {"_id": 0})
        if not target_user:
            raise HTTPException(status_code=404, detail="User pembayaran tidak ditemukan")
        base_time = now_dt
        current_expiry = target_user.get("pro_expires_at")
        if current_expiry:
            parsed_expiry = as_utc_datetime(current_expiry)
            if parsed_expiry > now_dt:
                base_time = parsed_expiry
        pro_expires_at = (base_time + timedelta(days=duration)).isoformat()
        updates["pro_expires_at"] = pro_expires_at
        await db.users.update_one(
            {"user_id": payment["user_id"]},
            {"$set": {"plan": "pro", "pro_expires_at": pro_expires_at}},
        )
    await db.payment_submissions.update_one({"payment_id": payment_id}, {"$set": updates})
    reviewed = await db.payment_submissions.find_one({"payment_id": payment_id}, {"_id": 0})
    return reviewed


@api_router.post("/admin/templates")
async def admin_create_template(body: TemplateCreate, admin: dict = Depends(require_admin)):
    allowed = {"product_type", "target_users", "business_goal", "main_problem", "desired_features",
               "preferred_technology", "design_preference", "auth_requirement", "payment_requirement",
               "integrations", "deployment_preference", "additional_requirements"}
    prefill = {k: str(v) for k, v in body.prefill.items() if k in allowed and v}
    doc = {
        "id": f"custom-{uuid.uuid4().hex[:8]}",
        "icon": body.icon,
        "name": {"id": body.name, "en": body.name},
        "tagline": {"id": body.tagline, "en": body.tagline},
        "prefill": {"id": prefill, "en": prefill},
        "custom": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.custom_templates.insert_one({**doc})
    return doc


@api_router.delete("/admin/templates/{template_id}")
async def admin_delete_template(template_id: str, admin: dict = Depends(require_admin)):
    result = await db.custom_templates.delete_one({"id": template_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Template not found")
    return {"ok": True}


@api_router.get("/templates")
async def list_templates():
    custom = await db.custom_templates.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return TEMPLATES + custom


@api_router.get("/")
async def root():
    return {"message": "PRD CreativeAI API", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
