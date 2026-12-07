import os
from pathlib import Path

from flask import Flask
from flask_cors import CORS

from beautymanager.extensions import api, db, jwt, migrate
from beautymanager import models
from beautymanager.routes.appointments import blp as appointments_blp
from beautymanager.routes.auth import blp as auth_blp
from beautymanager.routes.catalog import blp as catalog_blp

PROJECT_ROOT = Path(__file__).resolve().parents[3]
ENV_LOCAL = PROJECT_ROOT / ".env.local"

if ENV_LOCAL.is_file():
    for line in ENV_LOCAL.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.environ.get("DATABASE_URL"),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JWT_SECRET_KEY=os.environ.get("JWT_SECRET_KEY"),
        JWT_TOKEN_LOCATION=["headers"],
        API_TITLE="BeautyManager API",
        API_VERSION="v1",
        OPENAPI_VERSION="3.0.3",
    )
    if test_config:
        app.config.update(test_config)
    if not app.config["SQLALCHEMY_DATABASE_URI"]:
        raise RuntimeError("Defina a variavel de ambiente DATABASE_URL para iniciar o backend.")
    if not app.config["JWT_SECRET_KEY"]:
        raise RuntimeError("Defina a variavel de ambiente JWT_SECRET_KEY para iniciar o backend.")

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    api.init_app(app)
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": os.environ.get("FRONTEND_ORIGIN", "http://localhost:3000")
            }
        },
    )

    api.register_blueprint(auth_blp)
    api.register_blueprint(catalog_blp)
    api.register_blueprint(appointments_blp)

    @app.get("/")
    def index() -> dict[str, str]:
        return {"name": "BeautyManager API", "version": "v1"}

    return app
