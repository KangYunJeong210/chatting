/* ============
  Gemini Chat Saves
  - localStorage에 여러 대화(threads)를 저장
  - 목록에서 선택하면 해당 대화로 복귀
============== */

const LS_KEY = "gemini_chat_threads_v1";

const els = {
  listView: document.getElementById("listView"),
  chatView: document.getElementById("chatView"),
  threads: document.getElementById("threads"),
  messages: document.getElementById("messages"),
  composer: document.getElementById("composer"),
  input: document.getElementById("input"),
  sendBtn: document.getElementById("sendBtn"),
  newBtn: document.getElementById("newBtn"),
  backBtn: document.getElementById("backBtn"),
  subTitle: document.getElementById("subTitle"),
  toast: document.getElementById("toast"),
};

let state = {
  threads: [],
  currentId: null,
  isSending: false,
};

function uid() {
  return "t_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function nowISO() {
  return new Date().toISOString();
}

function formatKoreanTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString("ko-KR", { hour12: false });
  } catch {
    return iso;
  }
}

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.threads)) {
      state.threads = parsed.threads;
      state.currentId = parsed.currentId || null;
    } else {
      state.threads = [];
      state.currentId = null;
    }
  } catch {
    state.threads = [];
    state.currentId = null;
  }
}

function save() {
  localStorage.setItem(LS_KEY, JSON.stringify({
    threads: state.threads,
    currentId: state.currentId
  }));
}

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (els.toast.hidden = true), 1600);
}

function getThread(id) {
  return state.threads.find(t => t.id === id) || null;
}

function createThread() {
  const id = uid();
  const thread = {
    id,
    title: "새 대화",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    messages: [
      { role: "system", text: "너는 친절한 어시스턴트야. 사용자의 언어(한국어)에 자연스럽게 답해." , ts: nowISO() }
    ]
  };
  state.threads.unshift(thread);
  state.currentId = id;
  save();
  return id;
}

function deleteThread(id) {
  state.threads = state.threads.filter(t => t.id !== id);
  if (state.currentId === id) state.currentId = null;
  save();
}

function renameThread(id, newTitle) {
  const t = getThread(id);
  if (!t) return;
  t.title = newTitle.trim() || "대화";
  t.updatedAt = nowISO();
  save();
}

function smartTitleFromFirstUserMessage(thread) {
  const firstUser = thread.messages.find(m => m.role === "user" && m.text);
  if (!firstUser) return null;
  const s = firstUser.text.trim().replace(/\s+/g, " ");
  return s.length > 18 ? s.slice(0, 18) + "…" : s;
}

function toListView() {
  els.listView.hidden = false;
  els.chatView.hidden = true;
  els.backBtn.hidden = true;
  els.subTitle.textContent = "대화 목록";
  renderList();
}

function toChatView(id) {
  state.currentId = id;
  save();
  els.listView.hidden = true;
  els.chatView.hidden = false;
  els.backBtn.hidden = false;

  const t = getThread(id);
  els.subTitle.textContent = t ? t.title : "대화";
  renderChat();
  focusInputSoon();
}

function focusInputSoon() {
  setTimeout(() => {
    els.input.focus();
  }, 50);
}

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderList() {
  const sorted = [...state.threads].sort((a,b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  if (sorted.length === 0) {
    els.threads.innerHTML = `
      <div class="thread">
        <div class="thread-main">
          <div class="thread-title">아직 저장된 대화가 없어요</div>
          <div class="thread-meta">오른쪽 위 “새 대화”로 시작해보자</div>
        </div>
      </div>
    `;
    return;
  }

  els.threads.innerHTML = sorted.map(t => {
    const last = [...t.messages].reverse().find(m => m.role !== "system" && m.text) || null;
    const preview = last ? last.text.trim().replace(/\s+/g," ").slice(0, 60) : "대화를 시작해보자";
    return `
      <div class="thread" data-id="${t.id}">
        <div class="thread-main">
          <div class="thread-title">${escapeHtml(t.title || "대화")}</div>
          <div class="thread-meta">
            ${escapeHtml(preview)} · ${escapeHtml(formatKoreanTime(t.updatedAt))}
          </div>
        </div>
        <div class="thread-actions">
          <button class="small-btn" data-act="open" data-id="${t.id}">열기</button>
          <button class="small-btn" data-act="rename" data-id="${t.id}">이름</button>
          <button class="small-btn danger" data-act="delete" data-id="${t.id}">삭제</button>
        </div>
      </div>
    `;
  }).join("");

  els.threads.querySelectorAll("button[data-act]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = btn.dataset.act;
      const id = btn.dataset.id;
      if (act === "open") {
        toChatView(id);
      } else if (act === "delete") {
        const t = getThread(id);
        if (!t) return;
        if (confirm(`"${t.title}" 대화를 삭제할까요?`)) {
          deleteThread(id);
          renderList();
          toast("삭제했어");
        }
      } else if (act === "rename") {
        const t = getThread(id);
        if (!t) return;
        const next = prompt("대화 이름을 바꿔줘", t.title || "대화");
        if (next === null) return;
        renameThread(id, next);
        renderList();
        toast("이름 변경 완료");
      }
    });
  });

  // 카드 누르면 열기
  els.threads.querySelectorAll(".thread").forEach(card => {
    card.addEventListener("click", () => {
      const id = card.dataset.id;
      if (id) toChatView(id);
    });
  });
}

function renderChat() {
  const t = getThread(state.currentId);
  if (!t) return toListView();

  els.subTitle.textContent = t.title || "대화";

  const visible = t.messages.filter(m => m.role !== "system");
  els.messages.innerHTML = visible.map(m => {
    const roleClass = m.role === "user" ? "user" : "ai";
    const roleLabel = m.role === "user" ? "YOU" : "GEMINI";
    return `
      <div class="row ${roleClass}">
        <div>
          <div class="bubble">${escapeHtml(m.text || "")}</div>
          <div class="badge">${roleLabel} · ${escapeHtml(formatKoreanTime(m.ts))}</div>
        </div>
      </div>
    `;
  }).join("");

  // 스크롤 아래로
  requestAnimationFrame(() => {
    els.messages.scrollTop = els.messages.scrollHeight;
  });
}

function autosizeTextarea(el) {
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 140) + "px";
}

els.input.addEventListener("input", () => autosizeTextarea(els.input));

async function sendMessage(text) {
  const t = getThread(state.currentId);
  if (!t) return;

  const userMsg = { role: "user", text, ts: nowISO() };
  t.messages.push(userMsg);
  t.updatedAt = nowISO();

  // 첫 유저 메시지면 제목 자동 지정
  if ((t.title === "새 대화" || !t.title) && t.messages.filter(m => m.role === "user").length === 1) {
    const st = smartTitleFromFirstUserMessage(t);
    if (st) t.title = st;
  }

  save();
  renderChat();

  // AI 자리 표시
  const placeholder = { role: "assistant", text: "…", ts: nowISO(), _placeholder: true };
  t.messages.push(placeholder);
  t.updatedAt = nowISO();
  save();
  renderChat();

  state.isSending = true;
  els.sendBtn.disabled = true;

  try {
    // 서버로 보낼 컨텍스트(최근 N개로 제한)
    const context = t.messages
      .filter(m => !m._placeholder && m.role !== "system")
      .slice(-24)
      .map(m => ({ role: m.role === "assistant" ? "model" : "user", text: m.text }));

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // 필요하면 여기서 게임/시나리오 프롬프트를 system처럼 넣을 수도 있음
        context,
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `HTTP ${res.status}`);
    }

    const data = await res.json();
    const reply = (data && data.text) ? String(data.text) : "(응답 없음)";

    // placeholder 교체
    const idx = t.messages.findIndex(m => m._placeholder);
    if (idx !== -1) {
      t.messages[idx] = { role: "assistant", text: reply, ts: nowISO() };
    } else {
      t.messages.push({ role: "assistant", text: reply, ts: nowISO() });
    }

    t.updatedAt = nowISO();
    save();
    renderChat();
  } catch (e) {
    const idx = t.messages.findIndex(m => m._placeholder);
    const msg = `에러: ${String(e.message || e)}`;
    if (idx !== -1) t.messages[idx] = { role: "assistant", text: msg, ts: nowISO() };
    else t.messages.push({ role: "assistant", text: msg, ts: nowISO() });

    t.updatedAt = nowISO();
    save();
    renderChat();
    toast("요청 실패(로그 확인)");
  } finally {
    state.isSending = false;
    els.sendBtn.disabled = false;
    focusInputSoon();
  }
}

els.composer.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.isSending) return;
  const text = els.input.value.trim();
  if (!text) return;

  els.input.value = "";
  autosizeTextarea(els.input);
  await sendMessage(text);
});

els.newBtn.addEventListener("click", () => {
  const id = createThread();
  toChatView(id);
  toast("새 대화 생성");
});

els.backBtn.addEventListener("click", () => {
  toListView();
});

// 초기 부팅
load();
toListView();

// 마지막 열었던 대화 자동 복귀(원하면 켜기)
// if (state.currentId && getThread(state.currentId)) toChatView(state.currentId);
