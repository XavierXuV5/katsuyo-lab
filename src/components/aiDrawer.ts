import { getQuickPrompts } from '../data/aiQuickPrompts';
import { findLesson, getVerb } from '../data/curriculum';
import { UI_STRINGS } from '../i18n';
import type {
  AiChatMessage,
  AiConfigResponse,
  AiExtraContext,
  AiPageContext,
} from '../shared/aiTypes';
import type { Lang } from '../types';
import { escapeHtml } from '../utils/html';

const ACCESS_CODE_STORAGE_KEY = 'katsuyo_ai_code_v1';
const DRAWER_WIDTH_STORAGE_KEY = 'katsuyo_ai_drawer_width_v1';
const DEFAULT_DRAWER_WIDTH = 420;
const MIN_DRAWER_WIDTH = 340;
const MAX_DRAWER_WIDTH = 960;

export function clampDrawerWidth(width: number, viewportWidth: number): number {
  const maxAllowed = Math.max(
    MIN_DRAWER_WIDTH,
    Math.min(MAX_DRAWER_WIDTH, Math.floor(viewportWidth * 0.85))
  );
  if (!Number.isFinite(width)) return DEFAULT_DRAWER_WIDTH;
  return Math.round(Math.max(MIN_DRAWER_WIDTH, Math.min(maxAllowed, width)));
}

function loadSavedDrawerWidth(): number {
  try {
    const raw = Number.parseInt(localStorage.getItem(DRAWER_WIDTH_STORAGE_KEY) || '', 10);
    if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_DRAWER_WIDTH;
    return clampDrawerWidth(raw, typeof window !== 'undefined' ? window.innerWidth : 1280);
  } catch {
    return DEFAULT_DRAWER_WIDTH;
  }
}

function saveDrawerWidth(width: number): void {
  try {
    localStorage.setItem(DRAWER_WIDTH_STORAGE_KEY, String(width));
  } catch {
    // ignore storage errors
  }
}

export interface AiDrawerContextSnapshot {
  page: AiPageContext;
  lessonSlug: string;
  stepIndex: number;
  verbId: string;
  lang: Lang;
  extraContext?: AiExtraContext;
}

/**
 * Formats AI plain/markdown text into safe HTML by escaping raw HTML first.
 */
export function renderAiMessageHtml(raw: string): string {
  const safe = escapeHtml(raw);
  const withCode = safe.replace(/`([^`\n]+)`/g, '<code class="ai-inline-code">$1</code>');
  const withBold = withCode.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  return withBold
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, '<br />')}</p>`)
    .join('');
}

function loadSessionAccessCode(): string {
  try {
    return sessionStorage.getItem(ACCESS_CODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveSessionAccessCode(code: string): void {
  try {
    if (code) sessionStorage.setItem(ACCESS_CODE_STORAGE_KEY, code);
    else sessionStorage.removeItem(ACCESS_CODE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface AiDrawerController {
  mount(root: HTMLElement): void;
  open(options?: { prompt?: string; extraContext?: AiExtraContext }): void;
  close(): void;
  isOpen(): boolean;
  syncContext(): void;
}

export function createAiDrawerController(
  getContext: () => AiDrawerContextSnapshot,
  icons: { spark: string; close: string; send: string; trash: string }
): AiDrawerController {
  let hostEl: HTMLElement | null = null;
  let opened = false;
  let config: AiConfigResponse | null = null;
  let configLoading = false;
  let selectedModel = '';
  let accessCode = loadSessionAccessCode();
  let needsCodePrompt = false;
  let messages: AiChatMessage[] = [];
  let isStreaming = false;
  let errorText = '';
  let pendingExtra: AiExtraContext | undefined;
  let abortCtrl: AbortController | null = null;

  function currentCtx(): AiDrawerContextSnapshot {
    const snap = getContext();
    return pendingExtra ? { ...snap, extraContext: pendingExtra } : snap;
  }

  async function ensureConfig(force = false): Promise<void> {
    if ((config && !force) || configLoading) return;
    configLoading = true;
    renderBody();
    try {
      const res = await fetch('/api/ai/config', { method: 'GET', cache: 'no-store' });
      if (!res.ok) throw new Error('CONFIG_ERR');
      config = (await res.json()) as AiConfigResponse;
      if (config.enabled) {
        if (!selectedModel || !config.models.includes(selectedModel)) {
          selectedModel = config.defaultModel || config.models[0] || '';
        }
        needsCodePrompt = config.requiresAccessCode && !accessCode;
      }
    } catch {
      config = { enabled: false, requiresAccessCode: false, defaultModel: '', models: [] };
    } finally {
      configLoading = false;
      render();
    }
  }

  function renderHeader(): void {
    if (!hostEl) return;
    const ctx = currentCtx();
    const t = UI_STRINGS[ctx.lang];
    const { chapter, lesson } = findLesson(ctx.lessonSlug);
    const verb = getVerb(ctx.verbId);

    const titleEl = hostEl.querySelector<HTMLElement>('#aiDrawerTitleText');
    if (titleEl) titleEl.textContent = t.aiDrawerTitle;

    const badgeEl = hostEl.querySelector<HTMLElement>('#aiContextBadge');
    if (badgeEl) {
      badgeEl.textContent =
        ctx.page === 'practice' && ctx.extraContext?.questionPrompt
          ? `${t.navPractice} · ${ctx.extraContext.questionPrompt}`
          : t.aiContextBadge(chapter.number, lesson.title, verb.kanji);
    }

    const clearBtn = hostEl.querySelector<HTMLElement>('#aiClearBtn');
    if (clearBtn) clearBtn.textContent = t.aiClearChat;

    const modelSelect = hostEl.querySelector<HTMLSelectElement>('#aiModelSelect');
    if (modelSelect) {
      if (config && config.enabled && config.models.length > 1) {
        modelSelect.classList.remove('is-hidden');
        modelSelect.innerHTML = config.models
          .map(
            (m) =>
              `<option value="${escapeHtml(m)}" ${m === selectedModel ? 'selected' : ''}>${escapeHtml(m)}</option>`
          )
          .join('');
      } else {
        modelSelect.classList.add('is-hidden');
      }
    }
  }

  function renderBody(): void {
    if (!hostEl) return;
    const bodyEl = hostEl.querySelector<HTMLElement>('#aiMessagesWrap');
    if (!bodyEl) return;
    const ctx = currentCtx();
    const t = UI_STRINGS[ctx.lang];
    const { chapter } = findLesson(ctx.lessonSlug);

    if (configLoading && !config) {
      bodyEl.innerHTML = `<div class="ai-status-card"><span class="ai-spinner"></span></div>`;
      return;
    }

    if (config && !config.enabled) {
      bodyEl.innerHTML = `
        <div class="ai-status-card">
          <strong>${escapeHtml(t.aiNotConfiguredTitle)}</strong>
          <p>${escapeHtml(t.aiNotConfiguredDesc)}</p>
        </div>
      `;
      return;
    }

    const parts: string[] = [];

    if (needsCodePrompt) {
      parts.push(`
        <form class="ai-access-card" id="aiAccessCodeForm">
          <label class="ai-access-card__label" for="aiAccessCodeInput">${escapeHtml(t.aiAccessCodeLabel)}</label>
          <div class="ai-access-card__row">
            <input class="ai-access-card__input" id="aiAccessCodeInput" type="password" value="${escapeHtml(accessCode)}" placeholder="${escapeHtml(t.aiAccessCodePlaceholder)}" autocomplete="off" />
            <button class="btn btn--primary" type="submit">${escapeHtml(t.aiAccessCodeSave)}</button>
          </div>
        </form>
      `);
    }

    if (messages.length === 0) {
      const quickList = getQuickPrompts(chapter.id, ctx.page, ctx.lang);
      parts.push(`
        <div class="ai-welcome">
          <p class="ai-welcome__hint">${escapeHtml(t.aiWelcomeHint)}</p>
          <div class="ai-quick-list">
            ${quickList
              .map(
                (q) =>
                  `<button class="ai-quick-chip" type="button" data-ai-quick="${escapeHtml(q)}">${escapeHtml(q)}</button>`
              )
              .join('')}
          </div>
        </div>
      `);
    } else {
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        const isLastStreamingAssistant =
          isStreaming && i === messages.length - 1 && msg.role === 'assistant';
        const contentHtml =
          msg.role === 'user'
            ? `<p>${escapeHtml(msg.content).replace(/\n/g, '<br />')}</p>`
            : msg.content
              ? renderAiMessageHtml(msg.content)
              : `<span class="ai-typing-dots"><span></span><span></span><span></span></span>`;
        parts.push(`
          <div class="ai-msg ai-msg--${msg.role} ${isLastStreamingAssistant ? 'is-streaming' : ''}">
            <div class="ai-msg__bubble">${contentHtml}</div>
          </div>
        `);
      }
    }

    if (errorText) {
      parts.push(`<div class="ai-error-banner">${escapeHtml(errorText)}</div>`);
    }

    bodyEl.innerHTML = parts.join('');
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  function renderFooter(): void {
    if (!hostEl) return;
    const ctx = currentCtx();
    const t = UI_STRINGS[ctx.lang];
    const input = hostEl.querySelector<HTMLTextAreaElement>('#aiChatInput');
    const sendBtn = hostEl.querySelector<HTMLButtonElement>('#aiSendBtn');
    const stopBtn = hostEl.querySelector<HTMLButtonElement>('#aiStopBtn');
    const disabled = Boolean(config && !config.enabled);

    if (input) {
      input.placeholder = t.aiInputPlaceholder;
      input.disabled = disabled;
    }
    if (sendBtn) {
      sendBtn.classList.toggle('is-hidden', isStreaming);
      sendBtn.disabled = disabled || isStreaming;
      sendBtn.setAttribute('aria-label', t.aiSendBtn);
    }
    if (stopBtn) {
      stopBtn.classList.toggle('is-hidden', !isStreaming);
      stopBtn.textContent = t.aiStopBtn;
    }
  }

  function render(): void {
    if (!hostEl) return;
    hostEl.classList.toggle('is-open', opened);
    renderHeader();
    renderBody();
    renderFooter();
  }

  async function sendQuestion(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text || isStreaming) return;
    const ctx = currentCtx();
    const t = UI_STRINGS[ctx.lang];

    if (config && !config.enabled) return;
    if (config?.requiresAccessCode && !accessCode) {
      needsCodePrompt = true;
      renderBody();
      hostEl?.querySelector<HTMLInputElement>('#aiAccessCodeInput')?.focus();
      return;
    }

    errorText = '';
    messages.push({ role: 'user', content: text });
    messages.push({ role: 'assistant', content: '' });
    isStreaming = true;
    render();

    const controller = new AbortController();
    abortCtrl = controller;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (accessCode) {
        headers['X-Access-Code'] = accessCode;
      }

      const payloadMessages = messages.slice(0, -1);
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          page: ctx.page,
          lessonSlug: ctx.lessonSlug,
          stepIndex: ctx.stepIndex,
          verbId: ctx.verbId,
          lang: ctx.lang,
          model: selectedModel || undefined,
          extraContext: ctx.extraContext,
          messages: payloadMessages,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401) {
          needsCodePrompt = true;
          errorText =
            errJson.error === 'INVALID_ACCESS_CODE' ? t.aiAccessCodeInvalid : t.aiAccessCodePlaceholder;
        } else {
          errorText = t.aiErrorGeneric;
        }
        messages.pop();
        messages.pop();
        isStreaming = false;
        abortCtrl = null;
        render();
        return;
      }

      if (!res.body) {
        throw new Error('NO_STREAM');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (dataStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(dataStr) as {
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            };
            const delta =
              parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
            if (delta) {
              messages[messages.length - 1].content += delta;
              renderBody();
            }
          } catch {
            // ignore non-JSON SSE comments or partial keepalive lines
          }
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        errorText = t.aiErrorGeneric;
        if (!messages[messages.length - 1]?.content) {
          messages.pop();
        }
      }
    } finally {
      isStreaming = false;
      abortCtrl = null;
      render();
    }
  }

  return {
    mount(root: HTMLElement): void {
      hostEl = root;
      const ctx = currentCtx();
      const t = UI_STRINGS[ctx.lang];

      root.innerHTML = `
        <div class="ai-drawer-scrim" data-ai-close></div>
        <aside class="ai-drawer" id="aiDrawerPanel" role="dialog" aria-modal="true" aria-labelledby="aiDrawerTitleText">
          <div class="ai-drawer__resizer" id="aiDrawerResizer" role="separator" aria-orientation="vertical" aria-label="Resize AI drawer" tabindex="0"></div>
          <div class="ai-drawer__head">
            <div class="ai-drawer__title-wrap">
              <div class="ai-drawer__title-row">
                <span class="ai-drawer__icon">${icons.spark}</span>
                <h2 class="ai-drawer__title" id="aiDrawerTitleText">${escapeHtml(t.aiDrawerTitle)}</h2>
              </div>
              <div class="ai-context-badge" id="aiContextBadge"></div>
            </div>
            <div class="ai-drawer__head-actions">
              <select class="ai-model-select is-hidden" id="aiModelSelect" aria-label="Model"></select>
              <button class="ai-head-btn" type="button" id="aiClearBtn" title="${escapeHtml(t.aiClearChat)}">${escapeHtml(t.aiClearChat)}</button>
              <button class="modal-close" type="button" data-ai-close aria-label="Close">${icons.close}</button>
            </div>
          </div>
          <div class="ai-messages" id="aiMessagesWrap"></div>
          <form class="ai-composer" id="aiChatForm">
            <textarea class="ai-composer__input" id="aiChatInput" rows="1" placeholder="${escapeHtml(t.aiInputPlaceholder)}"></textarea>
            <button class="btn btn--primary ai-composer__send" type="submit" id="aiSendBtn" aria-label="${escapeHtml(t.aiSendBtn)}">${icons.send}</button>
            <button class="btn ai-composer__stop is-hidden" type="button" id="aiStopBtn">${escapeHtml(t.aiStopBtn)}</button>
          </form>
        </aside>
      `;

      root.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        if (target.closest('[data-ai-close]')) {
          this.close();
          return;
        }
        const quickBtn = target.closest<HTMLElement>('[data-ai-quick]');
        if (quickBtn) {
          const prompt = quickBtn.dataset.aiQuick || '';
          void sendQuestion(prompt);
          return;
        }
        if (target.closest('#aiClearBtn')) {
          abortCtrl?.abort();
          messages = [];
          errorText = '';
          pendingExtra = undefined;
          render();
          return;
        }
        if (target.closest('#aiStopBtn')) {
          abortCtrl?.abort();
        }
      });

      root.addEventListener('change', (e) => {
        const target = e.target as HTMLElement;
        if (target.id === 'aiModelSelect') {
          selectedModel = (target as HTMLSelectElement).value;
        }
      });

      root.addEventListener('submit', (e) => {
        const form = e.target as HTMLFormElement;
        if (form.id === 'aiAccessCodeForm') {
          e.preventDefault();
          const input = root.querySelector<HTMLInputElement>('#aiAccessCodeInput');
          accessCode = (input?.value || '').trim();
          saveSessionAccessCode(accessCode);
          needsCodePrompt = !accessCode;
          errorText = '';
          render();
          return;
        }
        if (form.id === 'aiChatForm') {
          e.preventDefault();
          const textarea = root.querySelector<HTMLTextAreaElement>('#aiChatInput');
          if (!textarea) return;
          const q = textarea.value;
          if (!q.trim()) return;
          textarea.value = '';
          textarea.style.height = '';
          void sendQuestion(q);
        }
      });

      const textarea = root.querySelector<HTMLTextAreaElement>('#aiChatInput');
      textarea?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          root.querySelector<HTMLFormElement>('#aiChatForm')?.requestSubmit();
        }
      });
      textarea?.addEventListener('input', () => {
        textarea.style.height = 'auto';
        textarea.style.height = `${Math.min(110, textarea.scrollHeight)}px`;
      });

      const drawerPanel = root.querySelector<HTMLElement>('#aiDrawerPanel');
      const resizer = root.querySelector<HTMLElement>('#aiDrawerResizer');
      let drawerWidth = loadSavedDrawerWidth();
      const applyDrawerWidth = (w: number, persist = false) => {
        drawerWidth = clampDrawerWidth(w, window.innerWidth);
        if (drawerPanel) {
          drawerPanel.style.setProperty('--ai-drawer-width', `${drawerWidth}px`);
        }
        if (persist) saveDrawerWidth(drawerWidth);
      };
      applyDrawerWidth(drawerWidth);

      if (resizer && drawerPanel) {
        let dragging = false;

        const onPointerMove = (ev: PointerEvent) => {
          if (!dragging) return;
          applyDrawerWidth(window.innerWidth - ev.clientX);
        };

        const endResize = () => {
          if (!dragging) return;
          dragging = false;
          drawerPanel.classList.remove('is-resizing');
          document.body.classList.remove('is-ai-resizing');
          saveDrawerWidth(drawerWidth);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', endResize);
          window.removeEventListener('pointercancel', endResize);
        };

        resizer.addEventListener('pointerdown', (ev) => {
          if (window.innerWidth < 640) return;
          ev.preventDefault();
          dragging = true;
          drawerPanel.classList.add('is-resizing');
          document.body.classList.add('is-ai-resizing');
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', endResize);
          window.addEventListener('pointercancel', endResize);
        });

        resizer.addEventListener('dblclick', () => {
          if (window.innerWidth < 640) return;
          applyDrawerWidth(DEFAULT_DRAWER_WIDTH, true);
        });

        resizer.addEventListener('keydown', (ev) => {
          if (window.innerWidth < 640) return;
          if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            applyDrawerWidth(drawerWidth + 24, true);
          } else if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            applyDrawerWidth(drawerWidth - 24, true);
          }
        });
      }

      render();
    },

    open(options?: { prompt?: string; extraContext?: AiExtraContext }): void {
      opened = true;
      if (options?.extraContext) {
        pendingExtra = options.extraContext;
      }
      render();
      void ensureConfig().then(() => {
        if (options?.prompt && config?.enabled && !needsCodePrompt) {
          void sendQuestion(options.prompt);
        } else {
          window.setTimeout(() => hostEl?.querySelector<HTMLTextAreaElement>('#aiChatInput')?.focus(), 60);
        }
      });
    },

    close(): void {
      opened = false;
      hostEl?.classList.remove('is-open');
    },

    isOpen(): boolean {
      return opened;
    },

    syncContext(): void {
      if (!hostEl) return;
      if (getContext().page !== 'practice') {
        pendingExtra = undefined;
      }
      renderHeader();
      if (messages.length === 0) renderBody();
      renderFooter();
    },
  };
}
