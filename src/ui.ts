import { AGENT_ORDER, AGENTS, PRESETS, QUICK_REVISES, TASKS, buildFreeformTask } from './data';
import type { AgentId, Deliverable, LogEntry, TaskDef } from './types';
import type { OfficeEngine, StatusState } from './engine';
import type { BridgeClient } from './bridge';

const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  pencil:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4zM14.5 5.5l4 4"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 6.3L20.5 11l-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-1.7L12 3z"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5zM8 4v6h8V4M8 20v-6h8v6"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.5 1.5M14 11a4 4 0 00-5.7 0l-3 3A4 4 0 0011 19.7l1.5-1.5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 00-2 2v9"/></svg>',
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(s: string): string {
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return out;
}

function renderDoc(md: string): string {
  const lines = md.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let code: string[] | null = null;
  let table: string[] = [];

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };
  const flushTable = () => {
    if (!table.length) return;
    const rows = table
      .filter((r) => !/^\|?[\s:|-]+\|?$/.test(r))
      .map((r) =>
        r
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim()),
      );
    if (rows.length) {
      const head = rows.shift()!;
      out.push('<div class="doc-table-wrap"><table class="doc-table"><thead><tr>');
      head.forEach((h) => out.push(`<th>${inline(h)}</th>`));
      out.push('</tr></thead><tbody>');
      rows.forEach((r) => {
        out.push('<tr>');
        r.forEach((cell) => out.push(`<td>${inline(cell)}</td>`));
        out.push('</tr>');
      });
      out.push('</tbody></table></div>');
    }
    table = [];
  };
  const flushAll = () => {
    closeList();
    flushTable();
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (code !== null) {
      if (line.trim().startsWith('```')) {
        out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
        code = null;
      } else {
        code.push(raw);
      }
      continue;
    }

    if (/^\s*```/.test(line)) {
      flushAll();
      code = [];
      continue;
    }

    if (line.trim().startsWith('|')) {
      closeList();
      table.push(line.trim());
      continue;
    } else {
      flushTable();
    }

    if (!line.trim()) {
      closeList();
      continue;
    }

    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      closeList();
      const level = Math.min(4, h[1].length + 1);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      closeList();
      out.push('<hr />');
      continue;
    }

    if (line.startsWith('>')) {
      closeList();
      out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }

    const ol = /^\s*(\d+)\.\s+(.*)$/.exec(line);
    if (ol) {
      if (list !== 'ol') {
        closeList();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(ol[2])}</li>`);
      continue;
    }

    const check = /^\s*-\s+\[( |x|X)\]\s+(.*)$/.exec(line);
    if (check) {
      if (list !== 'ul') {
        closeList();
        out.push('<ul class="doc-check">');
        list = 'ul';
      }
      out.push(`<li><span class="tick">${check[1].trim() ? '✓' : ''}</span>${inline(check[2])}</li>`);
      continue;
    }

    const ul = /^\s*[-•]\s+(.*)$/.exec(line);
    if (ul) {
      if (list !== 'ul') {
        closeList();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(ul[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${inline(line)}</p>`);
  }
  if (code !== null) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
  flushAll();
  return out.join('\n');
}

const SKIP_KEY = 'ai-office.skipClaude';

function readSkipSetting(): boolean {
  try {
    return localStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

export class UI {
  private engine: OfficeEngine | null = null;
  private bridge: BridgeClient;
  private logs: LogEntry[] = [];
  private taskLabel = '';
  private isBusy = false;
  private skipClaude = readSkipSetting();
  private modal: { el: HTMLElement; close: () => void; openedAt: number } | null = null;
  private logSeq = 0;
  private unread = 0;
  private progressAgent: AgentId | 'system' | null = null;
  private progressRows: HTMLElement[] = [];

  private el = {
    teamList: document.getElementById('teamList') as HTMLElement,
    taskState: document.getElementById('taskState') as HTMLElement,
    logFeed: document.getElementById('logFeed') as HTMLElement,
    logFeedMobile: document.getElementById('logFeedMobile') as HTMLElement,
    presetRow: document.getElementById('presetRow') as HTMLElement,
    cmdForm: document.getElementById('cmdForm') as HTMLFormElement,
    cmdInput: document.getElementById('cmdInput') as HTMLInputElement,
    cmdSubmit: document.getElementById('cmdSubmit') as HTMLButtonElement,
    modeBtn: document.getElementById('modeBtn') as HTMLButtonElement,
    helpBtn: document.getElementById('helpBtn') as HTMLButtonElement,
    modalRoot: document.getElementById('modalRoot') as HTMLElement,
    toastRoot: document.getElementById('toastRoot') as HTMLElement,
    logToggle: document.getElementById('logToggle') as HTMLButtonElement,
    logBadge: document.getElementById('logBadge') as HTMLElement,
    logSheet: document.getElementById('logSheet') as HTMLElement,
    logSheetClose: document.getElementById('logSheetClose') as HTMLButtonElement,
    logClear: document.getElementById('logClear') as HTMLButtonElement,
    recenterBtn: document.getElementById('recenterBtn') as HTMLButtonElement,
    dock: document.getElementById('dock') as HTMLElement,
    skipClaudeBtn: document.getElementById('skipClaudeBtn') as HTMLButtonElement,
  };

  constructor(bridge: BridgeClient) {
    this.bridge = bridge;
    this.buildTeam();
    this.buildPresets();
    this.bind();
    this.renderMode();
    this.paintSkip();
    for (const feed of [this.el.logFeed, this.el.logFeedMobile]) {
      feed.innerHTML = '<li class="log-empty">아직 기록이 없어요. 지시를 내려보세요.</li>';
    }
  }

  attach(engine: OfficeEngine): void {
    this.engine = engine;
    engine.setSkipClaude(this.skipClaude);
  }

  /* ── static UI ── */
  private buildTeam(): void {
    this.el.teamList.innerHTML = AGENT_ORDER.map((id) => {
      const a = AGENTS[id];
      return `<li class="team-item" data-agent="${id}" role="button" tabindex="0" aria-label="${a.name} 상태">
        <span class="avatar" style="--c1:${a.color};--c2:${a.color2}">${a.short}</span>
        <div class="team-meta">
          <div class="team-name">${a.name} <em>${a.role}</em></div>
          <div class="team-status">${id === 'hoshi' ? '대표님 주문 대기 중' : '대기 중 · 식탁'}</div>
        </div>
        <span class="team-ping"></span>
      </li>`;
    }).join('');

    this.el.teamList.querySelectorAll<HTMLElement>('.team-item').forEach((item) => {
      const open = (): void => {
        const id = item.dataset.agent as AgentId;
        if (id && this.engine?.hasHand(id)) this.engine.openReview();
      };
      item.addEventListener('click', open);
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  private buildPresets(): void {
    this.el.presetRow.innerHTML = PRESETS.map(
      (p, i) =>
        `<button class="preset-chip" type="button" data-preset="${p.id}"><span class="num">${i + 1}</span>${p.chip}</button>`,
    ).join('');
    this.el.presetRow.querySelectorAll<HTMLButtonElement>('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = PRESETS.find((p) => p.id === btn.dataset.preset);
        if (!preset) return;
        const task = TASKS[preset.id];
        if (task) void this.startTask(task);
      });
    });
  }

  private bind(): void {
    this.el.cmdForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = this.el.cmdInput.value.trim();
      if (!value) {
        this.el.cmdInput.focus();
        return;
      }
      this.el.cmdInput.value = '';
      void this.startTask(buildFreeformTask(value));
    });

    this.el.modeBtn.addEventListener('click', () => this.openBridgeModal());
    this.el.helpBtn.addEventListener('click', () => this.openHelpModal());
    this.el.skipClaudeBtn.addEventListener('click', () => this.toggleSkipClaude());
    this.el.logClear.addEventListener('click', () => this.clearLog());
    this.el.logToggle.addEventListener('click', () => this.toggleLogSheet(true));
    this.el.logSheetClose.addEventListener('click', () => this.toggleLogSheet(false));
    this.el.recenterBtn.addEventListener('click', () => {
      this.engine?.recenter();
      this.el.recenterBtn.hidden = true;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal) this.modal.close();
    });
  }

  /* ── engine hooks ── */
  get claudeSkipped(): boolean {
    return this.skipClaude;
  }

  private paintSkip(): void {
    const btn = this.el.skipClaudeBtn;
    if (!btn) return;
    btn.setAttribute('aria-checked', String(this.skipClaude));
    btn.classList.toggle('is-on', this.skipClaude);
    const label = btn.querySelector('.skip-label') as HTMLElement | null;
    if (label) {
      label.innerHTML = this.skipClaude ? '클로드 제외 <em>켜짐</em>' : '클로드 제외 <em>(한도 초과 시)</em>';
    }
  }

  private toggleSkipClaude(): void {
    this.skipClaude = !this.skipClaude;
    this.paintSkip();
    this.engine?.setSkipClaude(this.skipClaude);
    try {
      localStorage.setItem(SKIP_KEY, this.skipClaude ? '1' : '0');
    } catch {
      /* private mode */
    }
    if (this.skipClaude) {
      this.toast('클로드 제외 — 제미나이·챗지피티 결과로만 진행합니다', 'warn');
      this.log('system', '클로드 제외 모드 켜짐 — 클로드 없이 제미나이·챗지피티로 진행합니다', true);
    } else {
      this.toast('클로드를 다시 포함합니다', 'info');
      this.log('system', '클로드 제외 모드 꺼짐 — 다시 3명이 함께 작업합니다', true);
    }
  }

  log(agent: AgentId | 'system', text: string, key = false): void {
    const time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    // 한자 교차검수처럼 배치가 길게 도는 작업은 진행 줄을 새로 쌓지 않고 한 줄로 갱신한다
    const isProgress = /검수 중\.\.\.|배치 \d+\/\d+ 완료|예문 데이터 준비 \d+\//.test(text);
    if (isProgress && this.progressAgent === agent) {
      const rows = this.progressRows.filter((li) => li.isConnected);
      if (rows.length) {
        for (const li of rows) {
          const t = li.querySelector('time');
          const s = li.querySelector('.log-text');
          if (t) t.textContent = time;
          if (s) s.textContent = text;
        }
        const last = this.logs[this.logs.length - 1];
        if (last && last.agent === agent && /진행|검수 중|배치|예문 데이터 준비/.test(last.text)) {
          last.text = text;
          last.ts = Date.now();
        }
        return;
      }
    }
    const entry: LogEntry = { id: `l${this.logSeq++}`, ts: Date.now(), agent, text, key };
    this.logs.push(entry);
    if (this.logs.length > 80) this.logs.shift();
    const created: HTMLElement[] = [];
    for (const feed of [this.el.logFeed, this.el.logFeedMobile]) {
      const empty = feed.querySelector('.log-empty');
      if (empty) empty.remove();
      const li = document.createElement('li');
      li.className = `log-entry${key ? ' is-key' : ''}`;
      li.dataset.progress = isProgress ? '1' : '0';
      const name = agent === 'system' ? '시스템' : AGENTS[agent].name;
      const color = agent === 'system' ? '#9aa7b8' : AGENTS[agent].color;
      li.style.setProperty('--c', color);
      li.innerHTML = `<time>${time}</time><b>${name}</b> · <span class="log-text">${esc(text)}</span>`;
      feed.appendChild(li);
      created.push(li);
      while (feed.children.length > 60) feed.removeChild(feed.firstElementChild!);
      feed.scrollTop = feed.scrollHeight;
    }
    this.progressAgent = isProgress ? agent : null;
    this.progressRows = isProgress ? created : [];
    if (window.innerWidth < 900 && this.el.logSheet.hidden) {
      this.unread += 1;
      this.el.logBadge.textContent = String(this.unread);
      this.el.logBadge.hidden = false;
    }
  }

  status(id: AgentId, text: string, state: StatusState): void {
    const item = this.el.teamList.querySelector<HTMLElement>(`[data-agent="${id}"]`);
    if (!item) return;
    const statusEl = item.querySelector('.team-status');
    if (statusEl) statusEl.textContent = text;
    item.classList.toggle('is-active', state === 'work');
    item.classList.toggle('is-review', state === 'review');
    const st = statusEl as HTMLElement | null;
    if (st) {
      st.classList.toggle('is-working', state === 'work');
      st.classList.toggle('is-review', state === 'review');
    }
  }

  taskState(state: 'idle' | 'running' | 'review' | 'done', label?: string): void {
    const el = this.el.taskState;
    const map: Record<string, string> = {
      idle: '대기 중',
      running: '작업 중',
      review: '확인 필요',
      done: '승인 완료',
    };
    el.textContent = map[state] ?? '대기 중';
    el.dataset.state = state;
    if (label) this.taskLabel = label;
    if (state === 'running') el.title = this.taskLabel;
  }

  deliverable(d: Deliverable, reopened: boolean): void {
    if (reopened) this.openReviewModal(d);
    else {
      this.toast('결과물 도착 — 캐릭터를 누르면 검토할 수 있어요', 'good');
      this.flashTeam(d.author);
    }
  }

  private flashTeam(id: AgentId): void {
    const item = this.el.teamList.querySelector<HTMLElement>(`[data-agent="${id}"]`);
    item?.classList.add('is-review');
  }

  toast(text: string, tone: 'good' | 'warn' | 'info' = 'info'): void {
    const div = document.createElement('div');
    div.className = `toast${tone === 'good' ? ' is-good' : tone === 'warn' ? ' is-warn' : ''}`;
    const icon = tone === 'good' ? ICONS.check : tone === 'warn' ? ICONS.spark : ICONS.spark;
    div.innerHTML = `${icon}<span>${esc(text)}</span>`;
    this.el.toastRoot.appendChild(div);
    window.setTimeout(() => {
      div.style.transition = 'opacity .3s ease, transform .3s ease';
      div.style.opacity = '0';
      div.style.transform = 'translateY(6px)';
      window.setTimeout(() => div.remove(), 320);
    }, 3400);
    while (this.el.toastRoot.children.length > 3) this.el.toastRoot.firstElementChild?.remove();
  }

  busy(busy: boolean): void {
    this.isBusy = busy;
    this.el.cmdSubmit.disabled = busy;
    this.el.cmdInput.disabled = busy;
    this.el.presetRow.querySelectorAll('button').forEach((b) => {
      (b as HTMLButtonElement).disabled = busy;
    });
    if (busy) this.el.cmdInput.placeholder = '대장과 팀이 뚝배기를 올리는 중…';
    else this.el.cmdInput.placeholder = '예: 다음 주 숏츠 주제 3개만 뽑아줘';
  }

  camera(following: boolean): void {
    this.el.recenterBtn.hidden = !following;
  }

  /* ── dispatch ── */
  private async startTask(task: TaskDef): Promise<void> {
    if (!this.engine || this.isBusy) return;
    this.toggleLogSheet(false);
    let resultPromise: Promise<Deliverable> | undefined;
    let revisionHandler: ((instruction: string, prev: Deliverable) => Promise<Deliverable>) | undefined;
    if (this.bridge.mode === 'live') {
      this.log('system', '로컬 브릿지 모드 — 실제 CLI로 실행합니다', true);
      const relayLog = (agent: string, text: string): void => {
        const id = (AGENT_ORDER as string[]).includes(agent) ? (agent as AgentId) : 'system';
        this.log(id, text);
      };
      const runOptions = {
        skipAgents: this.skipClaude ? (['claude'] as AgentId[]) : [],
        mode: task.kind,
      };
      resultPromise = this.bridge.runTask(task.prompt, task.label, relayLog, undefined, runOptions);
      resultPromise.catch(() => {
        /* handled by the engine */
      });
      revisionHandler = (instruction, prev) => {
        const p = this.bridge.runRevision(prev.id, instruction, relayLog, undefined, runOptions);
        p.catch(() => {
          /* handled by the engine */
        });
        return p;
      };
    }
    try {
      await this.engine.dispatchTask(task, resultPromise, revisionHandler);
    } catch (err) {
      this.toast(err instanceof Error ? err.message : '작업 중 문제가 생겼어요', 'warn');
    }
  }

  /* ── modals ── */
  private openModal(inner: HTMLElement, onClose?: () => void): void {
    this.closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.appendChild(inner);
    const close = (): void => {
      backdrop.remove();
      document.body.style.removeProperty('overflow');
      if (this.modal?.el === backdrop) this.modal = null;
      onClose?.();
    };
    backdrop.addEventListener('click', (e) => {
      // a touch that opens the sheet also emits a synthetic click; ignore that one
      if (e.target === backdrop && Date.now() - openedAt > 320) close();
    });
    const openedAt = Date.now();
    this.el.modalRoot.appendChild(backdrop);
    this.modal = { el: backdrop, close, openedAt };
  }

  private closeModal(): void {
    if (this.modal) this.modal.close();
    this.modal = null;
  }

  private openReviewModal(d: Deliverable): void {
    const a = AGENTS[d.author];
    const revised = d.version > 1;
    const card = document.createElement('div');
    card.className = 'modal';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', '결과물 검토');

    const revisionBlock = d.revisions.length
      ? `<div class="revision-history"><b>대표님 수정 지시 ${d.revisions.length}건</b>${d.revisions
          .map((r, i) => `<div>${i + 1}. ${esc(r)}</div>`)
          .join('')}</div>`
      : '';

    card.innerHTML = `
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:${a.color};--c2:${a.color2}">${a.short}</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">
            결과물 검토 · 피쿠리 대장 결재 라인
            <span class="ver${revised ? ' is-revised' : ''}">v${d.version}</span>
          </div>
          <h2>${esc(d.title)}</h2>
          <p>${a.name} · ${a.role} · ${new Date(d.createdAt).toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })} 작성</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        ${revisionBlock}
        <div class="doc">${renderDoc(d.body)}</div>
      </div>
      <div class="modal-foot">
        <div class="revise-box" hidden>
          <label for="reviseInput">수정 지시</label>
          <textarea id="reviseInput" placeholder="예: 1편 훅을 더 세게, 썸네일 문구는 6자로"></textarea>
          <div class="quick-revises">
            ${QUICK_REVISES.map((q) => `<button type="button" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}
          </div>
        </div>
        <p class="foot-note">${ICONS.save}<span>승인하면 저장 준비가 끝나요. 수정 지시를 보내면 ${a.name}가 다시 작업합니다.</span></p>
        <div class="actions">
          <button class="btn btn--secondary btn--copy" type="button" data-act="copy" title="제미나이·챗지피티 결과 전체를 한 번에 복사">${ICONS.copy}<span>결과 복사</span></button>
          <button class="btn btn--secondary" type="button" data-act="revise">${ICONS.pencil}<span>수정 지시</span></button>
          <button class="btn btn--primary" type="button" data-act="approve">${ICONS.check}<span>승인</span></button>
        </div>
      </div>`;

    const foot = card.querySelector('.modal-foot') as HTMLElement;
    const reviseBox = card.querySelector('.revise-box') as HTMLElement;
    const textarea = card.querySelector('#reviseInput') as HTMLTextAreaElement;
    const actions = card.querySelector('.actions') as HTMLElement;
    const footNote = card.querySelector('.foot-note') as HTMLElement;

    const setRevising = (on: boolean): void => {
      reviseBox.hidden = !on;
      footNote.hidden = on;
      actions.innerHTML = on
        ? `<button class="btn btn--ghost" type="button" data-act="cancel">취소</button>
           <button class="btn btn--primary" type="button" data-act="send">${ICONS.pencil}<span>수정 지시 보내기</span></button>`
        : `<button class="btn btn--secondary" type="button" data-act="revise">${ICONS.pencil}<span>수정 지시</span></button>
           <button class="btn btn--primary" type="button" data-act="approve">${ICONS.check}<span>승인</span></button>`;
      if (on) {
        textarea.focus();
        foot.scrollIntoView({ block: 'nearest' });
      }
    };

    card.querySelectorAll<HTMLButtonElement>('.quick-revises button').forEach((b) => {
      b.addEventListener('click', () => {
        const q = b.dataset.quick ?? '';
        textarea.value = textarea.value ? `${textarea.value.replace(/\s*$/, '')}, ${q}` : q;
        textarea.focus();
      });
    });

    actions.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('button');
      if (!target) return;
      const act = target.dataset.act;
      if (act === 'revise') setRevising(true);
      else if (act === 'cancel') setRevising(false);
      else if (act === 'copy') {
        void this.copyDeliverable(d, target as HTMLButtonElement);
      } else if (act === 'approve') {
        (target as HTMLButtonElement).disabled = true;
        this.closeModal();
        this.engine?.approveReview();
      } else if (act === 'send') {
        const text = textarea.value.trim() || '수정 방향은 담당자 판단에 맡깁니다.';
        (target as HTMLButtonElement).disabled = true;
        this.closeModal();
        this.engine?.reviseReview(text);
        this.toast('수정 지시를 전달했어요', 'info');
      }
    });

    (card.querySelector('.modal-close') as HTMLElement).addEventListener('click', () => this.closeModal());
    this.openModal(card);
  }

  /** one-click copy of the whole report so it can be pasted straight to Hoshi */
  private async copyDeliverable(d: Deliverable, btn: HTMLButtonElement): Promise<void> {
    const author = AGENTS[d.author];
    const stamp = new Date(d.createdAt).toLocaleString('ko-KR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const text = `# ${d.title}\n\n${d.body}\n\n---\n${author.name} · v${d.version} · ${stamp}`;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      /* fall back to execCommand below */
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      this.toast('자동 복사가 막혀 있어요 — 결과를 길게 눌러 복사해 주세요', 'warn');
      return;
    }
    const label = btn.querySelector('span');
    if (label) {
      const prev = label.textContent || '결과 복사';
      label.textContent = '복사됨';
      window.setTimeout(() => {
        label.textContent = prev;
      }, 1600);
    }
    this.toast('결과를 복사했어요 — 피쿠리에게 그대로 붙여넣으면 됩니다', 'good');
  }

  private openBridgeModal(): void {
    const card = document.createElement('div');
    card.className = 'modal modal--narrow';
    card.innerHTML = `
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:#3a6ae4;--c2:#1b3478">⚙</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">LOCAL BRIDGE · WINDOWS PC</div>
          <h2>로컬 브릿지 연결</h2>
          <p>윈도우 PC에서 실제 AI CLI와 연결합니다</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <p style="font-size:12.5px;line-height:1.65;color:#4c5b70;margin:2px 0 14px">
          <b>데모 모드</b>에서는 모든 결과가 샘플로 만들어집니다. 윈도우 PC에서
          <code>bridge/start-windows.bat</code>을 실행하면 <b>Claude Code · Gemini CLI</b>가
          실제로 이 사무실의 지시를 받아 작업합니다. 클로드를 제외한 지시는 브릿지에도
          <code>skipAgents</code>로 전달되고, 클로드가 한도 초과를 돌려주면 자동으로 제외하고 완료합니다.
        </p>
        <div class="field">
          <label for="bridgeUrl">브릿지 주소</label>
          <input id="bridgeUrl" type="text" value="${esc(this.bridge.url)}" placeholder="http://localhost:3456" />
          <p class="field-help">보통 <code>http://localhost:3456</code> 이에요. 브릿지가 사무실 화면까지 같이 띄우면 자동으로 연결됩니다.</p>
        </div>
        <div class="status-list" id="bridgeStatus">
          <div class="status-row"><span class="led"></span>브릿지 서버 <em>연결 안 됨</em></div>
          <div class="status-row"><span class="led"></span>Claude Code <em>-</em></div>
          <div class="status-row"><span class="led"></span>Gemini <em>-</em></div>
          <div class="status-row"><span class="led"></span>OpenAI API <em>-</em></div>
          <div class="status-row"><span class="led"></span>GitHub 공용 우체통 <em>-</em></div>
        </div>
        <p class="field-help" id="syncHint">브릿지를 연결하면 피쿠리와 주고받는 GitHub 우체통 상태도 여기서 보여요.</p>
        <div class="section-title">브릿지 준비 순서 (윈도우)</div>
        <ol class="steps-list">
          <li>Node.js LTS 설치 — <code>nodejs.org</code></li>
          <li><code>npm i -g @anthropic-ai/claude-code</code> 후 <code>claude</code> 로그인 (Claude Max)</li>
          <li><code>npm i -g @google/gemini-cli</code> 후 <code>gemini</code> 로그인 — 또는 <code>setx GEMINI_API_KEY "AIza..."</code> (CLI 없이 바로 동작)</li>
          <li>선택: <code>setx OPENAI_API_KEY "sk-..."</code></li>
          <li>선택: <code>setx GITHUB_TOKEN "ghp_..."</code> → 피쿠리와 GitHub 우체통 자동 연결</li>
          <li><code>bridge\\start-windows.bat</code> 실행 → 창을 켜둔 채로</li>
          <li>여기서 <b>연결 테스트</b> → 사무실에서 지시</li>
        </ol>
      </div>
      <div class="modal-foot">
        <p class="foot-note">${ICONS.link}<span>연결에 실패해도 데모 모드는 그대로 동작합니다.</span></p>
        <div class="actions">
          ${this.bridge.mode === 'live' ? '<button class="btn btn--ghost" type="button" data-act="disconnect">데모로 전환</button>' : ''}
          <button class="btn btn--primary" type="button" data-act="connect">${ICONS.spark}<span>연결 테스트</span></button>
        </div>
      </div>`;

    const input = card.querySelector('#bridgeUrl') as HTMLInputElement;
    const status = card.querySelector('#bridgeStatus') as HTMLElement;
    const syncHint = card.querySelector('#syncHint') as HTMLElement;
    const connectBtn = card.querySelector('[data-act="connect"]') as HTMLButtonElement;

    const paint = (): void => {
      const h = this.bridge.health;
      const rows = status.querySelectorAll('.status-row');
      const set = (i: number, ok: boolean | null, label: string, detail: string): void => {
        const row = rows[i];
        const led = row.querySelector('.led') as HTMLElement;
        led.className = `led${ok === true ? ' ok' : ok === false ? ' bad' : ''}`;
        row.innerHTML = `<span class="led${ok === true ? ' ok' : ok === false ? ' bad' : ''}"></span>${label} <em>${esc(detail)}</em>`;
      };
      if (!h) {
        set(0, false, '브릿지 서버', '연결 안 됨');
        set(1, null, 'Claude Code', '-');
        set(2, null, 'Gemini CLI', '-');
        set(3, null, 'OpenAI API', '-');
        set(4, null, 'GitHub 공용 우체통', '브릿지 연결 후 확인');
        syncHint.textContent = '브릿지를 연결하면 피쿠리와 주고받는 GitHub 우체통 상태도 여기서 보여요.';
        return;
      }
      set(0, true, '브릿지 서버', `연결됨 · ${h.platform ?? 'win32'}`);
      const claude = h.clis?.claude;
      const gem = h.clis?.gemini;
      const oai = h.clis?.openai;
      set(1, !!claude?.installed, 'Claude Code', claude?.installed ? claude.version || '설치됨' : '미설치 (데모 응답)');
      set(2, !!gem?.installed, 'Gemini', gem?.installed ? (gem.mode === 'api' ? `API (${gem.model})` : gem.version || '설치됨') : '미설치 (데모 응답)');
      set(3, !!oai?.installed, 'OpenAI API', oai?.installed ? oai.model || '키 설정됨' : '키 없음 (선택)');

      // GitHub 공용 우체통 (피쿠리 ↔ PC)
      const sy = h.sync;
      const syncMode = sy?.mode ?? 'none';
      const syncOn = !!sy?.enabled;
      set(
        4,
        syncOn,
        'GitHub 공용 우체통',
        syncOn
          ? syncMode === 'git'
            ? '연결됨 (git)'
            : syncMode === 'token'
              ? '연결됨 (token)'
              : '연결됨'
          : '미설정 — GITHUB_TOKEN 또는 git 로그인 필요',
      );
      if (syncOn) {
        const when = sy?.lastSyncAt ? new Date(sy.lastSyncAt) : null;
        const time = when && !Number.isNaN(when.getTime())
          ? when.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
          : null;
        const pending = sy?.pending ? ` · 처리 중 ${sy.pending}건` : '';
        syncHint.textContent = sy?.lastError
          ? `최근 문제: ${sy.lastError.slice(0, 90)}`
          : `피쿠리가 올린 지시를 15초마다 받아 실행하고, 결과를 GitHub(${sy?.repo ?? 'kangbitna90/Ai-office'})에 되돌려 올립니다${time ? ` · 마지막 ${time}` : ''}${pending}`;
      } else {
        syncHint.textContent = `자동 주고받기 설정: 윈도우에서 setx GITHUB_TOKEN "ghp_..." 후 새 터미널로 브릿지 재실행 (저장소 Contents 읽기/쓰기 권한). ${sy?.reason ? String(sy.reason).slice(0, 80) : ''}`.trim();
      }
    };
    paint();

    // 모달을 열 때 최신 상태(우체통 동기화 포함)를 한 번 더 읽는다
    if (this.bridge.mode === 'live') {
      void this.bridge.refreshHealth().then(() => paint());
    }

    connectBtn.addEventListener('click', async () => {
      connectBtn.disabled = true;
      connectBtn.querySelector('span')!.textContent = '연결 중…';
      const res = await this.bridge.connect(input.value.trim());
      connectBtn.disabled = false;
      connectBtn.querySelector('span')!.textContent = '연결 테스트';
      paint();
      this.renderMode();
      if (res.ok) {
        localStorage.setItem('ai-office.bridge', this.bridge.url);
        this.toast('로컬 브릿지에 연결됐어요', 'good');
        this.log('system', '로컬 브릿지 연결됨 — 이제 실제 CLI로 작업합니다', true);
        window.setTimeout(() => this.closeModal(), 700);
      } else {
        this.toast('브릿지를 찾지 못했어요. start-windows.bat 실행을 확인해 주세요', 'warn');
      }
    });

    card.querySelector('[data-act="disconnect"]')?.addEventListener('click', () => {
      this.bridge.disconnect();
      this.renderMode();
      this.toast('데모 모드로 돌아왔어요', 'info');
      this.closeModal();
    });

    (card.querySelector('.modal-close') as HTMLElement).addEventListener('click', () => this.closeModal());
    this.openModal(card);
  }

  private openHelpModal(): void {
    const card = document.createElement('div');
    card.className = 'modal modal--narrow';
    card.innerHTML = `
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:#e0a52f;--c2:#b47f10">복</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">HALMAE BOKGUK · GUEST GUIDE</div>
          <h2>24시간 돌아가는 막내할매집 사용법</h2>
          <p>대표님 주문 → 피쿠리 대장 → 팀이 상을 올림</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <ol class="steps-list">
          <li><b>아래 주문창</b>에서 준비된 4개 주문 중 하나를 누르거나, 자유롭게 주문을 입력하세요.</li>
          <li><b>피쿠리 대장</b>이 주방 패스에서 첫 주문을 넘기고, 담당자가 <b>1인 상차림(뚝배기·밥·반찬)</b>을 받아 식탁으로 옮깁니다.</li>
          <li>제미나이 → 챗지피티 → 클로드 순서로 <b>한 상씩 이어받아</b> 자기 식탁에서 일합니다. 식탁 위 뚝배기에서는 김이 계속 납니다.</li>
          <li>클로드 사용량이 한도에 걸리면 주문창 오른쪽 <b>클로드 제외</b>를 켜세요. 제미나이·챗지피티만으로 끝까지 진행합니다.</li>
          <li>마지막 담당자가 완성된 상을 <b>연회석</b>으로 옮기면 머리 위에 <b>확인 필요</b> 배지가 뜨고, 캐릭터나 팀 현황을 누르면 결과물을 볼 수 있습니다.</li>
          <li>검토 창에서 <b>결과 복사</b>로 보고서 전체를 한 번에 복사하거나, <b>승인</b>·<b>수정 지시</b>를 고르면 됩니다. 수정을 시키면 그 담당자가 한 상을 다시 올립니다.</li>
          <li>일이 없으면 팀은 <b>연회석</b>에 앉아 쉼니다. 챗지피티는 아이스 아메리카노를 들고 있어요.</li>
        </ol>
        <div class="section-title">모드</div>
        <p style="font-size:12px;line-height:1.7;color:#4c5b70;margin:0 0 8px">
          <b>데모 모드</b>는 브라우저만으로 동작하고, 결과물은 샘플입니다.<br />
          <b>로컬 브릿지</b>는 윈도우 PC의 Claude Code · Gemini CLI와 연결해 실제로 작업시킵니다.
          오른쪽 위 상태 버튼에서 전환하세요.
        </p>
        <p class="field-help">화면을 드래그하면 사무실을 둘러볼 수 있어요(모바일). 캐릭터를 누르면 현재 상태를 말합니다.</p>
      </div>
      <div class="modal-foot">
        <div class="actions">
          <button class="btn btn--primary" type="button" data-act="ok">알겠습니다</button>
        </div>
      </div>`;
    card.querySelector('[data-act="ok"]')?.addEventListener('click', () => this.closeModal());
    (card.querySelector('.modal-close') as HTMLElement).addEventListener('click', () => this.closeModal());
    this.openModal(card);
  }

  private renderMode(): void {
    const btn = this.el.modeBtn;
    const label = btn.querySelector('.mode-label') as HTMLElement;
    if (this.bridge.mode === 'live') {
      btn.dataset.mode = 'live';
      label.textContent = '로컬 브릿지';
      btn.title = `연결됨: ${this.bridge.url}`;
    } else if (this.bridge.mode === 'connecting') {
      btn.dataset.mode = 'connecting';
      label.textContent = '연결 확인 중';
    } else {
      btn.dataset.mode = 'demo';
      label.textContent = '데모 모드';
      btn.title = '데모 모드 / 로컬 브릿지 전환';
    }
  }

  private toggleLogSheet(open: boolean): void {
    this.el.logSheet.hidden = !open;
    this.el.logToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      this.unread = 0;
      this.el.logBadge.hidden = true;
      const feed = this.el.logFeedMobile;
      feed.scrollTop = feed.scrollHeight;
    }
  }

  private clearLog(): void {
    this.logs = [];
    for (const feed of [this.el.logFeed, this.el.logFeedMobile]) {
      feed.innerHTML = '<li class="log-empty">아직 기록이 없어요.</li>';
    }
    this.unread = 0;
    this.el.logBadge.hidden = true;
  }

  async tryAutoConnect(): Promise<void> {
    const saved = localStorage.getItem('ai-office.bridge');
    const sameOrigin = window.location.port === '3456';
    if (!saved && !sameOrigin) return;
    this.renderMode();
    const res = await this.bridge.connect(saved || undefined);
    this.renderMode();
    if (res.ok) {
      this.log('system', `로컬 브릿지 연결됨 (${this.bridge.url})`, true);
      this.toast('로컬 브릿지에 연결됐어요', 'good');
    }
  }
}
