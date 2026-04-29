HEAD

# da-bao-yu

<p align="center">
  <h1 align="center">🧠 AI 学习助手</h1>
  <p align="center">
    <em>你的私人 AI 导师 — 智能问答、自动摘要、测验生成、学习路径规划，一站式学习工具</em>
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/python-3.10+-blue.svg" alt="Python">
  <img src="https://img.shields.io/badge/flask-3.1+-green.svg" alt="Flask">
  <img src="https://img.shields.io/badge/license-MIT-brightgreen.svg" alt="License">
  <img src="https://img.shields.io/badge/frontend-vanilla%20JS-yellow.svg" alt="Vanilla JS">
  <img src="https://img.shields.io/badge/dark%20mode-supported-black.svg" alt="Dark Mode">
</p>

***

## ✨ 项目介绍

**AI 学习助手** 是一个基于 OpenAI API 的智能学习工具。只需输入一个问题，它就能：

- 为你提供**结构化的详细解答**
- 自动提炼**核心摘要**，快速抓住重点
- 保存问答历史，随时回顾
- 按需生成测验题，检验学习效果
- 用通俗类比讲解复杂概念
- 规划分阶段的学习路线

> 无论你是正在自学编程的学生、准备面试的求职者，还是想快速掌握新技术的开发者 — 这个工具都能帮你更高效地学习。

***

## 🛠 技术栈

| 层级     | 技术                            | 说明                        |
| ------ | ----------------------------- | ------------------------- |
| **后端** | Python + Flask 3.x            | REST API 路由、请求校验、模板渲染     |
| **AI** | OpenAI API (Chat Completions) | 使用 `gpt-4o-mini` 模型，支持自定义 |
| **存储** | 本地 JSON 文件                    | 零配置、零依赖数据库，开箱即用           |
| **前端** | 原生 HTML + CSS + JavaScript    | 无框架、无构建工具，极简可维护           |
| **样式** | CSS Variables + 响应式布局         | 简洁现代风格，适配桌面与移动端           |

***

## 🚀 功能说明

### 🎯 智能问答

一次提问，同时获得 **详细回答** 和 **AI 自动生成的核心摘要**。支持快捷示例、字符计数、一键复制。

### 💬 对话记录

多轮对话模式，每条问答自动落盘到本地 `qa_history.json`，支持历史查询。

### 📝 学习笔记

完整的 CRUD 操作（创建 / 阅读 / 更新 / 删除），支持标签管理和关键词搜索。

### 📝 生成测验

按主题 + 难度（简单/中等/困难）自动出题，选择题形式，点击即判对错并显示解析。

### 💡 概念讲解

按三档深度（零基础 / 中级 / 高级）分步讲解任意概念：定义 → 类比 → 要点 → 示例 → 误区。

### 🗺 学习路径

输入目标方向，AI 规划 3-4 个阶段的渐进式学习路线，含目标、内容、资源和时长建议。

### 🌓 深色模式

一键切换深色/浅色主题，基于 CSS Variables 实现全组件自动适配，偏好通过 `localStorage` 持久化，首次加载自动跟随系统主题。

### 📤 数据导出

支持将笔记导出为 **Markdown** 或 **JSON** 文件，将问答记录导出为 Markdown 文件。使用 Blob API 触发浏览器下载，无需服务端参与。

### ⌨️ 键盘快捷键

`Ctrl + K` 聚焦搜索 / 输入框，`Esc` 关闭弹窗，Enter 发送消息。原生键盘事件绑定，零依赖。

***

## 📦 安装步骤

### 前提条件

- **Python 3.10 或更高版本**
- 一个有效的 [OpenAI API Key](https://platform.openai.com/api-keys)

### 1. 克隆仓库

```bash
git clone https://github.com/你的用户名/ai-learning-assistant.git
cd ai-learning-assistant
```

### 2. 安装依赖

```bash
pip install -r requirements.txt
```

依赖仅两个包：`flask>=3.1` 和 `openai>=1.0`，其余全部为标准库。

### 3. 配置 API Key

> ⚠️ **API Key 是敏感信息**，切勿提交到 Git 仓库或公开分享。

#### 获取 Key

1. 打开 [OpenAI Platform](https://platform.openai.com/) 并登录
2. 进入 [API Keys 页面](https://platform.openai.com/api-keys)
3. 点击 **"Create new secret key"**，命名后复制密钥（形如 `sk-proj-...`）
4. （可选）在 [Billing](https://platform.openai.com/settings/organization/billing/overview) 中充值至少 $5

#### 设置环境变量

**macOS / Linux：**

```bash
# 临时生效
export OPENAI_API_KEY='sk-你的密钥'

# 永久生效（追加到 ~/.zshrc 或 ~/.bashrc）
echo "export OPENAI_API_KEY='sk-你的密钥'" >> ~/.zshrc
source ~/.zshrc
```

**Windows PowerShell：**

```powershell
# 临时生效
$env:OPENAI_API_KEY='sk-你的密钥'

# 永久生效（管理员权限）
setx OPENAI_API_KEY "sk-你的密钥"
```

**验证配置：**

```bash
# macOS / Linux
echo $OPENAI_API_KEY

# Windows
echo $env:OPENAI_API_KEY
```

#### 未设置时的行为

如果启动时未检测到环境变量，程序会**立即报错退出**并输出：

```
未检测到环境变量 OPENAI_API_KEY。
请先设置你的 OpenAI API Key：
  PowerShell: $env:OPENAI_API_KEY='sk-xxx'
  Linux/Mac:  export OPENAI_API_KEY='sk-xxx'
设置后重新运行: python app.py
```

#### 可选：自定义模型

默认使用 `gpt-4o-mini`，如需切换：

```bash
export OPENAI_MODEL='gpt-4o'
```

### 4. 启动服务

```bash
python app.py
```

输出：

```
  模型: gpt-4o-mini
  访问: http://localhost:5000
```

打开浏览器访问 **<http://localhost:5000>** 即可使用。

***

## 📖 使用方法

### 界面导航

页面顶部有 6 个标签页，点击切换：

| 标签       | 功能           | 操作方式                   |
| -------- | ------------ | ---------------------- |
| **智能问答** | 提问 + 获取回答和摘要 | 输入问题 → 点击提交 / 按 Enter  |
| **对话记录** | 多轮聊天对话       | 输入消息 → Enter 发送        |
| **学习笔记** | 管理个人笔记       | 新建 / 编辑 / 删除 / 搜索      |
| **生成测验** | AI 出题自测      | 选主题 + 难度 → 生成 → 点击选项判分 |
| **概念讲解** | 分步学习概念       | 输入概念名 → 选深度 → 查看讲解     |
| **学习路径** | 规划学习路线       | 输入方向 → 选水平 → 查看规划      |

### 快捷操作

- 智能问答页面提供 **4 个快捷示例标签**，点击即可填充问题
- 输入框支持 **实时字符计数**（上限 2000 字）
- 回答结果支持 **一键复制**（剪贴板 API，含降级方案）
- `Enter` 发送，`Shift+Enter` 换行

***

## 📁 项目结构

```
ai-learning-assistant/
│
├── app.py                  # Flask 应用入口，注册全部 REST API 路由
├── ai_service.py           # OpenAI API 封装（问答/摘要/测验/讲解/路径）
├── storage.py              # 本地 JSON 持久化（笔记 CRUD + 问答历史）
├── requirements.txt        # Python 依赖清单
├── .env.example            # 环境变量配置模板
├── .gitignore
├── README.md
│
├── templates/
│   └── index.html          # 前端单页应用，6 个功能面板
│
├── static/
│   ├── style.css           # 全局样式表（CSS Variables + 响应式 + 动画）
│   └── script.js           # 前端业务逻辑（API 通信 + 交互 + 状态管理）
│
└── data/                   # JSON 数据目录（运行时自动创建）
    ├── notes.json          # 笔记数据
    └── qa_history.json     # 问答历史记录
```

### 架构分层

```
┌─────────────────────────────────────────────┐
│  templates/index.html     ← 视图层           │
│  static/script.js         ← 前端逻辑层        │
│  static/style.css         ← 样式层            │
├─────────────────────────────────────────────┤
│  app.py                   ← 路由 + 参数校验    │
├─────────────────────────────────────────────┤
│  ai_service.py            ← AI 服务层         │
│  storage.py               ← 存储层（JSON）     │
└─────────────────────────────────────────────┘
```

***

## 🔌 API 接口

所有接口前缀：`/api`，统一 JSON 响应格式 `{ "success": bool, "data": ... }`。

| 方法       | 路径                   | 说明                        | 请求体                                    |
| -------- | -------------------- | ------------------------- | -------------------------------------- |
| `GET`    | `/api/health`        | 健康检查                      | —                                      |
| `POST`   | `/api/ask`           | 智能问答（返回 answer + summary） | `{ "question" }`                       |
| `GET`    | `/api/ask/history`   | 问答历史记录                    | —                                      |
| `POST`   | `/api/chat`          | 多轮对话                      | `{ "message" }`                        |
| `GET`    | `/api/notes`         | 获取全部笔记                    | —                                      |
| `POST`   | `/api/notes`         | 创建笔记                      | `{ "title", "content", "tags?" }`      |
| `GET`    | `/api/notes/<id>`    | 获取单条笔记                    | —                                      |
| `PUT`    | `/api/notes/<id>`    | 更新笔记                      | `{ "title?", "content?", "tags?" }`    |
| `DELETE` | `/api/notes/<id>`    | 删除笔记                      | —                                      |
| `POST`   | `/api/quiz/generate` | 生成测验题                     | `{ "topic", "difficulty?", "count?" }` |
| `POST`   | `/api/explain`       | 概念讲解                      | `{ "concept", "level?" }`              |
| `POST`   | `/api/learning-path` | 学习路径规划                    | `{ "topic", "current_level?" }`        |

### 响应示例

```json
// POST /api/ask 成功
{
  "success": true,
  "data": {
    "answer": "闭包（Closure）是指函数可以记住并访问其词法作用域...",
    "summary": "核心要点：\n1. 闭包 = 函数 + 词法环境\n2. 常用于装饰器和回调..."
  }
}

// 失败
{
  "success": false,
  "error": "请提供 question 字段"
}
```

***

## 📄 许可证

本项目基于 [MIT License](LICENSE) 开源。你可以自由使用、修改和分发。

***

## 📝 English Resume Description

> **AI Learning Assistant** — A full-stack web application built with **Python/Flask** and **vanilla JavaScript** that leverages the **OpenAI API** to deliver intelligent Q\&A, automated summarization, quiz generation, and personalized learning path planning. Features a **dark mode** theme system powered by CSS custom properties with system preference detection, a **JSON-based persistence layer** supporting full CRUD operations, and **one-click data export** (Markdown/JSON) via the Blob API. Demonstrates RESTful API design, modular service architecture, exception handling with graceful degradation, and responsive UI engineering without any frontend frameworks.
>
> > > > > > > de8e6d3 (第一次提交)

