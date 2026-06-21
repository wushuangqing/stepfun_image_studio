"""
StepFun Image Studio — Flask 应用入口。
开源本地版：无 .env 依赖，API Key 由前端用户输入。
"""
import logging

from flask import Flask, send_from_directory

from config import settings
from errors import register_error_handlers
from routes.api import api_bp

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger(__name__)


def create_app() -> Flask:
    app = Flask(
        __name__,
        static_folder="static",
        template_folder="templates",
    )
    app.config["MAX_CONTENT_LENGTH"] = settings.MAX_UPLOAD_MB * 1024 * 1024

    app.register_blueprint(api_bp)
    register_error_handlers(app)

    @app.get("/")
    def index():
        return send_from_directory("templates", "index.html")

    return app


if __name__ == "__main__":
    log.info("StepFun Image Studio starting on https://%s:%d", settings.FLASK_HOST, settings.FLASK_PORT)
    create_app().run(
        host=settings.FLASK_HOST,
        port=settings.FLASK_PORT,
        debug=settings.FLASK_DEBUG,
        ssl_context='adhoc',
    )
