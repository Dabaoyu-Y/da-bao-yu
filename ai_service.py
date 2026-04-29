"""
ai_service.py —— OpenAI API 封装层
===============================
- 从环境变量读取 OPENAI_API_KEY，未设置则抛出 RuntimeError
- 所有公开函数保证返回非空字符串（永远不会返回 None）
- 调用失败时返回用户可读的降级提示，不抛异常
"""
import json
import os

from openai import APIError, APIConnectionError, OpenAI, RateLimitError

# ------------------------------------------------------------
# 1. API Key 校验 —— 模块导入时强制检查
# ------------------------------------------------------------
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if not OPENAI_API_KEY:
    raise RuntimeError(
        "未检测到环境变量 OPENAI_API_KEY。\n"
        "请先设置你的 OpenAI API Key：\n"
        "  PowerShell: $env:OPENAI_API_KEY='sk-xxx'\n"
        "  Linux/Mac:  export OPENAI_API_KEY='sk-xxx'\n"
        "设置后重新运行: python app.py"
    )

MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

# ------------------------------------------------------------
# 2. 全局 OpenAI 客户端
# ------------------------------------------------------------
_client = OpenAI(api_key=OPENAI_API_KEY)

# ------------------------------------------------------------
# 3. 降级提示常量 —— 所有错误对用户统一表述
# ------------------------------------------------------------
FALLBACK_ANSWER = (
    "AI 暂时不可用，请检查 API Key 是否正确或稍后重试。\n\n"
    "常见排查步骤：\n"
    "1. 确认环境变量 OPENAI_API_KEY 已正确设置\n"
    "2. 检查 OpenAI 账户余额是否充足\n"
    "3. 确认网络可以访问 api.openai.com\n"
    "4. 如使用代理，请配置 HTTPS_PROXY 环境变量"
)

FALLBACK_SUMMARY = "（摘要生成失败：AI 服务暂时不可用）"

FALLBACK_QUIZ_JSON = json.dumps([
    {
        "question": "AI 服务暂时不可用，无法生成测验题",
        "options": ["A. 检查 API Key", "B. 检查网络", "C. 重试", "D. 以上都是"],
        "answer": "D",
        "explanation": "请检查 API Key 设置和网络连接后重新生成",
    }
])


# ------------------------------------------------------------
# 4. 内部通用调用函数 —— 永不抛异常，返回 (content, error)
# ------------------------------------------------------------
def _call_ai(system_prompt, user_message, temperature=0.7):
    """
    发起一次 OpenAI Chat 请求。
    :return: (content: str | None, error: str | None)
             content 非空表示成功，error 非空表示失败
    """
    try:
        response = _client.chat.completions.create(
            model=MODEL,
            temperature=temperature,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
        )
        content = response.choices[0].message.content
        if content is None:
            return (None, "AI 返回内容为空")
        return (content, None)

    except APIConnectionError:
        return (None, "网络连接失败：无法连接到 OpenAI 服务器，请检查网络状态。")
    except RateLimitError:
        return (None, "API 请求频率超限：请稍后重试，或检查账户余额与配额。")
    except APIError as e:
        return (None, f"API 错误（{getattr(e, 'status_code', '?')}）：{getattr(e, 'message', str(e))}")
    except Exception as e:
        return (None, f"调用异常：{str(e)}")


# ============================================================
#   公开接口 —— 全部保证返回非空字符串
# ============================================================

def ask_question(question: str) -> str:
    """
    向 AI 提问，获取结构化回答。
    失败时返回降级提示，绝不返回 None 或抛异常。
    """
    system_prompt = (
        "你是一个专业的 AI 学习助手。请用清晰、结构化的方式回答问题，"
        "适当使用标题、编号和示例。涉及代码时提供带注释的代码示例。"
        "回答使用中文。"
    )
    content, error = _call_ai(system_prompt, question)
    if error:
        return FALLBACK_ANSWER
    return content


def summarize(text: str) -> str:
    """
    对输入文本进行摘要总结。
    失败时返回降级提示，绝不返回 None。
    """
    if not text or not text.strip():
        return "（输入内容为空，无法生成摘要）"

    system_prompt = (
        "你是一个专业的文本摘要助手。请对用户提供的文本进行精炼总结。\n"
        "要求：\n"
        "1. 提炼 3-5 个核心要点\n"
        "2. 每个要点简明扼要\n"
        "3. 最后附上一句话总结\n"
        "4. 用中文输出"
    )
    content, error = _call_ai(system_prompt, text, temperature=0.4)
    if error:
        return FALLBACK_SUMMARY
    if content is None or not content.strip():
        return FALLBACK_SUMMARY
    return content


def generate_quiz(topic: str, difficulty: str, count: int) -> list:
    """
    根据主题、难度和数量生成测验题。
    失败时返回降级题目列表，绝不返回 None 或抛异常。
    """
    system_prompt = (
        "你是一个出题专家。请根据主题、难度和数量生成测验题。"
        "返回严格的 JSON 数组格式，不要包含 markdown 代码块标记或其他额外文字。"
        "每个题目对象包含："
        '"question": "题目内容", '
        '"options": ["A. 选项一", "B. 选项二", "C. 选项三", "D. 选项四"], '
        '"answer": "B", '
        '"explanation": "答案解析"'
    )
    user_message = f"主题：{topic}\n难度：{difficulty}\n题目数量：{count}"
    raw, error = _call_ai(system_prompt, user_message, temperature=0.8)

    if error:
        return json.loads(FALLBACK_QUIZ_JSON)

    try:
        result = json.loads(raw)
        if not isinstance(result, list) or len(result) == 0:
            return json.loads(FALLBACK_QUIZ_JSON)
        return result
    except json.JSONDecodeError:
        return json.loads(FALLBACK_QUIZ_JSON)


def explain_concept(concept: str, level: str) -> str:
    """
    按结构化方式讲解一个概念。
    失败时返回降级提示，绝不返回 None。
    """
    level_map = {
        "beginner": "面向零基础初学者，用生活中通俗易懂的类比来解释，尽量避免专业术语",
        "intermediate": "面向有一定基础的学习者，可以适当使用专业术语，讲清核心原理",
        "advanced": "面向进阶学习者，深入原理和底层细节，可以讨论设计思想",
    }
    style = level_map.get(level, level_map["beginner"])

    system_prompt = (
        "你是一位擅长讲解复杂概念的导师。请严格按照以下结构来讲解概念：\n"
        "1. 一句话定义\n"
        "2. 生活中的类比\n"
        "3. 核心要点（分点列出）\n"
        "4. 简单示例（涉及代码请给出代码示例）\n"
        "5. 常见误区\n\n"
        f"讲解风格要求：{style}\n回答使用中文。"
    )
    content, error = _call_ai(system_prompt, f"请讲解：{concept}")
    if error:
        return FALLBACK_ANSWER
    return content


def suggest_learning_path(topic: str, current_level: str) -> str:
    """
    为指定主题规划循序渐进的学习路径。
    失败时返回降级提示，绝不返回 None。
    """
    system_prompt = (
        "你是一位经验丰富的学习路径规划师。请根据用户想学习的主题和当前水平，"
        "推荐一个循序渐进、可执行的学习路径。\n\n"
        "请按以下格式输出：\n"
        "## 学习路径总览\n（概述整体路线）\n\n"
        "## 阶段划分\n"
        "### 第一阶段\n- 学习目标：...\n- 核心内容：...\n- 推荐资源：...\n"
        "（共 3-4 个阶段，每个阶段照此格式）\n\n"
        "## 学习建议\n\n回答使用中文。"
    )
    user_message = f"我想学习：{topic}\n我当前的水平：{current_level}"
    content, error = _call_ai(system_prompt, user_message, temperature=0.6)
    if error:
        return FALLBACK_ANSWER
    return content
