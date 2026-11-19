from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import (
    cocktails,
    diy,
    flavors,
    ingredients,
    knowledge,
    menus,
    meta,
    shopping,
)

app = FastAPI(title="Homebar API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingredients.router, prefix="/api")
app.include_router(meta.router, prefix="/api")
app.include_router(cocktails.router, prefix="/api")
app.include_router(shopping.router, prefix="/api")
app.include_router(menus.router, prefix="/api")
app.include_router(flavors.router, prefix="/api")
app.include_router(knowledge.router, prefix="/api")
app.include_router(diy.router, prefix="/api")
