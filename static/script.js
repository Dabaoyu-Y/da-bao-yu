/**
 * script.js —— 前端全部业务逻辑（原生 JavaScript，无框架依赖）
 * ============================================================
 * 包含：API 通信封装、标签切换、对话问答、笔记管理、测验生成、概念讲解、学习路径
 */

// ============================================================
//   工具函数
// ============================================================

/**
 * HTML 转义，防止 XSS 攻击
 * @param {string} text - 原始文本
 * @returns {string} 转义后的安全文本
 */
function escapeHtml(text) {
  var div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/**
 * 简单的 Markdown 转 HTML
 * 支持标题 h1-h3、加粗、行内代码、列表项、换行
 * @param {string} text - Markdown 文本
 * @returns {string} HTML 字符串
 */
function simpleMarkdown(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/### (.+)/g, "<h3>$1</h3>")
    .replace(/## (.+)/g, "<h2>$1</h2>")
    .replace(/# (.+)/g, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/^- (.+)/gm, "<li>$1</li>")
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");
}

/**
 * 显示/隐藏全局加载遮罩层
 * @param {boolean} show - true 显示，false 隐藏
 */
function showLoading(show) {
  document.getElementById("loading-overlay").style.display = show ? "flex" : "none";
}

/**
 * 触发浏览器文件下载
 * @param {string} filename - 下载文件名
 * @param {string} content - 文件内容
 * @param {string} mimeType - MIME 类型
 */
function downloadFile(filename, content, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 获取当前时间戳字符串（用于文件名）
 * @returns {string} yyyy-mm-dd-hhmm 格式
 */
function timestampSlug() {
  var d = new Date();
  return d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0") + "-" +
    String(d.getHours()).padStart(2, "0") +
    String(d.getMinutes()).padStart(2, "0");
}

/**
 * 显示 toast 提示（3 秒后自动消失）
 * @param {string} msg - 提示内容
 * @param {string} type - "error" | "success" | "info"
 */
function showToast(msg, type) {
  type = type || "info";
  var toast = document.createElement("div");
  toast.className = "toast toast-" + type;
  toast.textContent = msg;
  document.body.appendChild(toast);
  requestAnimationFrame(function () {
    toast.classList.add("toast-show");
  });
  setTimeout(function () {
    toast.classList.remove("toast-show");
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3500);
}

// ============================================================
//   API 通信封装 —— 统一 fetch 请求，返回解析后的数据
// ============================================================

/**
 * API 请求封装对象
 * 统一处理：请求头、JSON 序列化、错误处理
 */
var API = {
  /**
   * 发起 HTTP 请求（防 JSON 解析崩溃版）
   * 关键修复：
   *   1. 用 response.text() 替代 response.json() 避免空响应报 SyntaxError
   *   2. 手动 JSON.parse 并 try-catch
   *   3. 检查 Content-Type 是否为 application/json
   *   4. 服务器返回 HTML/空字符串/截断响应时给出明确错误提示
   * @param {string} method - HTTP 方法（GET / POST / PUT / DELETE）
   * @param {string} url - 请求路径
   * @param {object|null} body - 请求体对象
   * @returns {Promise} 解析后的 data 字段
   */
  request: function (method, url, body) {
    var options = {
      method: method,
      headers: { "Content-Type": "application/json" },
    };
    if (body) {
      try {
        options.body = JSON.stringify(body);
      } catch (e) {
        return Promise.reject(new Error("请求体序列化失败：" + e.message));
      }
    }
    return fetch(url, options)
      .then(function (response) {
        var contentType = response.headers.get("Content-Type") || "";
        return response.text().then(function (rawText) {
          if (!rawText || rawText.trim().length === 0) {
            throw new Error("服务器返回了空响应 (status " + response.status + ")，请检查后端是否正常运行");
          }
          if (contentType.indexOf("text/html") !== -1 && rawText.indexOf("<") === 0) {
            var hint = response.status >= 500 ? "服务器内部错误" : "服务器返回了 HTML 而非 JSON";
            throw new Error(hint + " (status " + response.status + ")，请检查终端日志");
          }
          var data;
          try {
            data = JSON.parse(rawText);
          } catch (parseErr) {
            throw new Error("JSON 解析失败：" + parseErr.message + " | 原始响应前 100 字符：" + rawText.substring(0, 100));
          }
          if (data && typeof data === "object" && data.success === false) {
            throw new Error(data.error || "请求失败 (" + response.status + ")");
          }
          if (!response.ok) {
            throw new Error(data && data.error ? data.error : "请求失败 (" + response.status + ")");
          }
          if (!data || data.data === undefined) {
            throw new Error("响应格式异常：缺少 data 字段 (status " + response.status + ")");
          }
          return data.data;
        });
      })
      .catch(function (err) {
        if (err instanceof TypeError && err.message === "Failed to fetch") {
          throw new Error("网络连接失败：无法连接到服务器，请确认 python app.py 已启动");
        }
        if (err.name === "AbortError") {
          throw new Error("请求超时：请检查网络状态或稍后重试");
        }
        throw err;
      });
  },

  /** 发送聊天消息 */
  chat: function (message) {
    return this.request("POST", "/api/chat", { message: message });
  },

  /** 智能问答：一次请求同时获取回答和摘要 */
  ask: function (question) {
    return this.request("POST", "/api/ask", { question: question });
  },

  /** 获取全部笔记 */
  getNotes: function () {
    return this.request("GET", "/api/notes");
  },

  /** 创建笔记 */
  createNote: function (title, content, tags) {
    return this.request("POST", "/api/notes", { title: title, content: content, tags: tags });
  },

  /** 更新笔记 */
  updateNote: function (id, updates) {
    return this.request("PUT", "/api/notes/" + id, updates);
  },

  /** 删除笔记 */
  deleteNote: function (id) {
    return this.request("DELETE", "/api/notes/" + id);
  },

  /** 生成测验 */
  generateQuiz: function (topic, difficulty, count) {
    return this.request("POST", "/api/quiz/generate", {
      topic: topic,
      difficulty: difficulty,
      count: count,
    });
  },

  /** 概念讲解 */
  explainConcept: function (concept, level) {
    return this.request("POST", "/api/explain", { concept: concept, level: level });
  },

  /** 生成学习路径 */
  getLearningPath: function (topic, currentLevel) {
    return this.request("POST", "/api/learning-path", {
      topic: topic,
      current_level: currentLevel,
    });
  },
};

// ============================================================
//   标签切换逻辑
// ============================================================

/**
 * 切换到指定标签对应的面板
 * @param {string} tabName - 标签名称（chat / notes / quiz / explain / learning-path）
 */
function switchTab(tabName) {
  // 更新标签激活状态
  var tabs = document.querySelectorAll("#tab-nav .tab");
  tabs.forEach(function (t) {
    t.classList.toggle("active", t.dataset.tab === tabName);
  });
  // 更新面板显示
  var panels = document.querySelectorAll(".main .panel");
  panels.forEach(function (p) {
    p.classList.toggle("active", p.id === "panel-" + tabName);
  });
}

// ============================================================
//   模块 1：多轮对话（聊天面板）
// ============================================================
function initChat() {
  var messagesEl = document.getElementById("chat-messages");
  var inputEl = document.getElementById("chat-input");
  var sendBtn = document.getElementById("chat-send");

  var isSending = false;

  /**
   * 向聊天区域添加一条消息
   */
  function addMessage(role, text) {
    var placeholder = messagesEl.querySelector(".chat-placeholder");
    if (placeholder) placeholder.remove();

    var div = document.createElement("div");
    div.className = "chat-message " + role;
    var roleLabel = role === "user" ? "你" : "AI 助手";
    div.innerHTML =
      '<div class="role">' + roleLabel + "</div><div>" + escapeHtml(text) + "</div>";
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  /**
   * 发送消息 —— 先渲染用户消息，等待成功后清空输入，失败时恢复输入
   */
  function sendMessage() {
    var message = inputEl.value.trim();
    if (!message) return;
    if (isSending) return;

    isSending = true;
    addMessage("user", message);
    sendBtn.disabled = true;
    sendBtn.classList.add("btn-loading");

    API.chat(message)
      .then(function (data) {
        inputEl.value = "";
        addMessage("assistant", data.answer);
      })
      .catch(function (err) {
        addMessage("assistant", "[错误] " + err.message);
        showToast(err.message, "error");
      })
      .finally(function () {
        isSending = false;
        sendBtn.disabled = false;
        sendBtn.classList.remove("btn-loading");
        inputEl.focus();
      });
  }

  sendBtn.addEventListener("click", sendMessage);
  inputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
}

// ============================================================
//   模块 2：学习笔记
// ============================================================
function initNotes() {
  var listEl = document.getElementById("notes-list");
  var searchEl = document.getElementById("notes-search");
  var newBtn = document.getElementById("notes-new-btn");
  var editorEl = document.getElementById("notes-editor");
  var editorTitleEl = document.getElementById("notes-editor-title");
  var titleInput = document.getElementById("notes-title-input");
  var contentInput = document.getElementById("notes-content-input");
  var tagsInput = document.getElementById("notes-tags-input");
  var saveBtn = document.getElementById("notes-save-btn");
  var cancelBtn = document.getElementById("notes-cancel-btn");

  var editingId = null; // 当前编辑中的笔记 ID，null 表示新建模式
  var allNotes = []; // 内存中缓存的全部笔记

  /**
   * 将输入的标签字符串解析为数组
   * @param {string} raw - 逗号分隔的标签字符串
   * @returns {string[]} 标签数组
   */
  function parseTags(raw) {
    return raw
      .split(/[,，]/)
      .map(function (t) {
        return t.trim();
      })
      .filter(Boolean);
  }

  /** 渲染笔记卡片到列表区域 */
  function renderNotes(notes) {
    if (notes.length === 0) {
      listEl.innerHTML =
        '<p class="empty-hint">暂无笔记，点击「+ 新建笔记」开始记录你的学习心得</p>';
      return;
    }
    var html = "";
    notes.forEach(function (n) {
      var tagsHtml = (n.tags || [])
        .map(function (t) {
          return '<span class="tag">' + escapeHtml(t) + "</span>";
        })
        .join("");
      html +=
        '<div class="card" data-id="' +
        n.id +
        '">' +
        "<h3>" +
        escapeHtml(n.title) +
        "</h3>" +
        "<p>" +
        escapeHtml(n.content) +
        "</p>" +
        '<div class="tags">' +
        tagsHtml +
        "</div>" +
        '<div class="card-actions">' +
        '<button class="btn btn-small edit-btn">编辑</button>' +
        '<button class="btn btn-small btn-danger delete-btn">删除</button>' +
        "</div>" +
        "</div>";
    });
    listEl.innerHTML = html;

    // 绑定编辑按钮
    listEl.querySelectorAll(".edit-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = this.closest(".card").dataset.id;
        var note = allNotes.find(function (n) {
          return n.id === id;
        });
        if (note) openEditor(note);
      });
    });

    // 绑定删除按钮
    listEl.querySelectorAll(".delete-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = this.closest(".card").dataset.id;
        if (!confirm("确定要删除这条笔记吗？此操作不可恢复。")) return;
        API.deleteNote(id)
          .then(function () {
            return loadNotes();
          })
          .catch(function (err) {
            showToast("删除失败：" + err.message, "error");
          });
      });
    });
  }

  /** 打开编辑模态框 */
  function openEditor(note) {
    editingId = note ? note.id : null;
    editorTitleEl.textContent = note ? "编辑笔记" : "新建笔记";
    titleInput.value = note ? note.title : "";
    contentInput.value = note ? note.content : "";
    tagsInput.value = note ? (note.tags || []).join("，") : "";
    editorEl.style.display = "flex";
  }

  /** 关闭编辑模态框，重置状态 */
  function closeEditor() {
    editorEl.style.display = "none";
    editingId = null;
    titleInput.value = "";
    contentInput.value = "";
    tagsInput.value = "";
  }

  /** 从服务端加载全部笔记并渲染 */
  function loadNotes() {
    return API.getNotes()
      .then(function (notes) {
        allNotes = notes;
        var keyword = searchEl.value.toLowerCase();
        var filtered = keyword
          ? notes.filter(function (n) {
            return (
              n.title.toLowerCase().indexOf(keyword) > -1 ||
              n.content.toLowerCase().indexOf(keyword) > -1
            );
          })
          : notes;
        renderNotes(filtered);
      })
      .catch(function (err) {
        listEl.innerHTML =
          '<p class="error-hint">加载失败：' + escapeHtml(err.message) + "</p>";
      });
  }

  // 绑定事件
  newBtn.addEventListener("click", function () {
    openEditor(null);
  });
  cancelBtn.addEventListener("click", closeEditor);
  searchEl.addEventListener("input", function () {
    loadNotes();
  });

  saveBtn.addEventListener("click", function () {
    var title = titleInput.value.trim();
    var content = contentInput.value.trim();
    if (!title || !content) {
      showToast("标题和内容不能为空", "error");
      return;
    }
    var tags = parseTags(tagsInput.value);
    var promise;
    if (editingId) {
      promise = API.updateNote(editingId, { title: title, content: content, tags: tags });
    } else {
      promise = API.createNote(title, content, tags);
    }
    promise
      .then(function () {
        closeEditor();
        return loadNotes();
      })
      .catch(function (err) {
        showToast("保存失败：" + err.message, "error");
      });
  });

  // 初始加载
  loadNotes();

  // ---- 导出功能 ----
  /**
   * 导出当前笔记为 Markdown 文件
   */
  function exportMd() {
    if (allNotes.length === 0) {
      showToast("没有可导出的笔记", "info");
      return;
    }
    var md = "# 我的学习笔记\n\n";
    md += "_导出时间：" + timestampSlug() + "_\n\n---\n\n";
    allNotes.forEach(function (n) {
      md += "## " + n.title + "\n\n";
      md += n.content + "\n\n";
      if (n.tags && n.tags.length > 0) {
        md += "**标签：** " + n.tags.map(function (t) { return "`" + t + "`"; }).join(" ") + "\n\n";
      }
      md += "---\n\n";
    });
    downloadFile("notes-" + timestampSlug() + ".md", md, "text/markdown;charset=utf-8");
  }

  /** 导出当前笔记为 JSON 文件 */
  function exportJson() {
    if (allNotes.length === 0) {
      showToast("没有可导出的笔记", "info");
      return;
    }
    downloadFile("notes-" + timestampSlug() + ".json", JSON.stringify(allNotes, null, 2), "application/json;charset=utf-8");
  }

  document.getElementById("notes-export-md-btn").addEventListener("click", exportMd);
  document.getElementById("notes-export-json-btn").addEventListener("click", exportJson);
}

// ============================================================
//   模块 3：生成测验
// ============================================================
function initQuiz() {
  var generateBtn = document.getElementById("quiz-generate-btn");
  var resultEl = document.getElementById("quiz-result");
  var questionsData = []; // 当前测验数据

  /**
   * 渲染测验题目
   * @param {Array} questions - 题目数组
   */
  function renderQuiz(questions) {
    questionsData = questions;
    var html = "";
    questions.forEach(function (q, i) {
      html += '<div class="quiz-item">';
      html +=
        '<div class="q-title">' +
        (i + 1) +
        ". " +
        escapeHtml(q.question) +
        "</div>";
      (q.options || []).forEach(function (opt, j) {
        var label = String.fromCharCode(65 + j); // A, B, C, D
        html +=
          '<div class="option" data-q="' +
          i +
          '" data-opt="' +
          j +
          '">' +
          label +
          ". " +
          escapeHtml(opt) +
          "</div>";
      });
      html +=
        '<div class="explanation" style="display:none">' +
        "<strong>正确答案：</strong>" +
        escapeHtml(q.answer) +
        "<br><strong>解析：</strong>" +
        escapeHtml(q.explanation || "暂无解析") +
        "</div>";
      html += "</div>";
    });
    resultEl.innerHTML = html;

    // 绑定选项点击事件
    resultEl.querySelectorAll(".option").forEach(function (opt) {
      opt.addEventListener("click", function () {
        var qIdx = parseInt(this.dataset.q);
        var question = questionsData[qIdx];
        var answer = question.answer;
        var item = this.closest(".quiz-item");

        // 判定用户选择是否正确
        var selectedText = this.textContent;
        var isCorrect =
          selectedText.indexOf(answer + ".") === 0 ||
          selectedText.indexOf(answer) > -1;

        // 先清除所有选项状态
        item.querySelectorAll(".option").forEach(function (o) {
          o.classList.remove("correct", "wrong");
        });

        if (isCorrect) {
          this.classList.add("correct");
        } else {
          this.classList.add("wrong");
          // 高亮正确答案
          item.querySelectorAll(".option").forEach(function (o) {
            var t = o.textContent;
            if (t.indexOf(answer + ".") === 0 || t.indexOf(answer) > -1) {
              o.classList.add("correct");
            }
          });
        }

        // 显示解析并禁用再次点击
        item.querySelector(".explanation").style.display = "block";
        item.querySelectorAll(".option").forEach(function (o) {
          o.style.pointerEvents = "none";
        });
      });
    });
  }

  generateBtn.addEventListener("click", function () {
    var topic = document.getElementById("quiz-topic").value.trim();
    if (!topic) {
      showToast("请输入测验主题", "error");
      return;
    }
    var difficulty = document.getElementById("quiz-difficulty").value;
    var count = parseInt(document.getElementById("quiz-count").value) || 5;

    resultEl.innerHTML = "";
    generateBtn.disabled = true;
    showLoading(true);

    API.generateQuiz(topic, difficulty, count)
      .then(function (data) {
        renderQuiz(data.questions);
      })
      .catch(function (err) {
        resultEl.innerHTML = '<p class="error-hint">生成失败：' + err.message + "</p>";
      })
      .finally(function () {
        showLoading(false);
        generateBtn.disabled = false;
      });
  });
}

// ============================================================
//   模块 4：智能问答 — ChatGPT 对话流
// ============================================================
function initAsk() {
  var inputEl = document.getElementById("ask-input");
  var sendBtn = document.getElementById("ask-send");
  var convEl = document.getElementById("c-conversation");
  var emptyEl = document.getElementById("c-empty");
  var messagesEl = document.getElementById("c-messages");
  var typingEl = document.getElementById("c-typing");
  var validationEl = document.getElementById("ask-validation");
  var charCountEl = document.getElementById("ask-char-count");

  var isLoading = false;
  var lastMsgId = 0;

  /**
   * 自动调整 textarea 高度
   */
  function autoResize() {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
  }

  /**
   * 更新字符计数
   */
  function updateCharCount() {
    var len = inputEl.value.length;
    charCountEl.textContent = len + " / 2000";
  }

  /**
   * 滚动到对话底部
   */
  function scrollToBottom() {
    convEl.scrollTop = convEl.scrollHeight;
  }

  /**
   * 隐藏欢迎空状态
   */
  function hideEmpty() {
    if (emptyEl) emptyEl.style.display = "none";
  }

  /**
   * 渲染一条消息到对话流
   * @param {string} role - "user" | "ai"
   * @param {string} text - 消息内容
   * @param {string|null} summary - 摘要（仅 AI 消息）
   */
  function addMessage(role, text, summary) {
    hideEmpty();
    lastMsgId++;
    var msgId = "msg-" + lastMsgId;
    var isAi = role === "ai";
    var isError = isAi && text.indexOf("[错误]") === 0;

    var avatarIcon = isAi ? "&#x1F916;" : "&#x1F468;";
    var avatarClass = isAi ? "ai" : "user";
    var bubbleClass = isAi ? "ai" : "user";

    var contentHtml = isAi && !isError
      ? simpleMarkdown(text)
      : '<span class="c-error">' + escapeHtml(text) + '</span>';

    // 摘要条
    var summaryHtml = "";
    if (summary && !isError) {
      summaryHtml = '<div class="c-summary-bar"><strong>摘要：</strong>' + escapeHtml(summary) + '</div>';
    }

    // 操作按钮
    var actionsHtml = "";
    if (isAi && !isError) {
      actionsHtml =
        '<div class="c-actions">' +
        '<button class="c-action-btn copy-msg-btn" data-msg="' + msgId + '">&#x1F4CB; 复制</button>' +
        (summary ? '<button class="c-action-btn export-msg-btn" data-msg="' + msgId + '">&#x1F4E5; 导出</button>' : '') +
        '</div>';
    }

    var html =
      '<div class="c-message-row ' + avatarClass + '" id="' + msgId + '">' +
      '<div class="c-avatar ' + avatarClass + '">' + avatarIcon + '</div>' +
      '<div class="c-bubble-wrap">' +
      '<div class="c-bubble ' + bubbleClass + '">' + contentHtml + '</div>' +
      summaryHtml +
      actionsHtml +
      '</div>' +
      '</div>';

    messagesEl.insertAdjacentHTML("beforeend", html);
    scrollToBottom();
    return msgId;
  }

  /**
   * 输入校验
   * @returns {boolean}
   */
  function validateInput() {
    var question = inputEl.value.trim();
    if (!question) {
      inputEl.classList.add("shake");
      validationEl.textContent = "请输入问题";
      setTimeout(function () { inputEl.classList.remove("shake"); validationEl.textContent = ""; }, 500);
      return false;
    }
    validationEl.textContent = "";
    return true;
  }

  /** 发送问题 */
  function sendQuestion() {
    if (isLoading) return;
    if (!validateInput()) return;

    var question = inputEl.value.trim();
    isLoading = true;

    // 添加用户消息
    addMessage("user", question, null);

    // 清空输入框
    inputEl.value = "";
    inputEl.style.height = "auto";
    updateCharCount();
    sendBtn.disabled = true;

    // 显示 typing
    typingEl.style.display = "flex";
    scrollToBottom();

    API.ask(question)
      .then(function (data) {
        typingEl.style.display = "none";
        addMessage("ai", data.answer, data.summary);
      })
      .catch(function (err) {
        typingEl.style.display = "none";
        addMessage("ai", "[错误] " + err.message, null);
      })
      .finally(function () {
        isLoading = false;
        sendBtn.disabled = false;
        inputEl.focus();
      });
  }

  // ---- 事件委托：操作按钮（复制 / 导出）----
  messagesEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".copy-msg-btn");
    if (btn) {
      var msgId = btn.dataset.msg;
      var row = document.getElementById(msgId);
      if (!row) return;
      var bubble = row.querySelector(".c-bubble");
      var summaryBar = row.querySelector(".c-summary-bar");
      var text = (bubble ? bubble.textContent : "") + (summaryBar ? "\n\n" + summaryBar.textContent : "");
      navigator.clipboard.writeText(text).then(function () {
        btn.classList.add("copied");
        btn.innerHTML = "&#x2714; 已复制";
        setTimeout(function () { btn.classList.remove("copied"); btn.innerHTML = "&#x1F4CB; 复制"; }, 2000);
      }).catch(function () {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.left = "-9999px";
        document.body.appendChild(ta); ta.select();
        document.execCommand("copy"); document.body.removeChild(ta);
        btn.classList.add("copied"); btn.innerHTML = "&#x2714; 已复制";
        setTimeout(function () { btn.classList.remove("copied"); btn.innerHTML = "&#x1F4CB; 复制"; }, 2000);
      });
      return;
    }
    btn = e.target.closest(".export-msg-btn");
    if (btn) {
      var row2 = document.getElementById(btn.dataset.msg);
      if (!row2) return;
      var b = row2.querySelector(".c-bubble");
      var s = row2.querySelector(".c-summary-bar");
      var md = (b ? b.textContent : "") + (s ? "\n\n【摘要】" + s.textContent : "");
      downloadFile("qa-" + timestampSlug() + ".md", md, "text/markdown;charset=utf-8");
    }
  });

  // ---- 建议标签点击 ----
  document.querySelectorAll(".c-suggest-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (isLoading) return;
      inputEl.value = this.dataset.q;
      updateCharCount();
      autoResize();
      inputEl.focus();
    });
  });

  // ---- 事件绑定 ----
  sendBtn.addEventListener("click", sendQuestion);
  inputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendQuestion();
    }
  });
  inputEl.addEventListener("input", function () {
    autoResize();
    updateCharCount();
    if (validationEl.textContent) validationEl.textContent = "";
  });

  // 初始自动高度
  autoResize();
}

// ============================================================
//   模块 5：概念讲解
// ============================================================
function initExplain() {
  var btn = document.getElementById("explain-btn");
  var resultEl = document.getElementById("explain-result");

  btn.addEventListener("click", function () {
    var concept = document.getElementById("explain-concept").value.trim();
    if (!concept) {
      showToast("请输入概念名称", "error");
      return;
    }
    var level = document.getElementById("explain-level").value;

    resultEl.innerHTML = "";
    btn.disabled = true;
    showLoading(true);

    API.explainConcept(concept, level)
      .then(function (data) {
        resultEl.innerHTML = simpleMarkdown(data.explanation);
      })
      .catch(function (err) {
        resultEl.innerHTML = '<p class="error-hint">讲解失败：' + err.message + "</p>";
      })
      .finally(function () {
        showLoading(false);
        btn.disabled = false;
      });
  });
}

// ============================================================
//   模块 6：学习路径
// ============================================================
function initLearningPath() {
  var btn = document.getElementById("path-btn");
  var resultEl = document.getElementById("path-result");

  btn.addEventListener("click", function () {
    var topic = document.getElementById("path-topic").value.trim();
    if (!topic) {
      showToast("请输入学习方向", "error");
      return;
    }
    var level = document.getElementById("path-level").value;

    resultEl.innerHTML = "";
    btn.disabled = true;
    showLoading(true);

    API.getLearningPath(topic, level)
      .then(function (data) {
        resultEl.innerHTML = simpleMarkdown(data.path);
      })
      .catch(function (err) {
        resultEl.innerHTML = '<p class="error-hint">生成失败：' + err.message + "</p>";
      })
      .finally(function () {
        showLoading(false);
        btn.disabled = false;
      });
  });
}

// ============================================================
//   应用启动入口 —— DOM 加载完成后初始化所有模块
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  // ---- API 状态检查 ----
  fetch("/api/status")
    .then(function (r) { return r.json(); })
    .then(function (st) {
      if (st.data && !st.data.ready) {
        showToast("API Key 未配置：请在终端设置 OPENAI_API_KEY 环境变量后重启服务", "error");
        console.warn("[AI助手] API Key 未检测到，所有 AI 功能将返回降级提示");
      }
    })
    .catch(function () { });

  // ---- 主题切换（Dark Mode）with localStorage 持久化 ----
  var themeToggle = document.getElementById("theme-toggle");
  var savedTheme = localStorage.getItem("theme");

  function setTheme(isDark) {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    themeToggle.innerHTML = isDark ? "&#x2600;" : "&#x1F319;";   // ☀ / 🌙
    themeToggle.title = isDark ? "切换浅色模式" : "切换深色模式";
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }

  // 应用已保存主题（无保存记录时默认深色模式）
  if (savedTheme) {
    setTheme(savedTheme === "dark");
  } else {
    setTheme(true);
  }

  themeToggle.addEventListener("click", function () {
    var current = document.documentElement.getAttribute("data-theme");
    setTheme(current !== "dark");
  });

  // ---- 全局快捷键 ----
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      var askPanel = document.getElementById("panel-ask");
      if (askPanel.classList.contains("active")) {
        document.getElementById("ask-input").focus();
      }
    }
    if (e.key === "Escape") {
      var editor = document.getElementById("notes-editor");
      if (editor && editor.style.display === "flex") {
        document.getElementById("notes-cancel-btn").click();
      }
    }
  });

  // 绑定标签切换
  document.querySelectorAll("#tab-nav .tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      switchTab(this.dataset.tab);
    });
  });

  // 初始化各功能模块
  initChat();
  initNotes();
  initQuiz();
  initAsk();
  initExplain();
  initLearningPath();
});
