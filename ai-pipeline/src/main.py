from fastapi import FastAPI
from src.routers import health

app = FastAPI(
    title="Talent Bridge AI Pipeline",
    version="1.0.0",
)

app.include_router(health.router, tags=["health"])
