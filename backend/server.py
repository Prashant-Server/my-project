from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import random
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class Admin(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str

class AdminLogin(BaseModel):
    username: str
    password: str

class AdminResponse(BaseModel):
    token: str
    username: str

class Client(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    email: EmailStr
    address: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ClientCreate(BaseModel):
    name: str
    phone: str
    email: EmailStr
    address: str

class Job(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_id: str
    client_name: str
    client_phone: str
    description: str
    status: str = "Pending"  # Pending, In Progress, Completed
    images: List[str] = []  # Base64 encoded images
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class JobCreate(BaseModel):
    client_id: str
    description: str

class JobUpdate(BaseModel):
    status: Optional[str] = None
    description: Optional[str] = None
    images: Optional[List[str]] = None

class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    otp: str

class OTPStore(BaseModel):
    model_config = ConfigDict(extra="ignore")
    phone: str
    otp_code: str
    expiry: datetime
    verified: bool = False

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(data: dict) -> str:
    expiry = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    payload = {**data, 'exp': expiry}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def verify_jwt_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_jwt_token(token)
    return payload

# Initialize Admin on startup
@app.on_event("startup")
async def startup_event():
    # Create default admin if not exists
    admin_exists = await db.admins.find_one({"username": "admin"})
    if not admin_exists:
        default_admin = Admin(
            username="admin",
            password_hash=hash_password("admin123")
        )
        doc = default_admin.model_dump()
        doc['created_at'] = datetime.now(timezone.utc).isoformat()
        await db.admins.insert_one(doc)
        logger.info("Default admin created: username=admin, password=admin123")

# Admin Routes
@api_router.post("/admin/login", response_model=AdminResponse)
async def admin_login(credentials: AdminLogin):
    admin = await db.admins.find_one({"username": credentials.username})
    if not admin or not verify_password(credentials.password, admin['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_jwt_token({"username": admin['username'], "role": "admin"})
    return AdminResponse(token=token, username=admin['username'])

# Client Management Routes
@api_router.get("/admin/clients", response_model=List[Client])
async def get_clients(admin: dict = Depends(get_current_admin)):
    clients = await db.clients.find({}, {"_id": 0}).to_list(1000)
    for client in clients:
        if isinstance(client['created_at'], str):
            client['created_at'] = datetime.fromisoformat(client['created_at'])
    return clients

@api_router.post("/admin/clients", response_model=Client)
async def create_client(client_data: ClientCreate, admin: dict = Depends(get_current_admin)):
    # Check if phone already exists
    existing = await db.clients.find_one({"phone": client_data.phone})
    if existing:
        raise HTTPException(status_code=400, detail="Phone number already exists")
    
    client = Client(**client_data.model_dump())
    doc = client.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.clients.insert_one(doc)
    return client

@api_router.get("/admin/clients/{client_id}", response_model=Client)
async def get_client(client_id: str, admin: dict = Depends(get_current_admin)):
    client = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    if isinstance(client['created_at'], str):
        client['created_at'] = datetime.fromisoformat(client['created_at'])
    return client

@api_router.put("/admin/clients/{client_id}", response_model=Client)
async def update_client(client_id: str, client_data: ClientCreate, admin: dict = Depends(get_current_admin)):
    existing = await db.clients.find_one({"id": client_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Check if phone is being changed to an existing one
    if client_data.phone != existing['phone']:
        phone_exists = await db.clients.find_one({"phone": client_data.phone})
        if phone_exists:
            raise HTTPException(status_code=400, detail="Phone number already exists")
    
    update_data = client_data.model_dump()
    await db.clients.update_one({"id": client_id}, {"$set": update_data})
    
    # Update jobs with new client info
    await db.jobs.update_many(
        {"client_id": client_id},
        {"$set": {"client_name": client_data.name, "client_phone": client_data.phone}}
    )
    
    updated_client = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if isinstance(updated_client['created_at'], str):
        updated_client['created_at'] = datetime.fromisoformat(updated_client['created_at'])
    return updated_client

@api_router.delete("/admin/clients/{client_id}")
async def delete_client(client_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.clients.delete_one({"id": client_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    # Also delete associated jobs
    await db.jobs.delete_many({"client_id": client_id})
    return {"message": "Client deleted successfully"}

# Job Management Routes
@api_router.get("/admin/jobs", response_model=List[Job])
async def get_all_jobs(admin: dict = Depends(get_current_admin)):
    jobs = await db.jobs.find({}, {"_id": 0}).to_list(1000)
    for job in jobs:
        if isinstance(job['created_at'], str):
            job['created_at'] = datetime.fromisoformat(job['created_at'])
        if isinstance(job['updated_at'], str):
            job['updated_at'] = datetime.fromisoformat(job['updated_at'])
    return jobs

@api_router.post("/admin/jobs", response_model=Job)
async def create_job(job_data: JobCreate, admin: dict = Depends(get_current_admin)):
    # Get client info
    client = await db.clients.find_one({"id": job_data.client_id})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    job = Job(
        client_id=job_data.client_id,
        client_name=client['name'],
        client_phone=client['phone'],
        description=job_data.description
    )
    doc = job.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.jobs.insert_one(doc)
    return job

@api_router.put("/admin/jobs/{job_id}", response_model=Job)
async def update_job(job_id: str, job_data: JobUpdate, admin: dict = Depends(get_current_admin)):
    existing = await db.jobs.find_one({"id": job_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Job not found")
    
    update_dict = job_data.model_dump(exclude_unset=True)
    update_dict['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.jobs.update_one({"id": job_id}, {"$set": update_dict})
    
    updated_job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if isinstance(updated_job['created_at'], str):
        updated_job['created_at'] = datetime.fromisoformat(updated_job['created_at'])
    if isinstance(updated_job['updated_at'], str):
        updated_job['updated_at'] = datetime.fromisoformat(updated_job['updated_at'])
    return updated_job

@api_router.delete("/admin/jobs/{job_id}")
async def delete_job(job_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.jobs.delete_one({"id": job_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"message": "Job deleted successfully"}

# Client Routes (OTP-based)
@api_router.post("/client/send-otp")
async def send_otp(request: OTPRequest):
    # Check if client exists
    client = await db.clients.find_one({"phone": request.phone})
    if not client:
        raise HTTPException(status_code=404, detail="Phone number not registered")
    
    # Generate 6-digit OTP
    otp_code = str(random.randint(100000, 999999))
    expiry = datetime.now(timezone.utc) + timedelta(minutes=5)
    
    # Store OTP
    otp_store = OTPStore(
        phone=request.phone,
        otp_code=otp_code,
        expiry=expiry
    )
    doc = otp_store.model_dump()
    doc['expiry'] = doc['expiry'].isoformat()
    
    # Delete old OTPs for this phone
    await db.otps.delete_many({"phone": request.phone})
    await db.otps.insert_one(doc)
    
    # In production, send SMS here. For MVP, return OTP in response
    logger.info(f"OTP for {request.phone}: {otp_code}")
    return {"message": "OTP sent successfully", "otp": otp_code}  # Remove otp in production

@api_router.post("/client/verify-otp")
async def verify_otp(request: OTPVerify):
    otp_record = await db.otps.find_one({"phone": request.phone, "otp_code": request.otp})
    if not otp_record:
        raise HTTPException(status_code=401, detail="Invalid OTP")
    
    expiry = datetime.fromisoformat(otp_record['expiry'])
    if datetime.now(timezone.utc) > expiry:
        raise HTTPException(status_code=401, detail="OTP expired")
    
    # Get client info
    client = await db.clients.find_one({"phone": request.phone}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Mark OTP as verified and delete
    await db.otps.delete_one({"phone": request.phone, "otp_code": request.otp})
    
    # Return client data
    if isinstance(client['created_at'], str):
        client['created_at'] = datetime.fromisoformat(client['created_at'])
    return {"message": "Login successful", "client": client}

@api_router.get("/client/jobs/{phone}", response_model=List[Job])
async def get_client_jobs(phone: str):
    jobs = await db.jobs.find({"client_phone": phone}, {"_id": 0}).to_list(1000)
    for job in jobs:
        if isinstance(job['created_at'], str):
            job['created_at'] = datetime.fromisoformat(job['created_at'])
        if isinstance(job['updated_at'], str):
            job['updated_at'] = datetime.fromisoformat(job['updated_at'])
    return jobs

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
