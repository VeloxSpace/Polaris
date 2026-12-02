(() => {
  "use strict";

  window.PolarisApp = window.PolarisApp || {};

  const state = {
    language: safeStorageGet("polaris-language") || "en",
    theme: safeStorageGet("polaris-theme") || "dark",
    config: null,
    nodes: [],
    historyByNode: {},
    historyFetchedAt: {},
    historyLoading: {},
    editingNodeID: "",
    turnstileToken: "",
    turnstileWidgetId: null,
    nodesTimer: null,
    loadingNodes: false,
    createdToken: "",
    toastTimer: null,
  };

  const $ = (selector) => document.querySelector(selector);

  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  function safeStorageGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }

  function safeStorageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) { /* Storage may be disabled by the browser. */ }
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (options.mutation === true) headers.set("X-Polaris-Request", "1");
    const response = await fetch(path, {
      method: options.method || "GET",
      headers,
      body: options.body,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || window.PolarisApp.translate("requestFailed"));
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function showView(view) {
    const shell = $("#loadingShell");
    if (shell) shell.hidden = true;
    $("#authView").hidden = view !== "auth";
    $("#dashboardView").hidden = view !== "dashboard";
    if (view === "dashboard") startRefresh(); else stopRefresh();
  }

  function showLoginError(message) {
    const el = $("#loginError");
    el.textContent = message;
    el.hidden = false;
  }

  function clearLoginError() {
    $("#loginError").hidden = true;
    $("#loginError").textContent = "";
  }

  function setButtonBusy(button, busy, labelKey) {
    button.disabled = busy;
    if (busy) {
      button.dataset.previousText = button.innerHTML;
      button.textContent = window.PolarisApp.translate(labelKey || "loading");
    } else if (button.dataset.previousText) {
      button.innerHTML = button.dataset.previousText;
      delete button.dataset.previousText;
    }
  }

  async function initialize() {
    window.PolarisApp.applyTheme();
    window.PolarisApp.applyLanguage();
    try {
      window.PolarisApp.setLoadingText("Loading…");
      state.config = await request("/api/public-config");
      window.PolarisApp.renderFooterAttribution(state.config);
      window.PolarisApp.setLoadingText("Loading verification…");
      window.PolarisApp.loadTurnstile(state.config.turnstile_sitekey);
      try {
        window.PolarisApp.setLoadingText("Checking session…");
        await request("/api/me");
        showView("dashboard");
        await loadNodes();
      } catch (error) {
        showView("auth");
      }
    } catch (_) {
      showView("auth");
      showLoginError(window.PolarisApp.translate("requestFailed"));
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    clearLoginError();
    const username = $("#username").value.trim();
    const password = $("#password").value;
    if (!username || !password) {
      showLoginError(window.PolarisApp.translate("passwordRequired"));
      return;
    }
    if (!state.turnstileToken) {
      showLoginError(window.PolarisApp.translate("humanVerification"));
      return;
    }
    const button = $("#loginSubmit");
    setButtonBusy(button, true);
    try {
      await request("/api/login", {
        method: "POST", mutation: true,
        body: JSON.stringify({ username, password, turnstile_token: state.turnstileToken }),
      });
      state.turnstileToken = "";
      $("#password").value = "";
      showView("dashboard");
      await loadNodes();
    } catch (error) {
      showLoginError(error.message || window.PolarisApp.translate("loginFailed"));
      if (window.turnstile && state.turnstileWidgetId !== null) window.turnstile.reset(state.turnstileWidgetId);
      state.turnstileToken = "";
    } finally {
      setButtonBusy(button, false, "signIn");
    }
  }

  async function logout() {
    try {
      await request("/api/logout", { method: "POST", mutation: true, body: "{}" });
    } catch (_) { /* Expired sessions are cleared by the next login. */ }
    state.nodes = [];
    state.historyByNode = {};
    state.historyFetchedAt = {};
    stopRefresh();
    showView("auth");
    clearLoginError();
  }

  async function loadNodes() {
    if (state.loadingNodes) return;
    state.loadingNodes = true;
    try {
      const payload = await request("/api/nodes");
      state.nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
      const validIDs = new Set(state.nodes.map((node) => node.node_id));
      Object.keys(state.historyByNode).forEach((id) => { if (!validIDs.has(id)) { delete state.historyByNode[id]; delete state.historyFetchedAt[id]; } });
      window.PolarisApp.renderNodes();
      await window.PolarisApp.loadHistoriesIfStale();
      $("#lastRefreshLabel").textContent = `${window.PolarisApp.translate("lastUpdated")} ${new Date().toLocaleTimeString()}`;
      $("#globalMessage").hidden = true;
    } catch (error) {
      if (error.status === 401) {
        showView("auth");
        showLoginError(window.PolarisApp.translate("authExpired"));
      } else {
        const message = $("#globalMessage");
        message.textContent = window.PolarisApp.translate("refreshFailed");
        message.hidden = false;
      }
    } finally {
      state.loadingNodes = false;
    }
  }

  function startRefresh() {
    stopRefresh();
    state.nodesTimer = window.setInterval(loadNodes, 10000);
  }

  function stopRefresh() {
    if (state.nodesTimer) window.clearInterval(state.nodesTimer);
    state.nodesTimer = null;
  }

  function bindEvents() {
    $("#languageButton").addEventListener("click", window.PolarisApp.toggleLanguage);
    $("#dashLanguageButton").addEventListener("click", window.PolarisApp.toggleLanguage);
    $("#themeButton").addEventListener("click", window.PolarisApp.toggleTheme);
    $("#dashThemeButton").addEventListener("click", window.PolarisApp.toggleTheme);
    $("#loginForm").addEventListener("submit", handleLogin);
    $("#passwordToggle").addEventListener("click", () => {
      const input = $("#password");
      input.type = input.type === "password" ? "text" : "password";
      $("#passwordToggle").textContent = window.PolarisApp.translate(input.type === "password" ? "showPassword" : "hidePassword");
    });
    $("#logoutButton").addEventListener("click", logout);
    $("#addNodeButton").addEventListener("click", window.PolarisApp.openNodeModal);
    $("#emptyAddNodeButton").addEventListener("click", window.PolarisApp.openNodeModal);
    $("#closeNodeModal").addEventListener("click", window.PolarisApp.closeNodeModal);
    $("#closeMetadataModal").addEventListener("click", window.PolarisApp.closeMetadataModal);
    $("#metadataForm").addEventListener("submit", window.PolarisApp.updateNodeMetadata);
    let metadataBackdropDown = false;
    $("#metadataModal").addEventListener("mousedown", (event) => { metadataBackdropDown = event.target === $("#metadataModal"); });
    $("#metadataModal").addEventListener("click", (event) => { if (metadataBackdropDown && event.target === $("#metadataModal")) window.PolarisApp.closeMetadataModal(); metadataBackdropDown = false; });
    $("#doneTokenButton").addEventListener("click", window.PolarisApp.closeNodeModal);
    let nodeBackdropDown = false;
    $("#nodeModal").addEventListener("mousedown", (event) => { nodeBackdropDown = event.target === $("#nodeModal"); });
    $("#nodeModal").addEventListener("click", (event) => { if (nodeBackdropDown && event.target === $("#nodeModal")) window.PolarisApp.closeNodeModal(); nodeBackdropDown = false; });
    $("#nodeForm").addEventListener("submit", window.PolarisApp.createNodeToken);
    $("#refreshButton").addEventListener("click", loadNodes);
    const backToTop = $("#backToTop");
    const toggleBackToTop = () => backToTop.classList.toggle("visible", window.scrollY > 300);
    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    $("#copyTokenButton").addEventListener("click", () => window.PolarisApp.copyText(state.createdToken));
    $("#copyConfigButton").addEventListener("click", () => window.PolarisApp.copyText($("#agentConfigSnippet").value));
    $("#revealTokenButton").addEventListener("click", () => {
      const input = $("#createdToken");
      input.type = input.type === "password" ? "text" : "password";
      $("#revealTokenButton").textContent = window.PolarisApp.translate(input.type === "password" ? "showPassword" : "hidePassword");
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !$("#nodeModal").hidden) window.PolarisApp.closeNodeModal(); if (event.key === "Escape" && !$("#metadataModal").hidden) window.PolarisApp.closeMetadataModal(); });
  }

  window.PolarisApp.state = state;
  window.PolarisApp.$ = $;
  window.PolarisApp.$$ = $$;
  window.PolarisApp.safeStorageGet = safeStorageGet;
  window.PolarisApp.safeStorageSet = safeStorageSet;
  window.PolarisApp.request = request;
  window.PolarisApp.showView = showView;
  window.PolarisApp.showLoginError = showLoginError;
  window.PolarisApp.clearLoginError = clearLoginError;
  window.PolarisApp.setButtonBusy = setButtonBusy;
  window.PolarisApp.initialize = initialize;
  window.PolarisApp.handleLogin = handleLogin;
  window.PolarisApp.logout = logout;
  window.PolarisApp.loadNodes = loadNodes;
  window.PolarisApp.startRefresh = startRefresh;
  window.PolarisApp.stopRefresh = stopRefresh;
  window.PolarisApp.bindEvents = bindEvents;
})();
