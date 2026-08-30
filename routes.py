"""Application routes."""

import html
import re
from flask import Blueprint, render_template, request, jsonify
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from services.ai_service import ask_python_question, list_models, DEFAULT_MODEL

main_bp = Blueprint("main", __name__)
limiter = Limiter(key_func=get_remote_address)

ALLOWED_MODELS_CACHE: list[dict] | None = None


def sanitize_input(text: str) -> str:
    """Strip HTML tags and limit length."""
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    return text[:2000].strip()


@main_bp.route("/")
def home():
    return render_template("home.html")


@main_bp.route("/ask")
def ask_page():
    return render_template("qa.html", default_model=DEFAULT_MODEL)


@main_bp.route("/terms")
def terms():
    return render_template("terms.html")


@main_bp.route("/privacy")
def privacy():
    return render_template("privacy.html")


@main_bp.route("/disclaimer")
def disclaimer():
    return render_template("disclaimer.html")


@main_bp.route("/api/models")
@limiter.limit("30 per minute")
def api_models():
    """Return available Groq chat models."""
    global ALLOWED_MODELS_CACHE
    try:
        if ALLOWED_MODELS_CACHE is None:
            ALLOWED_MODELS_CACHE = list_models()
        return jsonify({"models": ALLOWED_MODELS_CACHE, "default": DEFAULT_MODEL})
    except ValueError as e:
        return jsonify({"error": str(e)}), 503
    except Exception:
        return jsonify({"error": "Could not load models"}), 500


@main_bp.route("/api/ask", methods=["POST"])
@limiter.limit("10 per minute")
def api_ask():
    data = request.get_json(silent=True)
    if not data or "question" not in data:
        return jsonify({"error": "No question provided"}), 400

    question = sanitize_input(data["question"])
    if len(question) < 3:
        return jsonify({"error": "Please ask a longer question 💬"}), 400

    # Validate model
    model = sanitize_input(data.get("model", DEFAULT_MODEL))[:100]

    history = data.get("history", [])
    clean_history = []
    for msg in history[-6:]:
        if isinstance(msg, dict) and "role" in msg and "content" in msg:
            if msg["role"] in ("user", "assistant"):
                clean_history.append({
                    "role": msg["role"],
                    "content": sanitize_input(str(msg["content"]))[:2000],
                })

    try:
        answer = ask_python_question(question, clean_history, model=model)
        return jsonify({"answer": answer, "status": "success"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 503
    except Exception:
        return jsonify({"error": "Oops! Our AI is taking a break. Try again in a moment 💕"}), 500


@main_bp.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({"error": "Slow down sis! You're asking too fast 💅 Try again in a bit."}), 429
