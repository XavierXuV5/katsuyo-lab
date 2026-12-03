import { UI_STRINGS } from '../i18n';
import type { Lang } from '../types';
import { escapeHtml } from '../utils/html';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaPlatform = 'inapp' | 'ios' | 'android' | 'desktop';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersBound = false;

export function isPwaStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function detectPwaPlatform(): PwaPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/micromessenger|qq\/|weibo|dingtalk/i.test(ua)) return 'inapp';
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export function canNativeInstall(): boolean {
  return deferredPrompt !== null;
}

export function initPwaInstall(callbacks: {
  onStateChange: () => void;
  onInstalled: () => void;
}): void {
  if (typeof window === 'undefined' || listenersBound) return;
  listenersBound = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    callbacks.onStateChange();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    callbacks.onStateChange();
    callbacks.onInstalled();
  });

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted contexts
      });
    });
  }
}

export async function triggerNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  return choice.outcome;
}

const SHARE_ICON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>`;
const PLUS_BOX_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const MENU_DOTS_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>`;

export function renderPwaGuideHtml(lang: Lang): string {
  const t = UI_STRINGS[lang];
  const standalone = isPwaStandalone();
  const platform = detectPwaPlatform();
  const hasNative = canNativeInstall();

  if (standalone) {
    return `
      <div class="pwa-guide">
        <div class="pwa-guide__banner is-done">
          <strong>${escapeHtml(t.pwaAlreadyInstalledTitle)}</strong>
          <p>${escapeHtml(t.pwaAlreadyInstalledDesc)}</p>
        </div>
      </div>
    `;
  }

  let stepsHtml = '';
  let actionHtml = '';

  if (platform === 'inapp') {
    stepsHtml = `
      <div class="pwa-guide__warn">${escapeHtml(t.pwaInAppWarn)}</div>
      <ol class="pwa-guide__steps">
        <li><span class="pwa-step-num">1</span><span>${escapeHtml(t.pwaInAppStep1)}</span></li>
        <li><span class="pwa-step-num">2</span><span>${escapeHtml(t.pwaInAppStep2)}</span></li>
        <li><span class="pwa-step-num">3</span><span>${escapeHtml(t.pwaInAppStep3)}</span></li>
      </ol>
    `;
  } else if (platform === 'ios') {
    stepsHtml = `
      <div class="pwa-guide__platform">${escapeHtml(t.pwaPlatformIos)}</div>
      <ol class="pwa-guide__steps">
        <li>
          <span class="pwa-step-num">1</span>
          <span>${escapeHtml(t.pwaIosStep1Prefix)} <span class="pwa-inline-badge">${SHARE_ICON_SVG} ${escapeHtml(t.pwaShareLabel)}</span> ${escapeHtml(t.pwaIosStep1Suffix)}</span>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <span>${escapeHtml(t.pwaIosStep2Prefix)} <span class="pwa-inline-badge">${PLUS_BOX_SVG} ${escapeHtml(t.pwaAddHomeLabel)}</span></span>
        </li>
        <li>
          <span class="pwa-step-num">3</span>
          <span>${escapeHtml(t.pwaIosStep3)}</span>
        </li>
      </ol>
    `;
  } else if (hasNative) {
    stepsHtml = `
      <div class="pwa-guide__platform">${escapeHtml(platform === 'android' ? t.pwaPlatformAndroid : t.pwaPlatformDesktop)}</div>
      <p class="pwa-guide__lead">${escapeHtml(t.pwaNativeReadyDesc)}</p>
    `;
    actionHtml = `
      <div class="pwa-guide__actions">
        <button class="btn btn--primary" type="button" id="pwaNativeInstallBtn">${escapeHtml(t.pwaInstallNowBtn)}</button>
      </div>
    `;
  } else if (platform === 'android') {
    stepsHtml = `
      <div class="pwa-guide__platform">${escapeHtml(t.pwaPlatformAndroid)}</div>
      <ol class="pwa-guide__steps">
        <li>
          <span class="pwa-step-num">1</span>
          <span>${escapeHtml(t.pwaAndroidStep1Prefix)} <span class="pwa-inline-badge">${MENU_DOTS_SVG}</span></span>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <span>${escapeHtml(t.pwaAndroidStep2)}</span>
        </li>
        <li>
          <span class="pwa-step-num">3</span>
          <span>${escapeHtml(t.pwaAndroidStep3)}</span>
        </li>
      </ol>
    `;
  } else {
    stepsHtml = `
      <div class="pwa-guide__platform">${escapeHtml(t.pwaPlatformDesktop)}</div>
      <ol class="pwa-guide__steps">
        <li>
          <span class="pwa-step-num">1</span>
          <span>${escapeHtml(t.pwaDesktopStep1)}</span>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <span>${escapeHtml(t.pwaDesktopStep2)}</span>
        </li>
      </ol>
    `;
  }

  return `
    <div class="pwa-guide">
      <div class="pwa-guide__hero">
        <img class="pwa-guide__icon" src="/icons/icon-192.png" alt="Katsuyo Lab" width="44" height="44" />
        <div>
          <div class="pwa-guide__name">Katsuyo Lab</div>
          <div class="pwa-guide__desc">${escapeHtml(t.pwaBenefitDesc)}</div>
        </div>
      </div>
      ${stepsHtml}
      ${actionHtml}
    </div>
  `;
}
