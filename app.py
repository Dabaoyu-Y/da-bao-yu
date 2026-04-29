"""
app.py —— Flask 应用入口 + 所有 REST API 路由
==============================================
AI 逻辑全部在 ai_service.py 中，app.py 只负责路由和参数校验。
启动方式: 设置环境变量 OPENAI_API_KEY 后执行 python app.py
"""
import logging
import os
import traceback

from flask import Flask, render_template, request, jsonify

# ------------------------------------------------------------
# 日志配置
# ------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)

# ------------------------------------------------------------
# 创建 Flask 应用
# ------------------------------------------------------------
app = Flask(__name__)
app.config["JSON_AS_ASCII"] = False

# 关键修复：确保任何未捕获异常都返回 JSON 而非 HTML
app.config["TRAP_HTTP_EXCEPTIONS"] = True

# ------------------------------------------------------------
# 导入服务模块（ai_service 在导入时自动校验 API Key）
# ------------------------------------------------------------
from ai_service import ask_question, summarize, generate_quiz, explain_concept, suggest_learning_path, MODEL
from storage import create_note, get_all_notes, get_note_by_id, update_note, delete_note, save_record, get_all_records


# ============================================================
#   前端页面路由
# ============================================================
@app.route("/")
def index():
    """返回单页应用 HTML"""
    return render_template("index.html")


# ============================================================
#   系统状态 —— 前端页面加载时调用，检查 API Key 是否有效
# ============================================================
@app.route("/api/status", methods=["GET"])
def status():
    """
    返回 API Key 验证状态。
    前端在页面加载时调用此接口判断是否显示「未配置」警告。
    响应: { "success": true, "data": { "ready": true/false, "model": "...", "message": "..." } }
    """
    return jsonify({
        "success": True,
        "data": {
            "ready": bool(os.getenv("OPENAI_API_KEY")),
            "model": MODEL,
            "message": "API Key 已配置" if os.getenv("OPENAI_API_KEY") else "未检测到 OPENAI_API_KEY，请设置环境变量后重启服务"
        }
    })


# ============================================================
#   健康检查
# ============================================================
@app.route("/api/health", methods=["GET"])
def health():
    """健康检查接口，用于测试服务是否正常运行"""
    return jsonify({"success": True, "data": {"status": "ok", "model": MODEL}})


# ============================================================
#   对话问答 API
# ============================================================
@app.route("/api/chat", methods=["POST"])
def chat():
    """
    AI 对话接口（多轮对话，每条消息自动落盘）
    请求体: { "message": "用户问题" }
    响应:   { "success": true, "data": { "answer": "AI 回答" } }
    """
    body = request.get_json(silent=True)
    if not body or "message" not in body:
        return jsonify({"success": False, "error": "请提供 message 字段"}), 400

    message = body["message"].strip()
    if not message:
        return jsonify({"success": False, "error": "message 不能为空"}), 400
    if len(message) > 2000:
        return jsonify({"success": False, "error": "message 超过 2000 字符上限"}), 400

    answer = ask_question(message)
    save_record({"question": message, "answer": answer, "summary": ""})
    logger.info("Chat: %s... -> %s...", message[:30], answer[:30])
    return jsonify({"success": True, "data": {"answer": answer}})


# ============================================================
#   笔记 CRUD API（完整 RESTful）
# ============================================================
@app.route("/api/notes", methods=["GET"])
def list_notes():
    """获取全部笔记列表"""
    notes = get_all_notes()
    return jsonify({"success": True, "data": notes})


@app.route("/api/notes", methods=["POST"])
def create_note_api():
    """
    创建新笔记
    请求体: { "title": "...", "content": "...", "tags": ["tag1"] }
    """
    body = request.get_json(silent=True)
    if not body or "title" not in body or "content" not in body:
        return jsonify({"success": False, "error": "请提供 title 和 content 字段"}), 400

    try:
        note = create_note(body["title"].strip(), body["content"].strip(), body.get("tags", []))
        return jsonify({"success": True, "data": note}), 201
    except Exception as e:
        return jsonify({"success": False, "error": f"保存失败：{str(e)}"}), 500


@app.route("/api/notes/<note_id>", methods=["GET"])
def get_note(note_id):
    """按 ID 获取单条笔记"""
    note = get_note_by_id(note_id)
    if not note:
        return jsonify({"success": False, "error": "笔记不存在"}), 404
    return jsonify({"success": True, "data": note})


@app.route("/api/notes/<note_id>", methods=["PUT"])
def update_note_api(note_id):
    """
    更新笔记
    请求体: { "title"?: "...", "content"?: "...", "tags"?: [...] }
    """
    existing = get_note_by_id(note_id)
    if not existing:
        return jsonify({"success": False, "error": "笔记不存在"}), 404

    body = request.get_json(silent=True)
    if not body:
        return jsonify({"success": False, "error": "请提供更新字段"}), 400

    try:
        updated = update_note(note_id, body)
        return jsonify({"success": True, "data": updated})
    except Exception as e:
        return jsonify({"success": False, "error": f"更新失败：{str(e)}"}), 500


@app.route("/api/notes/<note_id>", methods=["DELETE"])
def delete_note_api(note_id):
    """按 ID 删除笔记"""
    success = delete_note(note_id)
    if not success:
        return jsonify({"success": False, "error": "笔记不存在"}), 404
    return jsonify({"success": True, "data": None})


# ============================================================
#   测验生成 API
# ============================================================
@app.route("/api/quiz/generate", methods=["POST"])
def quiz_generate():
    """
    生成测验题
    请求体: { "topic": "...", "difficulty"?: "easy|medium|hard", "count"?: 5 }
    """
    body = request.get_json(silent=True)
    if not body or "topic" not in body:
        return jsonify({"success": False, "error": "请提供 topic 字段"}), 400

    topic = body["topic"].strip()
    difficulty = body.get("difficulty", "medium")
    count = body.get("count", 5)

    if difficulty not in ("easy", "medium", "hard"):
        return jsonify({"success": False, "error": "difficulty 必须为 easy/medium/hard"}), 400
    if not isinstance(count, int) or count < 1 or count > 20:
        return jsonify({"success": False, "error": "count 必须为 1-20 的整数"}), 400

    questions = generate_quiz(topic, difficulty, count)
    return jsonify({"success": True, "data": {"questions": questions}})


# ============================================================
#   概念讲解 API
# ============================================================
@app.route("/api/explain", methods=["POST"])
def explain():
    """
    概念讲解
    请求体: { "concept": "递归", "level"?: "beginner|intermediate|advanced" }
    """
    body = request.get_json(silent=True)
    if not body or "concept" not in body:
        return jsonify({"success": False, "error": "请提供 concept 字段"}), 400

    concept = body["concept"].strip()
    level = body.get("level", "beginner")

    if level not in ("beginner", "intermediate", "advanced"):
        return jsonify({"success": False, "error": "level 必须为 beginner/intermediate/advanced"}), 400

    result = explain_concept(concept, level)
    return jsonify({"success": True, "data": {"explanation": result}})


# ============================================================
#   学习路径 API
# ============================================================
@app.route("/api/learning-path", methods=["POST"])
def learning_path():
    """
    学习路径规划
    请求体: { "topic": "机器学习", "current_level"?: "beginner|intermediate|advanced" }
    """
    body = request.get_json(silent=True)
    if not body or "topic" not in body:
        return jsonify({"success": False, "error": "请提供 topic 字段"}), 400

    topic = body["topic"].strip()
    current_level = body.get("current_level", "beginner")

    result = suggest_learning_path(topic, current_level)
    return jsonify({"success": True, "data": {"path": result}})


# ============================================================
#   智能问答 API —— 一次请求返回 answer + summary
# ============================================================
@app.route("/api/ask", methods=["POST"])
def ask():
    """
    智能问答接口：同时返回详细回答和内容摘要。
    请求体: { "question": "用户问题" }
    响应:   { "success": true, "data": { "answer": "...", "summary": "..." } }
    """
    body = request.get_json(silent=True)
    if not body or "question" not in body:
        return jsonify({"success": False, "error": "请提供 question 字段"}), 400

    question = body["question"].strip()
    if not question:
        return jsonify({"success": False, "error": "question 不能为空"}), 400

    answer = ask_question(question)
    summary = summarize(answer)
    save_record({"question": question, "answer": answer, "summary": summary})
    return jsonify({"success": True, "data": {"answer": answer, "summary": summary}})


# ============================================================
#   问答历史查询 API
# ============================================================
@app.route("/api/ask/history", methods=["GET"])
def ask_history():
    """
    获取全部问答历史记录，按时间倒序排列。
    请求: GET /api/ask/history
    响应: { "success": true, "data": [ { "question", "answer", "summary", "timestamp" }, ... ] }
    """
    records = get_all_records()
    return jsonify({"success": True, "data": records})


# ============================================================
#   统一错误处理 —— 确保任何异常都返回 JSON（不是 HTML）
# ============================================================
def _json_error(message, status_code):
    """构造统一的 JSON 错误响应"""
    logger.error("HTTP %s — %s", status_code, message)
    return jsonify({"success": False, "error": message}), status_code


@app.errorhandler(400)
def bad_request(e):
    return _json_error("请求参数格式错误", 400)


@app.errorhandler(404)
def not_found(e):
    return _json_error("接口不存在", 404)


@app.errorhandler(405)
def method_not_allowed(e):
    return _json_error("不支持的请求方法", 405)


@app.errorhandler(413)
def payload_too_large(e):
    return _json_error("请求体过大", 413)


@app.errorhandler(500)
def server_error(e):
    """即使 debug=True 也不会触发（被 Werkzeug 拦截），但保留用于生产"""
    return _json_error("服务器内部错误", 500)


@app.errorhandler(Exception)
def handle_all_exceptions(e):
    """
    兜底异常处理器 —— 捕获所有未被上层处理的异常。
    这是最重要的修复：确保前端永远不会收到 HTML 响应。
    即使 debug=True，TRAP_HTTP_EXCEPTIONS=True 也会让这个 handler 生效。
    """
    logger.error("未处理异常：%s\n%s", str(e), traceback.format_exc())
    return _json_error(f"服务器内部错误：{str(e)}", 500)


# ============================================================
#   响应头增强 —— 确保 /api 路由始终返回 application/json
# ============================================================
@app.after_request
def enforce_json_content_type(response):
    """
    对所有 /api/ 开头的响应强制设置 Content-Type: application/json。
    防止因任何原因返回 text/html 导致前端 JSON.parse 崩溃。
    """
    if request.path.startswith("/api/"):
        response.headers["Content-Type"] = "application/json; charset=utf-8"
    return response


# ============================================================
#   启动入口
# ============================================================
if __name__ == "__main__":
    print(f"  模型: {MODEL}")
    print(f"  访问: http://localhost:5000")
    app.run(debug=True, host="0.0.0.0", port=5000)
