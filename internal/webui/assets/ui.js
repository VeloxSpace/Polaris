(() => {
  "use strict";

  window.PolarisApp = window.PolarisApp || {};

  function applyTheme() {
    document.documentElement.dataset.theme = window.PolarisApp.state.theme;
    window.PolarisApp.safeStorageSet("polaris-theme", window.PolarisApp.state.theme);
    updateThemeLabels();
  }

  function updateThemeLabels() {
    const nextTheme = window.PolarisApp.state.theme === "dark" ? "themeLight" : "themeDark";
    const glyph = window.PolarisApp.state.theme === "dark" ? "☼" : "☾";
    ["themeLabel", "dashThemeLabel"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = window.PolarisApp.translate(nextTheme); });
    ["themeGlyph", "dashThemeGlyph"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = glyph; });
  }

  function toggleTheme() {
    window.PolarisApp.state.theme = window.PolarisApp.state.theme === "dark" ? "light" : "dark";
    applyTheme();
    rerenderTurnstile();
  }

  function renderTurnstile() {
    if (!window.turnstile || !window.PolarisApp.state.config || !window.PolarisApp.state.config.turnstile_sitekey) return;
    window.PolarisApp.state.turnstileToken = "";
    window.PolarisApp.state.turnstileWidgetId = window.turnstile.render("#turnstileWidget", {
      sitekey: window.PolarisApp.state.config.turnstile_sitekey,
      action: "login",
      theme: window.PolarisApp.state.theme,
      language: window.PolarisApp.state.language === "zh" ? "zh-CN" : "en",
      retry: "auto",
      "retry-interval": 15000,
      callback: (token) => { window.PolarisApp.state.turnstileToken = token; window.PolarisApp.clearLoginError(); },
      "expired-callback": () => { window.PolarisApp.state.turnstileToken = ""; },
      "error-callback": () => {
        window.PolarisApp.state.turnstileToken = "";
        const hint = document.getElementById("turnstileHint");
        if (hint) hint.textContent = window.PolarisApp.translate("humanVerification");
      },
      "timeout-callback": () => { window.PolarisApp.state.turnstileToken = ""; },
    });
  }

  function rerenderTurnstile() {
    if (!window.turnstile || window.PolarisApp.state.turnstileWidgetId === null) return;
    window.turnstile.remove(window.PolarisApp.state.turnstileWidgetId);
    window.PolarisApp.state.turnstileWidgetId = null;
    renderTurnstile();
  }

  function loadTurnstile(siteKey) {
    if (!siteKey) {
      window.PolarisApp.$("#turnstileHint").textContent = window.PolarisApp.translate("verificationNotConfigured");
      window.PolarisApp.$("#loginSubmit").disabled = true;
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      renderTurnstile();
    };
    script.onerror = () => { window.PolarisApp.$("#turnstileHint").textContent = window.PolarisApp.translate("humanVerification"); };
    document.head.appendChild(script);
  }

  const FOOTER_GITHUB_SVG = '<svg class="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.09-.745.083-.729.083-.729 1.205.084 1.84 1.236 1.84 1.236 1.07 1.835 2.807 1.305 3.492.998.108-.776.418-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.468-2.38 1.235-3.22-.123-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.653 1.653.242 2.874.12 3.176.77.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.43.372.823 1.102.823 2.222 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';

  const FOOTER_TELEGRAM_SVG = '<svg class="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.788.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>';

  const LOAD_ACTIVITY_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>';

  function renderFooterAttribution(cfg) {
    const copyrightText = (cfg && cfg.footer_copyright) || "Copyright © 2026 Velox | All rights reserved.";
    const github = (cfg && cfg.footer_github) || "https://github.com/VeloxSpace/Polaris";
    const telegram = (cfg && cfg.footer_telegram) || "https://t.me/Velox95";
    [["dashboardCopyright", "dashboardFooterLinks"], ["loginCopyright", "loginFooterLinks"]].forEach(([copyId, linksId]) => {
      const copyright = document.getElementById(copyId);
      if (copyright) copyright.textContent = copyrightText;
      const footerLinks = document.getElementById(linksId);
      if (!footerLinks) return;
      footerLinks.replaceChildren();
      [
        { label: "GitHub", href: github, svg: FOOTER_GITHUB_SVG },
        { label: "Telegram", href: telegram, svg: FOOTER_TELEGRAM_SVG },
      ].forEach(({ label, href, svg }) => {
        if (!href) return;
        const link = document.createElement("a");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.className = "footer-social-link";
        link.setAttribute("aria-label", label);
        link.title = label;
        link.innerHTML = svg;
        footerLinks.appendChild(link);
      });
    });
  }

  function setLoadingText(text) {
    const el = window.PolarisApp.$("#loadingText");
    if (el) el.textContent = text;
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(window.PolarisApp.translate("copySuccess"));
    } catch (_) {
      showToast(window.PolarisApp.translate("copyFailed"));
    }
  }

  function showToast(message) {
    const toast = window.PolarisApp.$("#toast");
    toast.textContent = message;
    toast.hidden = false;
    if (window.PolarisApp.state.toastTimer) window.clearTimeout(window.PolarisApp.state.toastTimer);
    window.PolarisApp.state.toastTimer = window.setTimeout(() => { toast.hidden = true; }, 3000);
  }

  window.PolarisApp.applyTheme = applyTheme;
  window.PolarisApp.updateThemeLabels = updateThemeLabels;
  window.PolarisApp.toggleTheme = toggleTheme;
  window.PolarisApp.renderTurnstile = renderTurnstile;
  window.PolarisApp.rerenderTurnstile = rerenderTurnstile;
  window.PolarisApp.loadTurnstile = loadTurnstile;
  window.PolarisApp.LOAD_ACTIVITY_SVG = LOAD_ACTIVITY_SVG;
  window.PolarisApp.renderFooterAttribution = renderFooterAttribution;
  window.PolarisApp.setLoadingText = setLoadingText;
  window.PolarisApp.copyText = copyText;
  window.PolarisApp.showToast = showToast;

  // All four scripts have loaded; start the app.
  window.PolarisApp.bindEvents();
  window.PolarisApp.initialize();
})();
