import psutil
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.requests import Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from app.routes.stats import router as stats_router

app = FastAPI(
    title="System Monitor Dashboard",
    description="Real-time server metrics dashboard built with FastAPI and psutil.",
    version="1.0.0",
)

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

app.include_router(stats_router, prefix="/api")


@app.on_event("startup")
async def warmup():
    # First call to cpu_percent always returns 0.0; discard it so subsequent
    # non-blocking calls return accurate readings from the first API request.
    psutil.cpu_percent(interval=None)


@app.get("/", include_in_schema=False)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.get("/api/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}
