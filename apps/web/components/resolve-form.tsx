"use client";

import { availabilityCopy, blocksSubmission, fallbackCopy } from "../lib/availability";
import { PlatformAvailabilitySchema, type Availability } from "@tikdd/contracts";
import type { ApiError, Delivery, DownloadFeedback, MediaFormat, Platform, ResolveTask, TaskError } from "@tikdd/contracts";
import { detectPlatform, listPlatformDefinitions } from "@tikdd/platform";
import {
  CheckIcon,
  CircleNotchIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FacebookLogoIcon,
  GlobeHemisphereWestIcon,
  InstagramLogoIcon,
  LinkSimpleIcon,
  PlayIcon,
  ScanIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  VideoCameraIcon,
  WarningCircleIcon,
  XIcon,
  XLogoIcon,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SiteCopy } from "../lib/copy";
import { analyticsFailureClass, analyticsPlatform, trackWebEvent } from "../lib/analytics";
import { ClientDownloadError, downloadCorsBlob } from "../lib/client-download";
import { downloadClientProcessedMedia } from "../lib/client-processing";
import { navigateToDelivery } from "../lib/delivery-navigation";
import { suggestedDownloadFilename } from "../lib/download-filename";
import { RESOLVE_POLL_INTERVAL_MS, resolvePollMaxAttempts } from "../lib/resolve-polling";
import { displayThumbnailUrl, formatMediaDuration, publicResultTitle } from "../lib/result-presentation";
import { isDeliveryExpired, publicFailureDescription, publicFailureIntent } from "../lib/task-presentation";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
const deliveryBaseUrl = process.env.NEXT_PUBLIC_DELIVERY_BASE_URL ?? "http://localhost:4002";

async function reportDownload(id: string, outcome: DownloadFeedback["outcome"]): Promise<boolean> {
  try {
    const response = await fetch(`${deliveryBaseUrl}/d/feedback`, {
      method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
      keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ id, outcome })
    });
    return response.status === 204;
  } catch { return false; }
}

const feedbackText = {
  en: ["File saved?", "Yes", "No", "Thanks for your feedback."],
  "zh-CN": ["文件保存成功了吗？", "已保存", "未保存", "感谢反馈。"],
  es: ["¿Se guardó el archivo?", "Sí", "No", "Gracias."],
  fr: ["Fichier enregistré ?", "Oui", "Non", "Merci."],
  de: ["Datei gespeichert?", "Ja", "Nein", "Danke."],
  it: ["File salvato?", "Sì", "No", "Grazie."],
  tr: ["Dosya kaydedildi mi?", "Evet", "Hayır", "Teşekkürler."],
  pl: ["Zapisano plik?", "Tak", "Nie", "Dziękujemy."],
  ja: ["保存できましたか？", "はい", "いいえ", "ありがとうございます。"]
} as const;

function SaveFeedback({id, locale}: {id: string; locale: keyof typeof feedbackText}) {
  const [status, setStatus] = useState<"ready" | "sending" | "sent" | "expired">("ready");
  const [question, yes, no, thanks] = feedbackText[locale];
  useEffect(() => {
    const timeout = window.setTimeout(() => setStatus("expired"), 9 * 60_000);
    return () => window.clearTimeout(timeout);
  }, []);
  async function submit(outcome: "saved" | "failed") {
    setStatus("sending");
    setStatus(await reportDownload(id, outcome) ? "sent" : "ready");
  }
  if (status === "expired") return null;
  if (status === "sent") return <p>{thanks}</p>;
  return <div className="save-feedback">{question}
    <button type="button" disabled={status === "sending"} onClick={() => void submit("saved")}>{yes}</button>
    <button type="button" disabled={status === "sending"} onClick={() => void submit("failed")}>{no}</button>
  </div>;
}
const terminalStates = new Set<ResolveTask["status"]>(["succeeded", "failed", "expired"]);
const qaUrl = "https://x.com/tikddqa/status/1234567890";

type QaScenario =
  | "recognized"
  | "ready-fast"
  | "ready-slow"
  | "failure-retryable"
  | "failure-private"
  | "delivery-ready"
  | "delivery-expired"
  | "duplicate";

interface ResolveFormProps {
  copy: SiteCopy["form"];
  featureLabel: string;
  features: SiteCopy["features"];
  process: SiteCopy["process"];
  supported: SiteCopy["supported"];
  locale?: string;
  pageType?: "homepage" | "platform";
}

function platformName(value: ResolveTask["platform"]): string {
  return listPlatformDefinitions().find(({ id }) => id === value)?.displayName ?? value;
}

function formatComposition(format: MediaFormat, copy: SiteCopy["form"]): string {
  if (format.hasVideo && format.hasAudio) return copy.videoAudio;
  if (format.hasVideo) return copy.videoOnly;
  return copy.audioOnly;
}

function readQaScenario(): QaScenario | null {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("qa");
  return [
    "recognized",
    "ready-fast",
    "ready-slow",
    "failure-retryable",
    "failure-private",
    "delivery-ready",
    "delivery-expired",
    "duplicate"
  ].includes(value ?? "") ? value as QaScenario : null;
}

function qaTask(status: ResolveTask["status"], error: TaskError | null = null): ResolveTask {
  const now = new Date();
  return {
    id: `tsk_${"1".repeat(32)}`,
    status,
    platform: "x",
    canonicalUrl: qaUrl,
    result: status === "succeeded" ? {
      schemaVersion: "1.0",
      source: { platform: "x", canonicalUrl: qaUrl },
      media: {
        id: "qa-media",
        title: "Public video post",
        author: "@creator",
        thumbnailUrl: null,
        durationSeconds: 47,
        isLive: false
      },
      formats: [
        {
          id: "qa-720p",
          container: "mp4",
          mimeType: "video/mp4",
          quality: "720p",
          width: 1280,
          height: 720,
          fps: 30,
          bitrateKbps: null,
          estimatedBytes: 2_100_269,
          videoCodec: null,
          audioCodec: null,
          hasVideo: true,
          hasAudio: true
        },
        {
          id: "qa-360p",
          container: "mp4",
          mimeType: "video/mp4",
          quality: "360p",
          width: 640,
          height: 360,
          fps: 30,
          bitrateKbps: null,
          estimatedBytes: 1_040_035,
          videoCodec: null,
          audioCodec: null,
          hasVideo: true,
          hasAudio: true
        }
      ],
      provenance: { provider: "tikdd", kind: "api", cacheHit: false, resolvedAt: now.toISOString() },
      warnings: []
    } : null,
    error,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 10 * 60_000).toISOString()
  };
}

function admissionMessage(code: string, copy: SiteCopy["form"]): string {
  switch (code) {
    case "DUPLICATE_IN_PROGRESS": return copy.duplicateInProgress;
    case "RATE_LIMITED": return copy.rateLimited;
    case "CONCURRENCY_LIMITED": return copy.concurrencyLimited;
    case "IDEMPOTENCY_CONFLICT": return copy.idempotencyConflict;
    case "ADMISSION_UNAVAILABLE": return copy.admissionUnavailable;
    default: return copy.resolveError;
  }
}

function submissionFailureMessage(error: Pick<TaskError, "code" | "retryable">, copy: SiteCopy["form"]): string {
  if (["DUPLICATE_IN_PROGRESS", "RATE_LIMITED", "CONCURRENCY_LIMITED", "IDEMPOTENCY_CONFLICT", "ADMISSION_UNAVAILABLE"].includes(error.code)) {
    return admissionMessage(error.code, copy);
  }
  return publicFailureDescription(
    error.code === "RESOLUTION_EXPIRED"
      ? "expired"
      : error.code === "PROVIDER_RATE_LIMITED"
        ? "rate_limited"
        : error.retryable
          ? "retryable"
          : "unavailable",
    copy
  );
}

const platformIcons = [XLogoIcon, InstagramLogoIcon, DotsThreeIcon, FacebookLogoIcon] as const;
const processIcons = [LinkSimpleIcon, ScanIcon, DownloadSimpleIcon] as const;
const featureIcons = [GlobeHemisphereWestIcon, SlidersHorizontalIcon, ShieldCheckIcon] as const;

export function ResolveForm({ copy, featureLabel, features, process, supported, locale = "en", pageType = "homepage" }: ResolveFormProps) {
  const [url, setUrl] = useState("");
  const [task, setTask] = useState<ResolveTask | null>(null);
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<TaskError | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [staleCandidate, setStaleCandidate] = useState<{taskId:string;formatId:string} | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [deliveryExpired, setDeliveryExpired] = useState(false);
  const [handoffStarted, setHandoffStarted] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [workingLonger, setWorkingLonger] = useState(false);
  const [deliveringFormatId, setDeliveringFormatId] = useState<string | null>(null);
  const [isClientDownloading, setIsClientDownloading] = useState(false);
  const [fallbackFormatId, setFallbackFormatId] = useState<string | null>(null);
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null);
  const resultCardRef = useRef<HTMLElement>(null);
  const focusedStateRef = useRef<string | null>(null);
  const submissionKeyRef = useRef<{ url: string; key: string } | null>(null);
  const qaScenarioRef = useRef<QaScenario | null>(null);
  const formatButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const analyticsTaskRef = useRef<string | null>(null);
  const analyticsFailureRef = useRef<string | null>(null);

  const analyticsLocale = (["en", "zh-CN", "es", "fr", "de", "it", "tr", "pl", "ja"] as const).find((item) => item === locale) ?? "en";
  const analyticsPageType = pageType === "platform" ? "platform" : "homepage";

  const [states,setStates] = useState<Partial<Record<Platform,Availability>>>({});
  const [onBackup,setOnBackup] = useState(false);
  const demandSeen = useRef(new Set<Platform>());
  const notices = availabilityCopy[analyticsLocale];
  const detectedPlatform = useMemo(() => {
    if (!url.trim()) return null;
    try { return detectPlatform(url.trim()).platform; } catch { return null; }
  }, [url]);

  const state = detectedPlatform ? states[detectedPlatform] ?? "unknown" : "unknown";
  const blocked = blocksSubmission(state);
  const suggestions = supported.platforms.map((name, index) => ({name, index})).filter(({name}) => {
    if (!blocked) return true;
    const id = listPlatformDefinitions().find(item => item.displayName === name)?.id;
    return id && id !== "xhamster" && states[id] === "available";
  });
  useEffect(() => {
    if (!detectedPlatform) { setStates({}); return; }
    let active=true;
    async function refresh() {
      try {
        const response=await fetch(apiBaseUrl+"/v1/platform-availability",{cache:"no-store",signal:AbortSignal.timeout(3000)});
        if (!response.ok) throw new Error();
        const snapshot=PlatformAvailabilitySchema.parse(await response.json());
        if (active) setStates(Object.fromEntries(snapshot.platforms.map(x=>[x.platform,x.status])));
      } catch { if (active) setStates({}); }
    }
    void refresh();
    const timer=setInterval(()=>void refresh(),20000);
    return ()=>{active=false;clearInterval(timer);};
  },[detectedPlatform]);

  useEffect(()=>{
    if (!blocked || !detectedPlatform || demandSeen.current.has(detectedPlatform)) return;
    const timer=setTimeout(()=>{
      demandSeen.current.add(detectedPlatform);
      void fetch(apiBaseUrl+"/v1/platform-demand",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({platform:detectedPlatform}),referrerPolicy:"no-referrer"}).catch(()=>undefined);
    },800);
    return ()=>clearTimeout(timer);
  },[detectedPlatform,blocked,url]);

  useEffect(() => {
    const scenario = readQaScenario();
    qaScenarioRef.current = scenario;
    if (!scenario) return;
    setUrl(qaUrl);
    if (scenario === "recognized") return;
    if (scenario === "ready-slow") {
      setTask(qaTask("resolving"));
      setIsWorking(true);
      const timer = window.setTimeout(() => {
        setTask(qaTask("succeeded"));
        setIsWorking(false);
      }, 8_000);
      return () => window.clearTimeout(timer);
    }
    if (["ready-fast", "delivery-ready", "delivery-expired"].includes(scenario)) {
      setTask(qaTask("succeeded"));
      if (scenario === "delivery-expired") {
        const timer = window.setTimeout(() => {
          setDelivery({
            id: "dtk_qa_expired",
            mode: "redirect",
            url: `${deliveryBaseUrl}/d/dlt_${"A".repeat(43)}`,
            expiresAt: new Date(Date.now() - 1_000).toISOString()
          });
          setDeliveryExpired(true);
        }, 0);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    if (scenario === "failure-retryable") {
      setTask(qaTask("failed", { code: "PROVIDER_UNAVAILABLE", message: "Unavailable", retryable: true }));
      return;
    }
    if (scenario === "failure-private") {
      setTask(qaTask("failed", { code: "CONTENT_PRIVATE", message: "Private", retryable: false }));
      return;
    }
    setSubmissionError({ code: "DUPLICATE_IN_PROGRESS", message: "Duplicate", retryable: true });
  }, []);

  useEffect(() => {
    const firstFormatId = task?.status === "succeeded" ? task.result?.formats[0]?.id : null;
    setSelectedFormatId(firstFormatId ?? null);
    setFailedThumbnailUrl(null);
    setHandoffStarted(false);
  }, [task?.id, task?.status]);

  useEffect(() => {
    const platform = analyticsPlatform(task?.platform);
    if (!task || !platform || !terminalStates.has(task.status)) return;
    const key = `${task.id}:${task.status}`;
    if (analyticsTaskRef.current === key) return;
    analyticsTaskRef.current = key;
    const common = { platform, locale: analyticsLocale, page_type: analyticsPageType } as const;
    if (task.status === "succeeded") {
      trackWebEvent("resolve_ready", common);
    } else {
      trackWebEvent("resolve_failed", {
        ...common,
        failure_class: analyticsFailureClass(task.error?.code, task.error?.retryable === true)
      });
    }
  }, [analyticsLocale, analyticsPageType, task]);

  useEffect(() => {
    const platform = analyticsPlatform(detectedPlatform);
    if (!submissionError || !platform) return;
    const key = `${platform}:${submissionError.code}:${submissionError.retryable}`;
    if (analyticsFailureRef.current === key) return;
    analyticsFailureRef.current = key;
    trackWebEvent("resolve_failed", {
      platform,
      locale: analyticsLocale,
      page_type: analyticsPageType,
      failure_class: analyticsFailureClass(submissionError.code, submissionError.retryable)
    });
  }, [analyticsLocale, analyticsPageType, detectedPlatform, submissionError]);

  useEffect(() => {
    if (!isWorking) {
      setWorkingLonger(false);
      return;
    }
    const timer = window.setTimeout(() => setWorkingLonger(true), 3_500);
    return () => window.clearTimeout(timer);
  }, [isWorking]);

  useEffect(() => {
    if (!delivery || deliveryExpired) return;
    const remainingMs = Date.parse(delivery.expiresAt) - Date.now();
    if (remainingMs <= 0) {
      setDeliveryExpired(true);
      return;
    }
    const timer = window.setTimeout(() => setDeliveryExpired(true), remainingMs + 25);
    return () => window.clearTimeout(timer);
  }, [delivery, deliveryExpired]);

  const focusKey = task && terminalStates.has(task.status)
    ? `${task.id}:${task.status}`
    : submissionError
      ? `admission:${submissionError.code}`
      : null;

  useEffect(() => {
    if (!focusKey || focusedStateRef.current === focusKey) return;
    focusedStateRef.current = focusKey;
    const animationFrame = window.requestAnimationFrame(() => {
      const target = resultCardRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start"
      });
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [focusKey]);

  async function pollTask(taskId: string, platform: Platform, signal?: AbortSignal): Promise<void> {
    const maximumAttempts = resolvePollMaxAttempts(platform);
    signal?.throwIfAborted();
    for (let attempt = 0; attempt < maximumAttempts; attempt += 1) {
      await new Promise<void>((resolve,reject) => {
        const abort = () => {clearTimeout(timer);reject(signal?.reason);};
        const timer=setTimeout(()=>{signal?.removeEventListener("abort",abort);resolve();},RESOLVE_POLL_INTERVAL_MS);
        signal?.addEventListener("abort",abort,{once:true});
        if(signal?.aborted) abort();
      });
      const response = await fetch(`${apiBaseUrl}/v1/resolve-tasks/${taskId}`, { cache: "no-store", ...(signal ? {signal} : {}) });
      if (!response.ok) {
        throw {
          code: "RESOLVE_POLL_FAILED",
          message: copy.retryableDescription,
          retryable: true
        } satisfies TaskError;
      }
      if (response.headers.get("X-TikDD-Resolve-Phase")==="fallback") setOnBackup(true);
      const nextTask = (await response.json()) as ResolveTask;
      setTask(nextTask);
      if (terminalStates.has(nextTask.status)) return;
    }
    throw {
      code: "RESOLUTION_TIMEOUT",
      message: copy.timeout,
      retryable: true
    } satisfies TaskError;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!detectedPlatform || blocked || isWorking) return;
    setOnBackup(false);
    const deadline = detectedPlatform==="youtube" ? AbortSignal.timeout(120_000) : undefined;
    const analyticsSubmitPlatform = analyticsPlatform(detectedPlatform);
    if (analyticsSubmitPlatform) {
      trackWebEvent("resolve_submit", {
        platform: analyticsSubmitPlatform,
        locale: analyticsLocale,
        page_type: analyticsPageType
      });
    }
    analyticsTaskRef.current = null;
    analyticsFailureRef.current = null;
    setIsWorking(true);
    setSubmissionError(null);
    setTask(null);
    setDelivery(null);
    setDeliveryExpired(false);
    setDeliveryError(null);
    setIsClientDownloading(false);
    setFallbackFormatId(null);
    try {
      const normalizedUrl = url.trim();
      if (qaScenarioRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        setTask(qaTask("succeeded"));
        return;
      }
      const idempotencyKey = submissionKeyRef.current?.url === normalizedUrl
        ? submissionKeyRef.current.key
        : crypto.randomUUID();
      submissionKeyRef.current = { url: normalizedUrl, key: idempotencyKey };
      const response = await fetch(`${apiBaseUrl}/v1/resolve-tasks`, {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        ...(deadline ? {signal:deadline} : {}),
        body: JSON.stringify({ url: normalizedUrl })
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiError | null;
        const apiErrorCode = typeof payload?.error?.code === "string" ? payload.error.code : "RESOLVE_REQUEST_FAILED";
        const apiRetryable = typeof payload?.error?.retryable === "boolean" ? payload.error.retryable : true;
        const publicError: TaskError = {
          code: apiErrorCode,
          message: submissionFailureMessage({
            code: apiErrorCode,
            retryable: apiRetryable
          }, copy),
          retryable: apiRetryable
        };
        throw publicError;
      }
      const createdTask = (await response.json()) as ResolveTask;
      submissionKeyRef.current = null;
      setTask(createdTask);
      await pollTask(createdTask.id, detectedPlatform, deadline);
    } catch (caught) {
      if (deadline?.aborted) {
        setSubmissionError({code:"RESOLUTION_TIMEOUT",message:copy.timeout,retryable:true});
        return;
      }
      const taskError = caught as Partial<TaskError>;
      const code = typeof taskError.code === "string" ? taskError.code : "RESOLVE_REQUEST_FAILED";
      const retryable = typeof taskError.retryable === "boolean" ? taskError.retryable : true;
      setSubmissionError({
        code,
        message: submissionFailureMessage({ code, retryable }, copy),
        retryable
      });
    } finally {
      setIsWorking(false);
    }
  }

  async function requestDelivery(formatId: string): Promise<Delivery | null> {
    if (!task || task.status !== "succeeded" || deliveringFormatId || isClientDownloading) return null;
    setDeliveringFormatId(formatId);
    setDeliveryError(null);
    setDelivery(null);
    setDeliveryExpired(false);
    setHandoffStarted(false);
    try {
      if (qaScenarioRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const nextDelivery = {
          id: "dtk_qa_ready",
          mode: "redirect",
          url: `${deliveryBaseUrl}/d/dlt_${"B".repeat(43)}`,
          expiresAt: new Date(Date.now() + 60_000).toISOString()
        } satisfies Delivery;
        setDelivery(nextDelivery);
        return nextDelivery;
      }
      const response = await fetch(`${deliveryBaseUrl}/v1/deliveries`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId: task.id, formatId })
      });
      if (response.status === 409) {
        setStaleCandidate({taskId:task.id,formatId});
        setFallbackFormatId(null);
        setDeliveryError(copy.deliveryError);
        return null;
      }
      if (!response.ok) throw new Error(copy.deliveryError);
      const nextDelivery = (await response.json()) as Delivery;
      setDelivery(nextDelivery);
      return nextDelivery;
    } catch {
      setDeliveryError(copy.deliveryError);
      return null;
    } finally {
      setDeliveringFormatId(null);
    }
  }

  async function startDownload(formatId: string): Promise<void> {
    const nextDelivery = await requestDelivery(formatId);
    if (!nextDelivery) return;
    if (isDeliveryExpired(nextDelivery.expiresAt, Date.now())) {
      setDeliveryExpired(true);
      return;
    }

    // Keep development QA scenarios rendered for visual checks; production
    // navigates immediately after the single user action.
    if (qaScenarioRef.current) return;

    if (nextDelivery.browserHandoff === "client-process") {
      setIsClientDownloading(true);
      try {
        await downloadClientProcessedMedia({ url: nextDelivery.url });
        setFallbackFormatId(null);
        setHandoffStarted(true);
        const platform = analyticsPlatform(task?.platform);
        if (platform) {
          trackWebEvent("download_handoff", {
            platform,
            locale: analyticsLocale,
            page_type: analyticsPageType
          });
        }
      } catch (error) {
        const code = error instanceof ClientDownloadError ? error.code : "network";
        setDeliveryError(code === "too_large"
          ? copy.clientDownloadTooLarge
          : code === "timeout"
            ? copy.clientDownloadTimeout
            : copy.clientDownloadError);
        // A processing ticket returns a JSON plan, so navigation is not a
        // meaningful fallback. The user can request a fresh ticket instead.
        setFallbackFormatId(null);
      } finally {
        setIsClientDownloading(false);
      }
      return;
    }

    if (nextDelivery.browserHandoff === "cors-download") {
      setIsClientDownloading(true);
      try {
        if (!task || !selectedFormat) return;
        await downloadCorsBlob({
          requireVideoAndAudio: selectedFormat.hasVideo && selectedFormat.hasAudio,
          url: nextDelivery.url,
          filename: suggestedDownloadFilename(task, selectedFormat)
        });
        void reportDownload(nextDelivery.id, "received");
        setFallbackFormatId(null);
        setHandoffStarted(true);
        const platform = analyticsPlatform(task.platform);
        if (platform) {
          trackWebEvent("download_handoff", {
            platform,
            locale: analyticsLocale,
            page_type: analyticsPageType
          });
        }
      } catch (error) {
        const code = error instanceof ClientDownloadError ? error.code : "network";
        const message = code === "too_large"
          ? copy.clientDownloadTooLarge
          : code === "timeout"
            ? copy.clientDownloadTimeout
            : copy.clientDownloadError;
        if (code !== "too_large") void reportDownload(nextDelivery.id,
          ["missing_tracks", "empty", "invalid_response"].includes(code) ? "invalid" : "network");
        setDeliveryError(code === "missing_tracks" ? copy.missingTracks : message);
        setFallbackFormatId(code === "missing_tracks" ? null : formatId);
      } finally {
        setIsClientDownloading(false);
      }
      return;
    }

    const platform = analyticsPlatform(task?.platform);
    if (platform) {
      trackWebEvent("download_handoff", {
        platform,
        locale: analyticsLocale,
        page_type: analyticsPageType
      });
    }
    const navigated = navigateToDelivery(nextDelivery.url, (url) => window.location.assign(url));
    if (!navigated) {
      setDeliveryError(copy.deliveryError);
      return;
    }
    setHandoffStarted(true);
  }

  async function openVideoFallback(formatId: string): Promise<void> {
    const nextDelivery = await requestDelivery(formatId);
    if (!nextDelivery || isDeliveryExpired(nextDelivery.expiresAt, Date.now())) return;
    const navigated = navigateToDelivery(nextDelivery.url, (target) => window.location.assign(target));
    if (navigated) {
      setFallbackFormatId(null);
      setDeliveryError(null);
      setHandoffStarted(true);
    }
  }

  function clearLink(): void {
    submissionKeyRef.current = null;
    focusedStateRef.current = null;
    setUrl("");
    setTask(null);
    setSelectedFormatId(null);
    setSubmissionError(null);
    setDelivery(null);
    setDeliveryExpired(false);
    setHandoffStarted(false);
    setDeliveryError(null);
    setFallbackFormatId(null);
    setIsClientDownloading(false);
  }

  function selectFormat(formatId: string): void {
    setSelectedFormatId(formatId);
    setDelivery(null);
    setDeliveryExpired(false);
    setDeliveryError(null);
    setHandoffStarted(false);
    setFallbackFormatId(null);
    setIsClientDownloading(false);
  }

  function moveFormatSelection(formatId: string, key: string): void {
    const index = resultFormats.findIndex((format) => format.id === formatId);
    if (index < 0 || resultFormats.length === 0) return;
    const nextIndex = key === "Home"
      ? 0
      : key === "End"
        ? resultFormats.length - 1
        : (index + (key === "ArrowRight" || key === "ArrowDown" ? 1 : -1) + resultFormats.length) % resultFormats.length;
    const nextFormat = resultFormats[nextIndex];
    if (!nextFormat) return;
    selectFormat(nextFormat.id);
    formatButtonRefs.current.get(nextFormat.id)?.focus();
  }

  const result = task?.status === "succeeded" ? task.result : null;
  const thumbnailUrl = displayThumbnailUrl(result?.media.thumbnailUrl ?? null, failedThumbnailUrl);
  const showThumbnail = Boolean(thumbnailUrl);
  const resultFormats = result?.formats ?? [];
  const selectedFormat = resultFormats.find((format) => format.id === selectedFormatId) ?? resultFormats[0];
  const needsResolve = staleCandidate && staleCandidate.taskId === task?.id && staleCandidate.formatId === selectedFormat?.id;
  const failureIntent = publicFailureIntent(task, submissionError);
  const failureTitle = failureIntent === "rate_limited"
    ? copy.providerRateLimitedTitle
    : failureIntent === "retryable"
    ? copy.retryableTitle
    : failureIntent === "expired"
      ? copy.expiredTitle
      : copy.unavailableTitle;
  const failureDescription = submissionError
    ? submissionFailureMessage(submissionError, copy)
    : publicFailureDescription(failureIntent, copy);
  const failureActionLabel = failureIntent === "expired" ? copy.resolveAgainAction : copy.retryAction;
  const isTaskFocused = isWorking || Boolean(task) || Boolean(submissionError);
  const statusText = isWorking
    ? onBackup ? fallbackCopy[analyticsLocale] : detectedPlatform==="youtube" ? notices[3] : copy.resolving
    : blocked && detectedPlatform && !result
      ? platformName(detectedPlatform)+" · "+notices[state==="planned"?0:1]
    : result
      ? copy.ready
      : detectedPlatform
        ? `${platformName(detectedPlatform)} ${copy.recognized}`
        : copy.waiting;
  const resultTitle = result
    ? publicResultTitle(result, copy.resolvedTitle)
    : isWorking
      ? statusText
      : failureIntent
        ? failureTitle
        : copy.exampleTitle;
  const resultMeta = result
    ? [result.media.author, formatMediaDuration(result.media.durationSeconds), `${resultFormats.length} ${copy.formatsAvailable}`].filter(Boolean).join(" · ")
    : isWorking
      ? (workingLonger ? copy.workingLonger : copy.workingMeta)
      : failureIntent
        ? failureDescription
        : copy.exampleMeta;

  return (
    <div className="resolve-experience" id="resolver">
      <form className="resolver-form" id="resolver-form" onSubmit={submit}>
        <div className="resolver-shell">
          <span className="source-icon" aria-hidden="true"><LinkSimpleIcon size={26} weight="bold" /></span>
          <label className="sr-only" htmlFor="source-url">{copy.label}</label>
          <div className="source-input-wrap">
            <input
              id="source-url" type="url" inputMode="url" autoComplete="url" spellCheck={false}
              value={url}
              onChange={(event) => {
                submissionKeyRef.current = null;
                focusedStateRef.current = null;
                setUrl(event.target.value);
                setTask(null);
                setSubmissionError(null);
                setDelivery(null);
                setDeliveryExpired(false);
                setDeliveryError(null);
                setIsClientDownloading(false);
                setFallbackFormatId(null);
              }}
              placeholder={copy.placeholder} aria-describedby="url-status" aria-invalid={Boolean(url.trim() && !detectedPlatform)} required
            />
            {url ? <button className="clear-link" type="button" onClick={clearLink} aria-label={copy.clear}><XIcon size={18} weight="bold" /></button> : null}
          </div>
          <span className="resolver-divider" aria-hidden="true" />
          <button className="resolve-action" type="submit" disabled={!detectedPlatform || blocked || isWorking}>
            {isWorking ? <CircleNotchIcon className="spin" size={21} weight="bold" /> : <DownloadSimpleIcon size={21} weight="bold" />}
            <span>{isWorking ? copy.working : copy.action}</span>
          </button>
        </div>
        <div className="resolver-guidance">
          <p id="url-status" className="url-status" aria-live="polite">{url.trim() && !detectedPlatform ? copy.invalid : statusText}</p>
        </div>
      </form>

      <div className="platform-pills" id="supported" hidden={!suggestions.length}>
        {suggestions.length > 0 && <span>{blocked ? notices[2] : supported.label}</span>}
        {suggestions.map(({name: platform, index}) => {
          const Icon = platformIcons[index] ?? DotsThreeIcon;
          return <span className="platform-pill" key={platform}><Icon size={18} weight="fill" aria-hidden="true" />{platform}</span>;
        })}
      </div>

      <div className={`experience-grid ${isTaskFocused ? "is-task-focused" : ""}`} id="process">
        <section className="feature-strip" id="features" aria-label={featureLabel}>
          {features.map(([title, description], index) => {
            const Icon = featureIcons[index] ?? ShieldCheckIcon;
            return <article key={title}><span className="feature-icon" aria-hidden="true"><Icon size={30} weight="duotone" /></span><div><h2>{title}</h2><p>{description}</p></div></article>;
          })}
        </section>

        <section className="process-card" aria-labelledby="process-title">
          <h2 id="process-title">{process.title}</h2>
          <ol>
            {process.steps.map(([title, description], index) => {
              const Icon = processIcons[index] ?? CheckIcon;
              return <li key={title}><span className="step-number">{index + 1}</span><span className="step-icon" aria-hidden="true"><Icon size={23} weight="duotone" /></span><div><h3>{title}</h3><p>{description}</p></div></li>;
            })}
          </ol>
        </section>

        <section
          className="result-card"
          ref={resultCardRef}
          tabIndex={-1}
          aria-labelledby="result-title"
          data-state={result ? "ready" : isWorking ? "working" : failureIntent ? "failure" : "example"}
        >
          <div className="preview-column">
            <h2>{copy.preview}</h2>
            {result ? (
              <div className={`preview-media resolved-preview ${showThumbnail ? "has-thumbnail" : ""}`} aria-label={`${platformName(task!.platform)} ${copy.resolvedPreview}`}>
                {showThumbnail ? (
                  <img
                    src={thumbnailUrl!}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedThumbnailUrl(thumbnailUrl)}
                  />
                ) : (
                  <span className="resolved-preview-icon" aria-hidden="true"><VideoCameraIcon size={44} weight="duotone" /></span>
                )}
                <span className="preview-chip">{platformName(task!.platform)}</span>
              </div>
            ) : isWorking ? (
              <div className="preview-media resolved-preview" aria-label={copy.resolving}>
                <span className="resolved-preview-icon" aria-hidden="true"><CircleNotchIcon className="spin" size={42} weight="bold" /></span>
              </div>
            ) : failureIntent ? (
              <div className="preview-media resolved-preview is-failure" aria-label={failureTitle}>
                <span className="resolved-preview-icon" aria-hidden="true"><WarningCircleIcon size={46} weight="duotone" /></span>
              </div>
            ) : (
              <div className="preview-media">
                <img src="/assets/tikdd-mountain-preview.png" alt="" />
                <span className="play-button" aria-hidden="true"><PlayIcon size={28} weight="fill" /></span>
                <span className="preview-chip">4K</span>
              </div>
            )}
          </div>
          <div className="format-column">
            <div className="result-heading">
              <div><span>{result ? copy.ready : isWorking ? copy.working : failureIntent ? copy.statusLabel : copy.example}</span><h2 id="result-title">{resultTitle}</h2></div>
              {!failureIntent && !isWorking ? <p>{resultMeta}</p> : null}
            </div>
            {failureIntent ? (
              <div className="result-state-panel" role={failureIntent === "unavailable" ? "alert" : "status"}>
                <p>{failureDescription}</p>
                {failureIntent !== "unavailable" ? (
                  <button className="secondary-action" type="submit" form="resolver-form" disabled={isWorking}>{failureActionLabel}</button>
                ) : null}
              </div>
            ) : isWorking ? (
              <p className="result-progress" role="status">{workingLonger ? copy.workingLonger : copy.workingMeta}</p>
            ) : (
              <>
                <h3>{copy.result}</h3>
                <div className="compact-format-list" role={result ? "radiogroup" : undefined} aria-label={copy.result}>
                  {result ? resultFormats.map((format) => {
                    const selected = selectedFormatId === format.id;
                    return (
                      <button
                        className={`compact-format ${selected ? "is-selected" : ""}`}
                        key={format.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected ? 0 : -1}
                        ref={(element) => {
                          if (element) formatButtonRefs.current.set(format.id, element);
                          else formatButtonRefs.current.delete(format.id);
                        }}
                        onClick={() => selectFormat(format.id)}
                        onKeyDown={(event) => {
                          if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(event.key)) return;
                          event.preventDefault();
                          moveFormatSelection(format.id, event.key);
                        }}
                      >
                        <span className="radio-dot" /><strong>{format.container.toUpperCase()}</strong><span>{format.quality}</span><small>{formatComposition(format, copy)}</small>
                      </button>
                    );
                  }) : ["2160p (4K)", "1080p (FHD)", "720p (HD)", "480p"].map((quality, index) => (
                    <div className={`compact-format ${index === 0 ? "is-selected" : ""}`} key={quality}><span className="radio-dot" /><strong>MP4</strong><span>{quality}</span><small>{index === 0 ? "120 MB" : "—"}</small></div>
                  ))}
                </div>
                {((delivery && !deliveryExpired) || handoffStarted) ? (
                  <div className="delivery-handoff" role="status">
                    <p>{copy.deliveryHandedOff}</p>
                    {handoffStarted && delivery && !qaScenarioRef.current &&
                      <SaveFeedback key={delivery.id} id={delivery.id} locale={analyticsLocale} />}
                  </div>
                ) : null}
                {isClientDownloading ? <p className="delivery-note" role="status">{copy.clientDownloading}</p> : null}
                {deliveryExpired ? <p className="delivery-note" role="status">{copy.deliveryExpired}</p> : null}
                {deliveryError ? <p className="delivery-note is-error" role="alert">{deliveryError}</p> : null}
                {fallbackFormatId ? (
                  <button className="secondary-action" type="button" onClick={() => void openVideoFallback(fallbackFormatId)} disabled={Boolean(deliveringFormatId)}>
                    {copy.openVideo}
                  </button>
                ) : null}
                {needsResolve ? <button className="download-action" type="submit" form="resolver-form"
                  disabled={isWorking || Boolean(deliveringFormatId)} onClick={() => { submissionKeyRef.current = null; }}>
                  {copy.resolveAgainAction}
                </button> : <button
                  className="download-action"
                  type="button"
                  disabled={!selectedFormat || Boolean(deliveringFormatId) || isClientDownloading}
                  onClick={() => selectedFormat && void startDownload(selectedFormat.id)}
                >
                  {deliveringFormatId ? <CircleNotchIcon className="spin" size={20} weight="bold" /> : <DownloadSimpleIcon size={20} weight="bold" />}
                  <span>{deliveringFormatId || isClientDownloading ? copy.preparingDownload : deliveryExpired ? copy.regenerateDownload : handoffStarted ? copy.downloadAgain : copy.download}</span>
                </button>}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
