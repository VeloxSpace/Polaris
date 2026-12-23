(() => {
  "use strict";

  window.PolarisApp = window.PolarisApp || {};

  const translations = {
    en: {
      privateConsole: "PRIVATE INFRASTRUCTURE CONSOLE",
      loginTitle: "Your servers.<br>One clear view.",
      loginSubtitle: "A lightweight monitoring station, built for the small machines that keep your world running.",
      reportEvery: "REPORT INTERVAL", smallFootprint: "SMALL-HOST FRIENDLY", secureByDefault: "SECURE BY DEFAULT",
      welcomeBack: "Welcome back", loginCardSubtitle: "Sign in to your private console", username: "Username", password: "Password",
      showPassword: "Show", hidePassword: "Hide", humanVerification: "Complete the human verification to sign in.", signIn: "Sign in",
      sessionNote: "Protected session · HttpOnly cookie · Turnstile verification", footerPrivate: "Private by design. Yours to operate.",
      liveMonitor: "LIVE MONITOR", privateInfrastructure: "Private infrastructure", signOut: "Sign out", overviewEyebrow: "INFRASTRUCTURE / OVERVIEW",
      dashboardTitle: "Everything, in orbit.", dashboardSubtitle: "A live view of your nodes, resource pressure and network health.", addProbe: "Add probe",
      totalNodes: "TOTAL VPS", registeredProbes: "Registered probes", onlineNodes: "ONLINE VPS", reportingNow: "Reporting right now",
      averageCpu: "AVERAGE CPU", acrossOnline: "Across online VPS", networkThroughput: "NETWORK THROUGHPUT", combinedTraffic: "Combined in + out",
      yourNodes: "Your VPS", nodeSubtitle: "Host-level metrics from your installed probes.", refreshing: "Refreshes every 10s", noNodesTitle: "Your orbit is quiet.",
      noNodesText: "Create a probe token, install the lightweight agent on a Linux host, and your first node will appear here.", addFirstProbe: "Add your first probe",
      footerMonitor: "SERVER MONITOR", footerLocal: "Metrics collected by your own probes", newProbeKicker: "NEW MONITORING AGENT", createProbeTitle: "Bring a node into orbit.",
      createProbeText: "Create a one-time token for a Linux probe. The token is shown only once.", nodeDisplayName: "Display name", nameOverrideHint: "Leave empty to use the name reported by the agent.", nodeIdentifier: "Node identifier",
      nodeIdHint: "Use letters, numbers, dots, underscores or hyphens.", generateToken: "Generate one-time token", tokenCreated: "TOKEN CREATED", saveTokenNow: "Save this token now.",
      tokenWarning: "Polaris stores only a token hash. This raw token will not be shown again.", agentToken: "Agent token", copy: "Copy", agentConfig: "Agent environment",
      copyConfig: "Copy agent configuration", agentNextStep: "Install the polaris-agent binary and place these values in a root-readable environment file.", done: "Done",
      online: "ONLINE", offline: "OFFLINE", cpu: "CPU", memory: "MEMORY", disk: "DISK", load: "LOAD", ingress: "IN", egress: "OUT", inbound: "INBOUND", outbound: "OUTBOUND",
      received: "Received", sent: "Sent", publicIPv4: "PUBLIC IPV4", publicIPv6: "PUBLIC IPV6", operatingSystem: "OPERATING SYSTEM", kernel: "KERNEL",
      uptime: "UPTIME", processor: "PROCESSOR", location: "LOCATION", network: "NETWORK / ASN", lastSeen: "LAST REPORT", latency: "NETWORK LATENCY",
      noPublicIP: "Not detected", unknown: "Unknown", firstReportWaiting: "Waiting for the first report", deleteNode: "Revoke token and remove node",
      deleteConfirm: "Remove this node and revoke its probe token? This cannot be undone.", tokenCreatedToast: "Probe token created. Copy it before closing this window.",
      copySuccess: "Copied to clipboard.", copyFailed: "Clipboard access failed. Select and copy the text manually.", nodeRemoved: "Node and probe token removed.",
      loginFailed: "Sign-in failed. Check your credentials and verification.", verificationNotConfigured: "Turnstile is not configured. Ask the administrator to finish setup.",
      loading: "Loading…", requestFailed: "The request failed. Try again.", authExpired: "Your session expired. Sign in again.", lastUpdated: "Updated", noLatency: "No probe data",
      country: "COUNTRY", hostName: "HOSTNAME", cores: "cores", noMetrics: "Waiting for metrics", passwordRequired: "Please enter your username and password.",
      nodeNameRequired: "Enter a display name and a valid node identifier.", createTokenFailed: "Could not create the probe token.", refreshFailed: "Could not refresh node data.", themeLight: "Light mode", themeDark: "Dark mode",
      languageChinese: "中文", languageEnglish: "English", reportHistory: "LAST 24 HOURS", cpuTrend: "CPU TREND", memoryTrend: "MEMORY TREND", timeout: "Timeout",
      copyToken: "Copy token", probeTarget: "TARGET", latencyMs: "LATENCY", packetLoss: "LOSS", trafficTotal: "TOTAL TRAFFIC", swap: "SWAP",
      timezoneNote: "Host uptime", failedNodeLoad: "Node data is temporarily unavailable.", tokenPrompt: "The token is only displayed once. Rotate it if you lose it.",
      history24h: "LAST 24 HOURS", trafficInTrend: "INBOUND RATE · 24H", trafficOutTrend: "OUTBOUND RATE · 24H", latencyTrend: "TCP CONNECT · 24H",
      demoData: "DEMO DATA", telecom: "China Telecom", unicom: "China Unicom", mobile: "China Mobile", manageNode: "VPS details", nodeMetadataTitle: "VPS details and allowances", nodeMetadataText: "Optional fields are hidden until set. Identity overrides are used when automatic detection is unavailable.",
      expiryDate: "Expiry date", billingCycle: "Renewal cycle", billingCycleNone: "No auto-renew", billingCycleMonthly: "Monthly", billingCycleYearly: "Yearly", priceUSD: "Price (USD)", monthlyQuota: "Monthly traffic quota (GiB)", bandwidth: "Bandwidth (Mbps)", linkSpeed: "Link speed", notificationStatus: "Notification alerts", enabled: "Enabled", disabled: "Not enabled", quotaAlertThresholds: "Offline / recovery · core · quota · expiry", coreRunning: "Running", coreStopped: "Stopped",
      identityOverrides: "Identity overrides", countryName: "Country / region", countryCode: "Country code", regionName: "Region / state", cityName: "City", ispName: "ISP", asnName: "ASN",
      saveMetadata: "Save details", metadataSaved: "VPS details saved.", expiryIn: "Expires in", expired: "Expired", days: "days", monthlyUsage: "Monthly traffic", quotaMode: "Quota mode", quotaTotal: "Inbound + outbound", quotaOutbound: "Outbound only", geoRetry: "Retry geo lookup", geoStatus: "Geo lookup status", geoLast: "Last lookup", geoNext: "Next retry", geoSuccess: "Success", geoFailed: "Failed", geoNever: "Not queried yet", countedQuota: "Counted", quotaNear: "Quota nearly reached", noQuota: "No quota configured",
    },
    zh: {
      privateConsole: "私有基础设施控制台", loginTitle: "你的服务器。<br>一屏尽在掌握。", loginSubtitle: "为轻量 VPS 打造的监控面板，让每台小机器的运行状态一目了然。",
      reportEvery: "上报间隔", smallFootprint: "适合小内存主机", secureByDefault: "默认安全设计", welcomeBack: "欢迎回来", loginCardSubtitle: "登录你的私有控制台",
      username: "账户名", password: "密码", showPassword: "显示", hidePassword: "隐藏", humanVerification: "请完成人机验证后登录。", signIn: "登录控制台",
      sessionNote: "安全会话 · HttpOnly Cookie · Cloudflare 人机验证", footerPrivate: "私有部署，完全由你掌控。", liveMonitor: "实时监控", privateInfrastructure: "私有基础设施",
      signOut: "退出登录", overviewEyebrow: "基础设施 / 总览", dashboardTitle: "让一切尽在掌握。", dashboardSubtitle: "实时查看探针、资源占用和网络健康状态。", addProbe: "添加探针",
      totalNodes: "VPS 总数", registeredProbes: "已注册探针", onlineNodes: "在线 VPS", reportingNow: "正在实时上报", averageCpu: "平均 CPU", acrossOnline: "仅统计在线 VPS",
      networkThroughput: "网络吞吐", combinedTraffic: "上行与下行合计", yourNodes: "你的 VPS", nodeSubtitle: "由 VPS 探针采集的主机级运行数据。", refreshing: "每 10 秒刷新",
      noNodesTitle: "当前轨道还没有节点。", noNodesText: "创建探针令牌，在 Linux 主机上安装轻量 Agent，节点数据就会显示在这里。", addFirstProbe: "添加第一个探针",
      footerMonitor: "服务器监控", footerLocal: "指标由你自己的探针采集", newProbeKicker: "新建监控探针", createProbeTitle: "让一台主机加入轨道。", createProbeText: "为 Linux 探针生成一次性令牌。原始令牌只显示一次。",
      nodeDisplayName: "显示名称", nameOverrideHint: "留空则使用探针上报的名称。", nodeIdentifier: "节点标识", nodeIdHint: "仅使用英文字母、数字、点、下划线或连字符。", generateToken: "生成一次性令牌", tokenCreated: "令牌已创建",
      saveTokenNow: "请立即保存令牌。", tokenWarning: "Polaris 只保存令牌哈希，不会再次显示这段原始令牌。", agentToken: "探针令牌", copy: "复制", agentConfig: "探针环境变量",
      copyConfig: "复制探针配置", agentNextStep: "安装 polaris-agent，并将这些配置保存到仅管理员可读的环境文件中。", done: "完成", online: "在线", offline: "离线", cpu: "CPU", memory: "内存", disk: "磁盘", load: "负载",
      ingress: "下行", egress: "上行", inbound: "入站", outbound: "出站", received: "接收流量", sent: "发送流量", publicIPv4: "公网 IPv4", publicIPv6: "公网 IPv6", operatingSystem: "操作系统", kernel: "内核版本", uptime: "运行时间",
      processor: "处理器", location: "地理位置", network: "网络 / ASN", lastSeen: "最近上报", latency: "网络延迟", noPublicIP: "未检测到", unknown: "未知", firstReportWaiting: "等待首次上报",
      deleteNode: "撤销令牌并删除节点", deleteConfirm: "确定删除该节点并撤销其探针令牌？此操作无法撤销。", tokenCreatedToast: "探针令牌已创建，请在关闭窗口前复制保存。", copySuccess: "已复制到剪贴板。",
      copyFailed: "无法访问剪贴板，请手动选择并复制文本。", nodeRemoved: "节点和探针令牌已删除。", loginFailed: "登录失败，请检查账户、密码和人机验证。", verificationNotConfigured: "尚未配置 Turnstile，请联系管理员完成配置。",
      loading: "加载中…", requestFailed: "请求失败，请重试。", authExpired: "登录状态已过期，请重新登录。", lastUpdated: "更新于", noLatency: "暂无探测数据", country: "国家或地区", hostName: "主机名", cores: "核", noMetrics: "等待监控数据",
      passwordRequired: "请输入账户名和密码。", nodeNameRequired: "请输入显示名称和有效的节点标识。", createTokenFailed: "无法创建探针令牌。", refreshFailed: "无法刷新节点数据。", themeLight: "浅色主题", themeDark: "暗夜主题",
      languageChinese: "English", languageEnglish: "中文", reportHistory: "最近 24 小时", cpuTrend: "CPU 趋势", memoryTrend: "内存趋势", timeout: "超时", copyToken: "复制令牌", probeTarget: "探测目标", latencyMs: "延迟", packetLoss: "丢包率", trafficTotal: "累计流量", swap: "交换分区",
      timezoneNote: "主机运行时间", failedNodeLoad: "暂时无法读取节点数据。", tokenPrompt: "令牌只展示一次，遗失后请重新生成以轮换令牌。",
      history24h: "最近 24 小时", trafficInTrend: "下行速率 · 24 小时", trafficOutTrend: "上行速率 · 24 小时", latencyTrend: "TCP 建连 · 24 小时",
      demoData: "演示数据", telecom: "中国电信", unicom: "中国联通", mobile: "中国移动", manageNode: "VPS 详情", nodeMetadataTitle: "VPS 详情与套餐信息", nodeMetadataText: "可选字段留空时不显示。自动识别不可用时，可以填写身份覆盖信息。",
      expiryDate: "到期日期", billingCycle: "续费周期", billingCycleNone: "不自动延续", billingCycleMonthly: "每月", billingCycleYearly: "每年", priceUSD: "价格（美元）", monthlyQuota: "月流量额度（GiB）", bandwidth: "带宽（Mbps）", linkSpeed: "链路速度", notificationStatus: "通知提醒", enabled: "已开启", disabled: "未开启", quotaAlertThresholds: "离线 / 恢复 · 核心 · 额度 · 到期", coreRunning: "运行中", coreStopped: "已停止",
      identityOverrides: "手动身份覆盖", countryName: "国家或地区", countryCode: "国家代码", regionName: "州 / 省 / 地区", cityName: "城市", ispName: "运营商 ISP", asnName: "ASN",
      saveMetadata: "保存详情", metadataSaved: "VPS 详情已保存。", expiryIn: "剩余", expired: "已过期", days: "天", monthlyUsage: "本月流量", quotaMode: "额度计算模式", quotaTotal: "入站 + 出站", quotaOutbound: "仅出站", geoRetry: "重新查询地理信息", geoStatus: "地理信息查询状态", geoLast: "上次查询", geoNext: "下次重试", geoSuccess: "成功", geoFailed: "失败", geoNever: "未查询", countedQuota: "计入额度", quotaNear: "流量额度即将用尽", noQuota: "未设置流量额度",
    },
  };

  const translate = (key) => (translations[window.PolarisApp.state.language] && translations[window.PolarisApp.state.language][key]) || translations.en[key] || key;

  function applyLanguage() {
    document.documentElement.lang = window.PolarisApp.state.language === "zh" ? "zh-CN" : "en";
    window.PolarisApp.$$('[data-i18n]').forEach((element) => {
      const key = element.getAttribute("data-i18n");
      if (key in translations[window.PolarisApp.state.language]) element.innerHTML = translate(key);
    });
    const languageLabel = window.PolarisApp.state.language === "zh" ? translate("languageChinese") : translate("languageEnglish");
    window.PolarisApp.$("#languageLabel").textContent = languageLabel;
    window.PolarisApp.$("#dashLanguageLabel").textContent = languageLabel;
    window.PolarisApp.updateThemeLabels();
    window.PolarisApp.renderNodes();
  }

  function toggleLanguage() {
    window.PolarisApp.state.language = window.PolarisApp.state.language === "en" ? "zh" : "en";
    window.PolarisApp.safeStorageSet("polaris-language", window.PolarisApp.state.language);
    applyLanguage();
    window.PolarisApp.rerenderTurnstile();
  }

  window.PolarisApp.translations = translations;
  window.PolarisApp.translate = translate;
  window.PolarisApp.applyLanguage = applyLanguage;
  window.PolarisApp.toggleLanguage = toggleLanguage;
})();
