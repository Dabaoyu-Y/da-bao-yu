"""
storage.py —— 本地 JSON 文件持久化存储
=====================================
使用 JSON 文件作为轻量级数据库，支持笔记的完整 CRUD 操作。
数据存储在项目根目录下的 data/ 文件夹中。
每条记录自动附加 id、created_at、updated_at 字段。
"""
import json
import os
import uuid
from datetime import datetime

# 数据存储目录：项目根目录下的 data/ 文件夹
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
NOTES_FILE = os.path.join(DATA_DIR, "notes.json")


def _ensure_data_dir():
    """确保数据目录存在，不存在则创建"""
    os.makedirs(DATA_DIR, exist_ok=True)


def _read_notes():
    """
    从 JSON 文件读取全部笔记。
    :return: 笔记列表 list[dict]，文件不存在时返回空列表
    """
    _ensure_data_dir()
    if not os.path.exists(NOTES_FILE):
        return []
    with open(NOTES_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_notes(notes):
    """
    将笔记列表写入 JSON 文件（全量覆盖写入）。
    :param notes: 笔记列表
    """
    _ensure_data_dir()
    with open(NOTES_FILE, "w", encoding="utf-8") as f:
        json.dump(notes, f, ensure_ascii=False, indent=2)


def _generate_id():
    """生成 12 位十六进制唯一 ID"""
    return uuid.uuid4().hex[:12]


def _now():
    """获取当前 ISO 格式时间字符串"""
    return datetime.now().isoformat()


def create_note(title, content, tags=None):
    """
    创建一条新笔记，自动生成 ID 和时间戳。
    :param title:   笔记标题（必填）
    :param content: 笔记内容（必填）
    :param tags:    标签列表（可选），默认为空列表
    :return: 创建成功的笔记字典
    """
    notes = _read_notes()
    now = _now()
    note = {
        "id": _generate_id(),
        "title": title,
        "content": content,
        "tags": tags or [],
        "created_at": now,
        "updated_at": now,
    }
    notes.append(note)
    _write_notes(notes)
    return note


def get_all_notes():
    """
    获取全部笔记，按创建时间倒序排列。
    :return: 笔记列表 list[dict]
    """
    notes = _read_notes()
    notes.sort(key=lambda n: n.get("created_at", ""), reverse=True)
    return notes


def get_note_by_id(note_id):
    """
    按 ID 查找单条笔记。
    :param note_id: 笔记 ID（12 位 hex 字符串）
    :return: 找到则返回笔记字典，未找到返回 None
    """
    notes = _read_notes()
    for note in notes:
        if note.get("id") == note_id:
            return note
    return None


def update_note(note_id, updates):
    """
    更新指定笔记的部分字段，保留 ID 不变，刷新 updated_at。
    :param note_id: 笔记 ID
    :param updates: 包含要更新字段的字典，如 {"title": "新标题", "content": "新内容"}
    :return: 更新后的完整笔记字典，未找到返回 None
    """
    notes = _read_notes()
    for note in notes:
        if note.get("id") == note_id:
            for key in ("title", "content", "tags"):
                if key in updates:
                    note[key] = updates[key]
            note["updated_at"] = _now()
            _write_notes(notes)
            return note
    return None


def delete_note(note_id):
    """
    按 ID 删除一条笔记。
    :param note_id: 笔记 ID
    :return: 删除成功返回 True，笔记不存在返回 False
    """
    notes = _read_notes()
    filtered = [n for n in notes if n.get("id") != note_id]
    if len(filtered) == len(notes):
        return False
    _write_notes(filtered)
    return True


# ============================================================
#   问答记录存储 —— 独立于笔记系统，不耦合业务逻辑
# ============================================================
QA_FILE = os.path.join(DATA_DIR, "qa_history.json")


def _read_qa_history():
    """
    从 JSON 文件读取问答历史记录。
    :return: 记录列表 list[dict]，文件不存在时返回空列表
    """
    _ensure_data_dir()
    if not os.path.exists(QA_FILE):
        return []
    with open(QA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_qa_history(records):
    """
    将问答记录写入 JSON 文件。
    :param records: 记录列表
    """
    _ensure_data_dir()
    with open(QA_FILE, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)


def save_record(data):
    """
    保存一条问答记录到 qa_history.json。
    自动附加 timestamp，文件不存在时自动创建。
    与业务逻辑完全解耦，仅做持久化。
    :param data: 字典，需包含 question / answer / summary 字段
    :return: 保存后的完整记录（含 timestamp）
    """
    records = _read_qa_history()
    record = {
        "question": data.get("question", ""),
        "answer": data.get("answer", ""),
        "summary": data.get("summary", ""),
        "timestamp": _now(),
    }
    records.append(record)
    _write_qa_history(records)
    return record


def get_all_records():
    """
    获取全部问答历史记录，按时间倒序排列。
    :return: 记录列表 list[dict]
    """
    records = _read_qa_history()
    records.sort(key=lambda r: r.get("timestamp", ""), reverse=True)
    return records
