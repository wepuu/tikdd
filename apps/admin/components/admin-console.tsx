"use client";

import type { AdminRouteSummary, AdminRuntime } from "@tikdd/admin-contracts";
import {
  ArrowClockwise,
  ArrowRight,
  BookOpenText,
  CaretRight,
  ChartLineUp,
  CheckCircle,
  CirclesThreePlus,
  ClockCounterClockwise,
  DownloadSimple,
  Gauge,
  Gear,
  GlobeHemisphereWest,
  HouseLine,
  PlugsConnected,
  Pulse,
  ShieldCheck,
  Stack,
  Translate,
  Warning,
  WarningCircle
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AdminConsoleSnapshotSchema, type AdminConsoleSnapshot } from "../lib/console-contract";
import {
  deriveAlerts,
  derivePublicationSummary,
  formatCount,
  formatLatency,
  formatRate,
  formatTime,
  routeNextStep,
  sortRoutes,
  stateLabels,
  deriveEffectiveRoutePlans,
  type ConsoleAlert
} from "../lib/console-model";
import { RoutePolicyControl } from "./route-policy-control";
import { PlatformManagement } from "./platform-management";
import { ContentManagement } from "./content-management";
import { SeoWorkbench } from "./seo-workbench";
import { AccountSecurity } from "./account-security";
import { ProviderCapabilityMatrix } from "./provider-capability-matrix";
import { SettingsRecovery } from "./settings-recovery";
import { SiteIntegrationsSettings } from "./site-integrations-settings";
import { PublicationCenter } from "./publication-center";
import { GrowthReadiness } from "./growth-readiness";
import { QualificationWorkbench } from "./qualification-workbench";
import { OperationalTruthDashboard } from "./operational-truth-dashboard";
import { BetaHealthDashboard } from "./beta-health";
import { ProviderRoutePlan } from "./provider-route-plan";
import { RouteOperationsPulse } from "./route-operations-pulse";
import { SupportTruthLedger } from "./support-truth-ledger";
import { ADMIN_WORKSPACES, workspaceFromHash, type AdminWorkspace } from "../lib/workspace-model";

type RefreshState = "idle" | "refreshing" | "failed";

const failureLabels: Record<string, string> = {
  timeout: "超时",
  rate_limited: "限流",
  challenge: "挑战页",
  schema: "页面结构变化",
  availability: "上游不可用",
  invalid_result: "结果校验失败",
  terminal_content: "内容终止条件",
  other: "其他"
};

function routeKey(route: AdminRouteSummary): string {
  return `${route.tuple.providerId}:${route.tuple.platform}:${route.tuple.region}`;
}

function StatusDot({ state }: { state: AdminRouteSummary["state"] | "ready" | "degraded" | "unavailable" }) {
  return <span className={`status-dot state-${state}`} aria-hidden="true" />;
}

function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return <div className="empty-state">{icon}<strong>{title}</strong><p>{detail}</p></div>;
}

const writeModeLabels: Record<AdminRuntime["writeMode"], string> = {
  readonly: "只读模式",
  "content-draft": "内容草稿模式",
  full: "完整维护模式"
};

function WriteScopeNotice({ title, detail }: { title: string; detail: string }) {
  return <div className="panel write-scope-notice"><ShieldCheck size={22} /><div><strong>{title}</strong><p>{detail}</p></div></div>;
}

function SectionHeading({ eyebrow, title, detail, aside }: { eyebrow: string; title: string; detail: string; aside?: ReactNode }) {
  return (
    <header className="section-heading">
      <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p>{detail}</p></div>
      {aside ? <div className="section-aside">{aside}</div> : null}
    </header>
  );
}

function AttentionItem({ alert }: { alert: ConsoleAlert }) {
  return (
    <a className={`attention-item severity-${alert.severity}`} href={`#${alert.target}`}>
      <span className="attention-icon">{alert.severity === "critical" ? <WarningCircle size={20} weight="fill" /> : alert.severity === "warning" ? <Warning size={20} weight="fill" /> : <ClockCounterClockwise size={20} />}</span>
      <span><strong>{alert.title}</strong><small>{alert.detail}</small></span>
      <span className="attention-action">{alert.actionLabel}<CaretRight size={15} /></span>
    </a>
  );
}

function SummaryBand({ snapshot }: { snapshot: AdminConsoleSnapshot }) {
  if (snapshot.overview.status === "unavailable") {
    return <EmptyState icon={<WarningCircle size={28} />} title="运行摘要暂不可用" detail="队列、交付、路线和发布数字均未被解释为零。" />;
  }
  const { queue, delivery, routes } = snapshot.overview.data;
  const publishing = derivePublicationSummary(snapshot);
  return (
    <div className="summary-band">
      <article><span className="metric-icon"><Stack size={19} /></span><span><small>队列</small><strong>{formatCount(queue.queued)}</strong><em>{formatCount(queue.active)} 正在处理</em></span></article>
      <article><span className="metric-icon"><DownloadSimple size={19} /></span><span><small>交付流程</small><strong>{formatRate(delivery.successRateBps)}</strong><em>{formatCount(delivery.handoffCount)} 次交接 · 保存率见下载</em></span></article>
      <article><span className="metric-icon"><ChartLineUp size={19} /></span><span><small>路线</small><strong>{routes.degraded} / {routes.total}</strong><em>{routes.activeDenies} 条限制</em></span></article>
      <article><span className="metric-icon"><BookOpenText size={19} /></span><span><small>发布准备</small><strong>{publishing.pendingDrafts}</strong><em>{publishing.localeGaps + publishing.seoBlockers} 个阻塞</em></span></article>
    </div>
  );
}

function RouteNode({ route, selected, onSelect }: { route: AdminRouteSummary; selected: boolean; onSelect: () => void }) {
  return (
    <button className={`runway-route state-${route.state} ${selected ? "selected" : ""}`} type="button" onClick={onSelect} aria-pressed={selected}>
      <span className="route-order">{route.preferencePosition ?? "·"}</span>
      <span className="route-name"><strong>{route.providerDisplayName}</strong><small>{route.providerKind}</small></span>
      <span className="route-state"><StatusDot state={route.state} />{stateLabels[route.state]}</span>
      <span className="route-metrics"><span>首选分流<b>{formatRate(route.trafficShareBps)}</b></span><span>准入<b>{formatRate(route.allocationBps)}</b></span><span>P95<b>{formatLatency(route.p95LatencyMs)}</b></span></span>
    </button>
  );
}

function RouteInspector({ snapshot, summary }: { snapshot: AdminConsoleSnapshot; summary: AdminRouteSummary | null }) {
  const detail = snapshot.selectedRoute.status === "ready" && snapshot.selectedRoute.data?.summary.tuple.providerId === summary?.tuple.providerId
    ? snapshot.selectedRoute.data
    : null;
  if (!summary) return <aside className="route-inspector"><EmptyState icon={<Gauge size={28} />} title="没有可检查的路线" detail="当前 Provider 清单没有生成这个区域的路线投影。" /></aside>;
  const verificationStatus = String(summary.verificationStatus ?? "unknown");
  return (
    <aside className="route-inspector" aria-label="精确路线详情">
      <header><div><p className="eyebrow">EXACT ROUTE</p><h3>{summary.providerDisplayName}</h3><span>{summary.tuple.platform.toUpperCase()} · {summary.tuple.region} · {summary.tuple.providerId}</span></div><span className={`state-pill state-${summary.state}`}><StatusDot state={summary.state} />{stateLabels[summary.state]}</span></header>
      <div className="inspector-metrics">
        <article><small>有效分配</small><strong>{formatRate(summary.allocationBps)}</strong><span>{verificationStatus.replaceAll("_", " ")} · rollout r{summary.rolloutRevision ?? "—"}</span></article>
        <article><small>成功率</small><strong>{formatRate(summary.successRateBps)}</strong><span>{formatCount(summary.sampleCount)} 个样本</span></article>
        <article><small>P95 延迟</small><strong>{formatLatency(summary.p95LatencyMs)}</strong><span>最近聚合窗口</span></article>
        <article><small>熔断</small><strong>{summary.circuitState === "half_open" ? "半开" : summary.circuitState === "closed" ? "闭合" : summary.circuitState === "open" ? "开启" : "未知"}</strong><span>{summary.circuitState === "half_open" ? (summary.recoverySuccessCount ?? 0) > 0 ? `恢复探针 ${summary.recoverySuccessCount} 次 · ` : "等待自然恢复探针 · " : ""}{formatTime(summary.observedAt)}</span></article>
      </div>
      <section className="next-step"><span><ShieldCheck size={18} /></span><div><strong>建议下一步</strong><p>{routeNextStep(summary)}</p></div></section>
      <section className="failure-list">
        <div className="mini-heading"><strong>失败分类</strong><span>{detail ? `${formatTime(detail.windowStartedAt)} 起` : "详情读取中或不可用"}</span></div>
        {detail && detail.failures.length > 0 ? detail.failures.map((failure) => { const code = String(failure.code ?? "other"); return <div key={code}><span>{failureLabels[code] ?? code.replaceAll("_", " ")}</span><b>{formatCount(failure.count)}</b></div>; }) : <p className="quiet-empty">当前窗口没有可展示的失败聚合；这不等于成功率为 100%。</p>}
      </section>
      <section className="canary-state"><span><Pulse size={18} /></span><div><strong>预设探测</strong><p>{detail ? ({ fresh: "结果新鲜", stale: "结果过期", running: "正在运行", failed: "最近失败", unavailable: "不可用", not_configured: "尚未配置" })[detail.canary.state] : "详情不可用"}</p></div><small>{detail ? formatTime(detail.canary.observedAt) : "—"}</small></section>
      <footer><span>受保护控制</span><p>策略命令只接受精确范围、确认、CSRF、幂等键和期望版本；未验证传播时不会显示成功。</p></footer>
    </aside>
  );
}

export function AdminConsole({ initialSnapshot, buildId }: { initialSnapshot: AdminConsoleSnapshot; buildId: string }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const initialSummary = initialSnapshot.selectedRoute.status === "ready" ? initialSnapshot.selectedRoute.data?.summary ?? null : null;
  const [selectedKey, setSelectedKey] = useState(initialSummary ? routeKey(initialSummary) : "");
  const initialPlatform = initialSummary?.tuple.platform ?? (initialSnapshot.platforms.status === "ready" ? initialSnapshot.platforms.data.platforms[0]?.id : undefined) ?? "x";
  const [platform, setPlatform] = useState(initialPlatform);
  const [stateFilter, setStateFilter] = useState<AdminRouteSummary["state"] | "all">("all");
  const [refreshState, setRefreshState] = useState<RefreshState>("idle");
  const [betaHours, setBetaHours] = useState(24);
  const [workspace, setWorkspace] = useState<AdminWorkspace>("overview");
  const alerts = useMemo(() => deriveAlerts(snapshot), [snapshot]);
  const allRoutes = snapshot.routes.status === "ready" ? sortRoutes(snapshot.routes.data.routes) : [];
  const effectiveRoutePlans = useMemo(() => deriveEffectiveRoutePlans(
    allRoutes,
    snapshot.providers.status === "ready" ? snapshot.providers.data.providers : []
  ), [allRoutes, snapshot.providers]);
  const platformOptions = [...new Set([
    ...allRoutes.map(({ tuple }) => tuple.platform),
    ...(snapshot.platforms.status === "ready" ? snapshot.platforms.data.platforms.map(({id})=>id) : []),
    ...(snapshot.providers.status === "ready" ? snapshot.providers.data.providers.flatMap(({capabilities})=>capabilities.map(({platform})=>platform)) : [])
  ])].sort();
  const visibleRoutes = allRoutes.filter((route) => route.tuple.platform === platform && (stateFilter === "all" || route.state === stateFilter));
  const selectedSummary = allRoutes.find((route) => routeKey(route) === selectedKey && route.tuple.platform === platform) ?? visibleRoutes[0] ?? null;
  const runwayPlatform = platform;
  const runwayRoutes = allRoutes.filter((route) => route.tuple.platform === runwayPlatform);
  const managedPlatform = snapshot.controls.status === "ready" ? snapshot.controls.data.platformPresentation?.platform : undefined;

  const refresh = useCallback(async (selection?: AdminRouteSummary, managedPlatform?: string, policyPlatform?: string, nextBetaHours?: number) => {
    setRefreshState("refreshing");
    const parameters = new URLSearchParams();
    if (selection) {
      parameters.set("provider", selection.tuple.providerId); parameters.set("platform", selection.tuple.platform); parameters.set("region", selection.tuple.region);
    }
    if (managedPlatform) parameters.set("managedPlatform", managedPlatform);
    if (policyPlatform) parameters.set("policyPlatform", policyPlatform);
    parameters.set("betaHours", String(nextBetaHours ?? betaHours));
    try {
      const response = await fetch(`/api/admin/snapshot${parameters.size ? `?${parameters}` : ""}`, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error("refresh failed");
      const next = AdminConsoleSnapshotSchema.parse(await response.json());
      setSnapshot(next);
      setRefreshState("idle");
    } catch {
      setRefreshState("failed");
    }
  }, [betaHours]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(selectedSummary ?? undefined, managedPlatform, platform);
    }, snapshot.refreshIntervalMs);
    return () => window.clearInterval(timer);
  }, [refresh, managedPlatform, platform, selectedSummary, snapshot.refreshIntervalMs]);

  useEffect(() => {
    const syncWorkspace = () => setWorkspace(workspaceFromHash(window.location.hash));
    syncWorkspace();
    window.addEventListener("hashchange", syncWorkspace);
    return () => window.removeEventListener("hashchange", syncWorkspace);
  }, []);

  useEffect(() => {
    const requestedTarget = window.location.hash.replace(/^#/, "");
    if (!requestedTarget || workspaceFromHash(requestedTarget) !== workspace) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(requestedTarget)?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [workspace]);

  function selectRoute(route: AdminRouteSummary) {
    setSelectedKey(routeKey(route));
    setPlatform(route.tuple.platform);
    void refresh(route, managedPlatform, route.tuple.platform);
  }

  function selectPlatform(nextPlatform:string){setPlatform(nextPlatform);setSelectedKey("");void refresh(undefined,managedPlatform,nextPlatform);}

  const runtime = snapshot.runtime.status === "ready" ? snapshot.runtime.data : null;
  const deployment = runtime?.deployment ?? (snapshot.overview.status === "ready" ? snapshot.overview.data.deployment : "tikdd");
  const region = runtime?.region ?? (snapshot.overview.status === "ready" ? snapshot.overview.data.region : "nl");
  const overallState = runtime?.state ?? "unavailable";
  const writeMode = runtime?.writeMode ?? "readonly";
  const contentDraftsAllowed = writeMode === "content-draft" || writeMode === "full";
  const fullWritesAllowed = writeMode === "full";

  return (
    <main className="console-shell">
      <aside className="console-nav" aria-label="后台主导航">
        <a className="console-brand" href="#overview" aria-label="TikDD Admin 总览"><span><DownloadSimple size={20} weight="bold" /></span><b>TikDD</b></a>
        <nav className="workspace-nav" aria-label="工作区">
          <p className="workspace-nav-label">工作区</p>
          {ADMIN_WORKSPACES.map(({ id, label, detail, icon }) => {
            const Icon = icon === "home" ? HouseLine : icon === "downloads" ? ChartLineUp : icon === "content" ? Translate : icon === "providers" ? PlugsConnected : Gear;
            return <a aria-current={workspace === id ? "page" : undefined} aria-label={`${label}：${detail}`} className={workspace === id ? "active" : ""} href={`#${id}`} key={id}><Icon size={19} /><span><b>{label}</b><small>{detail}</small></span></a>;
          })}
        </nav>
        <div className="nav-boundary"><ShieldCheck size={17} /><span>Owner only<br /><small>受保护控制面</small></span></div>
      </aside>

      <section className="console-workspace">
        <header className="console-topbar">
          <div className="environment"><span className="flag">NL</span><span><small>部署环境</small><b>{deployment} · {region}</b></span></div>
          <div className="topbar-actions">
            <span className="freshness"><ClockCounterClockwise size={16} /><span>快照 {formatTime(snapshot.generatedAt)}</span></span>
            <button type="button" className="refresh-button" onClick={() => void refresh(selectedSummary ?? undefined, managedPlatform, platform)} disabled={refreshState === "refreshing"}><ArrowClockwise className={refreshState === "refreshing" ? "spinning" : ""} size={17} />{refreshState === "refreshing" ? "刷新中" : refreshState === "failed" ? "重试刷新" : "刷新"}</button>
            <span className={`runtime-badge state-${overallState}`}><StatusDot state={overallState} />{overallState === "ready" ? "运行就绪" : overallState === "degraded" ? "部分降级" : "状态不可用"}</span>
            <span className={`write-mode-badge mode-${writeMode}`} title="由 Admin API 服务端强制执行的写入范围"><ShieldCheck size={14} />{writeModeLabels[writeMode]}</span>
          </div>
        </header>

        <div className="console-content">
          {workspace === "overview" ? <div className="workspace-view" id="overview">
          <section className="overview-section" id="overview-brief">
            <SectionHeading eyebrow="OWNER BRIEF / TODAY" title="今天需要处理什么" detail="从真实运行聚合中提取需要站长判断的事项；缺失数据不会被显示为零或健康。" aside={<span className="read-only-label"><ShieldCheck size={15} />已认证 · 受保护</span>} />
            <div className="overview-layout">
              <div className="operating-brief">
                <div className="brief-lead"><span className={`brief-signal severity-${alerts[0]?.severity ?? "notice"}`}><Pulse size={25} weight="fill" /></span><div><small>当前判断</small><strong>{alerts.length === 0 ? "没有需要处理的运行事项" : `${alerts.length} 项需要检查`}</strong><p>{alerts.length === 0 ? "所有已返回的数据源处于可接受状态；继续按刷新周期观察。" : "先处理不可用与熔断，再检查过期数据和发布准备度。"}</p></div></div>
                <SummaryBand snapshot={snapshot} />
              </div>
              <div className="attention-rail" aria-label="优先事项">
                <div className="rail-heading"><span>优先事项</span><b>{alerts.length}</b></div>
                {alerts.length > 0 ? alerts.slice(0, 4).map((alert) => <AttentionItem alert={alert} key={alert.id} />) : <EmptyState icon={<CheckCircle size={27} weight="fill" />} title="当前没有告警" detail="新告警会按严重度出现在这里。" />}
              </div>
            </div>
          </section>

          <section className="alerts-section" id="alerts">
            <SectionHeading eyebrow="OPERATE / ATTENTION QUEUE" title="告警与下一步" detail="告警从路线、队列、交付、发布与依赖状态派生，不读取原始任务或媒体数据。" />
            <div className="alerts-panel panel">{alerts.length > 0 ? alerts.map((alert) => <AttentionItem alert={alert} key={`full-${alert.id}`} />) : <EmptyState icon={<CheckCircle size={30} weight="fill" />} title="没有活动告警" detail="所有已返回的聚合状态均在可接受范围内。" />}</div>
          </section>
          </div> : null}

          {workspace === "downloads" ? <div className="workspace-view" id="downloads">
          <section className="beta-health-section" id="download-outcomes">
            <SectionHeading eyebrow="DOWNLOADS / 24H" title="近 24 小时下载结果"
              detail="保存率仅按用户主动反馈计算。浏览器收齐、服务器发完与保存反馈可能重叠。未观测到传输结果的跳转列为未知，探测不计入用户下载。" />
            {snapshot.routes.status==="ready" && Boolean(snapshot.routes.data.reliability?.length) &&
              <section className="panel download-report"><h3>线路解析 · 最近 24 小时</h3>
                <table><thead><tr>{["平台与线路","解析成功 / 尝试","回退成功 / 接管","超时","P50 毫秒","P95 毫秒"].map(h=><th key={h}>{h}</th>)}</tr></thead>
                <tbody>{snapshot.routes.data.reliability?.map(row=><tr key={row.platform+row.provider}>
                  <th scope="row">{row.platform}<small>{row.provider}</small></th>
                  <td>{row.successes} / {row.attempts}</td><td>{row.recovered} / {row.fallback}</td>
                  <td>{row.timeouts}</td><td>{row.p50}</td><td>{row.p95}</td></tr>)}</tbody></table></section>}
            {snapshot.routes.status==="ready" && Boolean(snapshot.routes.data.demand?.length) &&
              <section className="panel download-report"><h3>平台需求 · UTC</h3>
                <table><thead><tr><th>平台</th><th>状态</th><th>今日</th><th>7 天</th><th>30 天</th></tr></thead>
                <tbody>{snapshot.routes.data.demand?.map(row=><tr key={row.platform+row.reason}>
                  <td>{row.platform}</td><td>{{planned:"未开放",paused:"已暂停",unavailable:"暂时故障"}[row.reason]}</td>
                  <td>{row.today}</td><td>{row.week}</td><td>{row.month}</td></tr>)}</tbody></table></section>}
            {snapshot.routes.status === "ready" && snapshot.routes.data.downloadHealth ?
              snapshot.routes.data.downloadHealth.length ? <div className="panel download-report">
                <table><thead><tr>{["平台与线路","兑换","浏览器收齐","服务器发完","传输失败","中断","未知","确认保存 / 反馈","保存率","探测失败 / 总数"].map(title =>
                  <th key={title} scope="col">{title}</th>)}</tr></thead>
                  <tbody>{snapshot.routes.data.downloadHealth.map(row => {
                    const total = row.saved + row.unsaved;
                    return <tr key={`${row.platform}/${row.providerId}/${row.region}`}>
                      <th scope="row">{row.platform.toUpperCase()}<small>{row.providerId} · {row.region}</small></th>
                      <td>{row.started}</td><td>{row.received}</td><td>{row.sent}</td><td>{row.failed}</td><td>{row.aborted}</td>
                      <td>{row.started-row.sent-row.received-row.failed-row.aborted}</td>
                      <td>{row.saved} / {total}</td><td>{total ? formatRate(Math.round(row.saved*10000/total)) : "—"}</td>
                      <td title={row.lastProbe ?? undefined}>{row.probeFailures} / {row.probes}</td>
                    </tr>;
                  })}</tbody>
                </table></div> : <p>近 24 小时暂无下载或探测记录。</p> : <p>下载统计暂时不可用。</p>}
          </section>
          <section className="beta-health-section" id="beta-health">
            <SectionHeading eyebrow="DOWNLOAD FLOW / VERIFIED COUNTS" title="下载与流量" detail="按同一时间窗口区分用户任务、Provider 尝试、下载票据和浏览器交接；浏览器交接不等于文件已保存。" aside={<span className="read-only-label"><ShieldCheck size={15} />只读聚合</span>} />
            <BetaHealthDashboard view={snapshot.betaHealth} hours={betaHours} onHoursChange={(next) => { setBetaHours(next); void refresh(selectedSummary ?? undefined, managedPlatform, platform, next); }} />
          </section>
          </div> : null}

          {workspace === "providers" ? <div className="workspace-view" id="providers">
          <section className="support-truth-section" id="support-truth">
            <SectionHeading eyebrow="OPERATE / SUPPORT ALIGNMENT" title="支持事实" detail="把产品目录、生产路由、自然下载事件、公开页面和搜索边界放在同一张账本中；偏差只提示，不自动改流量。" aside={<span className="read-only-label"><ShieldCheck size={15} />只读 · 不探测</span>} />
            <SupportTruthLedger snapshot={snapshot} plans={effectiveRoutePlans} />
          </section>

          <section className="route-plan-section" id="effective-route-plan">
            <SectionHeading eyebrow="OPERATE / EFFECTIVE ROUTE PLAN" title="有效路由计划" detail="把平台、区域、Manifest、rollout、熔断和 Admin 顺序收敛为一次可读的尝试计划；不会主动请求 Provider，也不会把未配置的路线称为回退。" aside={<span className="read-only-label"><ShieldCheck size={15} />只读投影</span>} />
            <RouteOperationsPulse routes={allRoutes} plans={effectiveRoutePlans} betaHealth={snapshot.betaHealth} selectedPlatform={platform} onSelectPlatform={selectPlatform} />
            <ProviderRoutePlan plans={effectiveRoutePlans} selectedPlatform={platform} onSelectPlatform={selectPlatform} />
          </section>

          <section className="truth-section" id="operational-truth">
            <SectionHeading eyebrow="OPERATE / EXPLAINABLE SUPPORT" title="运营真相" detail="从可识别到可索引逐级核对；任一断点都保留具体原因，不把计划中的平台显示为可下载。" />
            <OperationalTruthDashboard view={snapshot.operationalTruth} selectedPlatform={platform} onSelectPlatform={selectPlatform} />
          </section>

          <section className="routing-section" id="routing">
            <SectionHeading eyebrow="OPERATE / PLATFORM-AWARE ROUTING" title="Provider 路由" detail="先锁定平台与区域，再核对代码能力、生产资格、运行状态和有界回退顺序。" aside={<div className="route-filters"><label>平台<select value={platform} onChange={(event) => selectPlatform(event.target.value)}>{platformOptions.map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}</select></label><label>区域<select value={region} disabled><option>{region}</option></select></label><label>状态<select value={stateFilter} onChange={(event) => setStateFilter(event.target.value as typeof stateFilter)}><option value="all">全部状态</option>{Object.entries(stateLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></div>} />
            <div className="routing-scope-band panel"><article><small>当前决策范围</small><strong>{platform.toUpperCase()} / {region}</strong><span>平台和区域共同决定候选集合</span></article><article><small>生产候选</small><strong>{snapshot.controls.status==="ready"?snapshot.controls.data.routePolicy?.baselineProviderIds.length??0:"—"}</strong><span>声明交付模式且当前部署合格</span></article><article><small>技术验证</small><strong>{snapshot.controls.status==="ready"?snapshot.controls.data.routePolicy?.technicalProviderIds.length??0:"—"}</strong><span>仅解析，不进入生产下载顺序</span></article></div>
            <ProviderCapabilityMatrix snapshot={snapshot} selectedPlatform={platform} onSelectPlatform={selectPlatform} />
            {snapshot.routes.status === "unavailable" ? <div className="panel unavailable-panel"><EmptyState icon={<WarningCircle size={30} />} title="路由数据不可用" detail="Admin API 未返回可信的路线投影；当前运行状态保持不变。" /></div> : allRoutes.length === 0 ? <div className="panel"><EmptyState icon={<CirclesThreePlus size={30} />} title="没有可观测路线" detail="Provider 清单尚未生成这个区域的能力投影。" /></div> : (
              <div className="observatory-grid">
                <div className="runway-panel">
                  <div className="runway-caption"><span><GlobeHemisphereWest size={17} />{(runwayPlatform ?? "—").toUpperCase()} · {region}</span><small>{snapshot.routes.data.degradedSources.length > 0 ? `部分数据：${snapshot.routes.data.degradedSources.join("、")}` : "数据源完整"}</small></div>
                  <div className="runway-scroller" tabIndex={0} aria-label="顺序路由运行轨道">
                    <div className="route-runway">
                      <article className="runway-gate"><span><GlobeHemisphereWest size={23} /></span><strong>平台入口</strong><small>识别与准入已在公共 API 边界完成</small></article>
                      <ArrowRight className="runway-arrow" size={24} weight="bold" />
                      <div className="runway-stack">{runwayRoutes.length > 0 ? runwayRoutes.map((route) => <RouteNode route={route} selected={routeKey(route) === routeKey(selectedSummary ?? route)} onSelect={() => selectRoute(route)} key={routeKey(route)} />) : <EmptyState icon={<CirclesThreePlus size={26} />} title="当前筛选无路线" detail="切换平台或状态筛选查看其他路线。" />}</div>
                      <ArrowRight className="runway-arrow" size={24} weight="bold" />
                      <article className="runway-gate delivery"><span><ShieldCheck size={23} /></span><strong>受控交付</strong><small>{snapshot.overview.status === "ready" ? `${formatCount(snapshot.overview.data.delivery.handoffCount)} 次匿名交接` : "交付汇总不可用"}</small></article>
                    </div>
                  </div>
                  <div className="route-table-wrap">
                    <div className="mini-heading"><strong>所有精确路线</strong><span>{visibleRoutes.length} 条匹配</span></div>
                    <div className="table-scroller"><table><thead><tr><th>Provider</th><th>平台 / 区域</th><th>状态</th><th>首选分流</th><th>准入</th><th>成功率</th><th>P95</th><th>样本</th></tr></thead><tbody>{visibleRoutes.map((route) => <tr className={routeKey(route) === routeKey(selectedSummary ?? route) ? "selected-row" : ""} key={routeKey(route)} onClick={() => selectRoute(route)}><td><button type="button" onClick={() => selectRoute(route)}>{route.providerDisplayName}</button></td><td>{route.tuple.platform.toUpperCase()} / {route.tuple.region}</td><td><span className={`table-state state-${route.state}`}><StatusDot state={route.state} />{stateLabels[route.state]}</span></td><td>{formatRate(route.trafficShareBps)}</td><td>{formatRate(route.allocationBps)}</td><td>{formatRate(route.successRateBps)}</td><td>{formatLatency(route.p95LatencyMs)}</td><td>{formatCount(route.sampleCount)}</td></tr>)}</tbody></table></div>
                  </div>
                </div>
                <RouteInspector snapshot={snapshot} summary={selectedSummary} />
              </div>
            )}
            <details className="advanced-routing-controls">
              <summary>高级路由控制（影响流量）</summary>
              <div className="advanced-routing-controls-body">
                {fullWritesAllowed ? <RoutePolicyControl snapshot={snapshot} summary={selectedSummary} onComplete={()=>refresh(selectedSummary??undefined, managedPlatform, platform)} /> : <WriteScopeNotice title="路由写入已关闭" detail="当前 Admin 模式只允许查看；切换到完整维护模式才会开放路由、分流和探测命令。" />}
                {fullWritesAllowed ? <QualificationWorkbench view={snapshot.qualification.status==="ready"?snapshot.qualification.data:null} csrfToken={snapshot.controls.status==="ready"?snapshot.controls.data.csrf.csrfToken:null} onComplete={()=>refresh(selectedSummary??undefined,managedPlatform,platform)} /> : <WriteScopeNotice title="资格操作已关闭" detail="资格审核和策略锁定需要完整维护模式，当前页面不会发起任何 Provider 请求。" />}
              </div>
            </details>
          </section>

          <section className="alerts-section" id="alerts">
            <SectionHeading eyebrow="OPERATE / ATTENTION QUEUE" title="告警与下一步" detail="告警从路线、队列、交付、发布与依赖状态派生，不读取原始任务或媒体数据。" />
            <div className="alerts-panel panel">{alerts.length > 0 ? alerts.map((alert) => <AttentionItem alert={alert} key={`full-${alert.id}`} />) : <EmptyState icon={<CheckCircle size={30} weight="fill" />} title="没有活动告警" detail="所有已返回的聚合状态均在可接受范围内。" />}</div>
          </section>

          <section className="coverage-section" id="coverage">
            <SectionHeading eyebrow="READ-ONLY CATALOG" title="Provider 与平台覆盖" detail="能力、Host 规则和基础优先级来自代码清单；此处只展示经过净化的投影。" />
            <div className="coverage-grid">
              <div className="panel coverage-panel"><div className="panel-title"><span><PlugsConnected size={19} /></span><div><strong>Providers</strong><small>代码拥有的能力基线</small></div></div>{snapshot.providers.status === "ready" ? <div className="coverage-list">{snapshot.providers.data.providers.map((provider) => <article key={provider.id}><span className={`manifest-mark ${provider.enabled ? "enabled" : ""}`}><PlugsConnected size={17} /></span><span><strong>{provider.displayName}</strong><small>{provider.capabilities.length} 个平台 · {provider.kind}</small></span><b>{provider.enabled ? "已启用" : "未启用"}</b></article>)}</div> : <EmptyState icon={<WarningCircle size={26} />} title="Provider 投影不可用" detail="没有推断任何能力。" />}</div>
              <div className="panel coverage-panel"><div className="panel-title"><span><GlobeHemisphereWest size={19} /></span><div><strong>Platforms</strong><small>识别与发布准备度</small></div></div>{snapshot.platforms.status === "ready" ? <div className="coverage-list">{snapshot.platforms.data.platforms.slice(0, 8).map((item) => <article key={item.id}><span className={`manifest-mark ${item.healthyRouteCount > 0 ? "enabled" : ""}`}><GlobeHemisphereWest size={17} /></span><span><strong>{item.displayName}</strong><small>{item.providerCount} 条路线 · 内容 {formatRate(item.contentCoverageBps)}</small></span><b>{item.seoReady ? "SEO 就绪" : item.publicAvailability === "listed" ? "已展示" : "未就绪"}</b></article>)}</div> : <EmptyState icon={<WarningCircle size={26} />} title="平台投影不可用" detail="Host 规则仍由代码边界保护。" />}</div>
            </div>
          </section>

          {fullWritesAllowed ? <PlatformManagement snapshot={snapshot} onReload={(managedPlatform) => refresh(selectedSummary ?? undefined, managedPlatform)} /> : <WriteScopeNotice title="平台展示写入已关闭" detail="平台名称、可见性和关联页面保持只读；当前模式不会修改公共内容。" />}
          </div> : null}

          {workspace === "content" ? <div className="workspace-view" id="content">
          {contentDraftsAllowed ? <ContentManagement writeMode={writeMode} view={snapshot.controls.status === "ready" ? snapshot.controls.data.contentManagement : null} publication={snapshot.controls.status === "ready" ? snapshot.controls.data.contentPublication : null} csrfToken={snapshot.controls.status === "ready" ? snapshot.controls.data.csrf.csrfToken : null} onReload={()=>refresh(selectedSummary??undefined)} /> : <WriteScopeNotice title="内容编辑已关闭" detail="当前是只读模式；切换到内容草稿模式后，才可保存不影响公共快照的草稿。" />}

          {contentDraftsAllowed ? <SeoWorkbench view={snapshot.controls.status === "ready" ? snapshot.controls.data.contentManagement : null} technical={snapshot.controls.status === "ready" ? snapshot.controls.data.seoTechnical : null} csrfToken={snapshot.controls.status === "ready" ? snapshot.controls.data.csrf.csrfToken : null} onReload={()=>refresh(selectedSummary??undefined)} /> : <WriteScopeNotice title="SEO 草稿已关闭" detail="SEO 字段与内容草稿一起受内容草稿模式保护，公共索引状态不会在只读模式下变化。" />}

          <PublicationCenter content={snapshot.controls.status === "ready" ? snapshot.controls.data.contentManagement : null} publication={snapshot.controls.status === "ready" ? snapshot.controls.data.contentPublication : null} seo={snapshot.controls.status === "ready" ? snapshot.controls.data.seoTechnical : null} settings={snapshot.controls.status === "ready" ? snapshot.controls.data.settingsRecovery : null} />

          <GrowthReadiness content={snapshot.controls.status === "ready" ? snapshot.controls.data.contentManagement : null} publication={snapshot.controls.status === "ready" ? snapshot.controls.data.contentPublication : null} seo={snapshot.controls.status === "ready" ? snapshot.controls.data.seoTechnical : null} settings={snapshot.controls.status === "ready" ? snapshot.controls.data.settingsRecovery : null} />

          <section className="publishing-section" id="publishing-readiness">
            <SectionHeading eyebrow="PUBLISH / READINESS" title="页面、语言与 SEO 准备度" detail="展示已发布内容和当前阻塞；草稿可在内容草稿模式编辑，发布与回滚需要完整维护模式。" />
            <div className="publishing-grid panel">
              <article><small>活动快照</small><strong>{runtime?.activeSnapshotRevision ? `r${runtime.activeSnapshotRevision}` : "未激活"}</strong><span>公共 Web 不依赖 Admin API 可用性</span></article>
              <article><small>可索引页面</small><strong>{snapshot.seo.status === "ready" ? formatCount(snapshot.seo.data.indexablePageCount) : "—"}</strong><span>仅来自已发布且合格的页面</span></article>
              <article><small>Sitemap 页面</small><strong>{snapshot.seo.status === "ready" ? formatCount(snapshot.seo.data.sitemapPageCount) : "—"}</strong><span>与可见内容使用同一快照</span></article>
              <article className={(snapshot.seo.status === "ready" ? snapshot.seo.data.blockerCount : 1) > 0 ? "has-warning" : ""}><small>SEO 阻塞</small><strong>{snapshot.seo.status === "ready" ? formatCount(snapshot.seo.data.blockerCount) : "不可用"}</strong><span>私有与动态路由始终不可索引</span></article>
            </div>
          </section>
          </div> : null}

          {workspace === "settings" ? <div className="workspace-view" id="settings">
          {contentDraftsAllowed ? <SiteIntegrationsSettings view={snapshot.controls.status==="ready"?snapshot.controls.data.settingsRecovery:null} content={snapshot.controls.status==="ready"?snapshot.controls.data.contentManagement:null} publication={snapshot.controls.status==="ready"?snapshot.controls.data.contentPublication:null} writeMode={writeMode} csrfToken={snapshot.controls.status==="ready"?snapshot.controls.data.csrf.csrfToken:null} onReload={()=>refresh(selectedSummary??undefined,managedPlatform,platform)} /> : null}
          <AccountSecurity />
          {fullWritesAllowed ? <details className="settings-advanced"><summary><span>站点、语言与恢复</span><small>不常用的发布默认值、Locale 和快照恢复操作</small></summary><SettingsRecovery view={snapshot.controls.status==="ready"?snapshot.controls.data.settingsRecovery:null} content={snapshot.controls.status==="ready"?snapshot.controls.data.contentManagement:null} csrfToken={snapshot.controls.status==="ready"?snapshot.controls.data.csrf.csrfToken:null} onReload={()=>refresh(selectedSummary??undefined,managedPlatform,platform)} /></details> : <WriteScopeNotice title="设置与恢复已关闭" detail="站点设置、快照恢复和缓存操作需要完整维护模式，当前不会执行写入。" />}
          </div> : null}
          <footer className="console-build-footer" aria-label="后台构建信息">
            <span>TikDD Owner Console</span><code>{buildId}</code>
          </footer>
        </div>
      </section>
    </main>
  );
}
