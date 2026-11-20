/**
 * Central state hook orchestrating the WINCH War Room, Analyst Queue, ML Evaluation,
 * Bank Admin policy controls, APK metadata, and trilingual post-pause triage.
 */

import { useCallback, useEffect, useState } from "react";
import {
  AlertItem,
  AnalyticsOverview,
  apiCall,
  ApkMetadata,
  AuditLogItem,
  BankPolicyConfig,
  EvaluationReport,
  EvidencePack,
  getBaseUrl,
  InspectedContextItem,
  RiskAssessmentResponse,
  TriageLang,
  TriageResponse,
  UserProfile,
  UserRole,
} from "../api";
import { FormPayload, PRESETS } from "../data/presets";
import { generateIdempotencyKey, generateTransactionId } from "../utils/formatters";

export type WorkbenchTab = "warroom" | "analyst" | "eval" | "admin";

export interface UseWinchWorkbenchOptions {
  /** Whether background polling for alerts and console feeds is active (authenticated view). */
  readonly enabled: boolean;
  /** Current authenticated user's RBAC role for gating BANK_ADMIN endpoints. */
  readonly userRole?: UserRole;
  /** Optional reviewer identity email recorded with feedback. */
  readonly userEmail?: string;
}

/**
 * Custom React hook encapsulating WINCH War Room state, live API polling,
 * synchronous scoring, idempotent replay, trilingual triage, admin policy, and feedback.
 */
export function useWinchWorkbench({
  enabled,
  userRole,
  userEmail,
}: UseWinchWorkbenchOptions = { enabled: true }) {
  const [tab, setTab] = useState<WorkbenchTab>("warroom");
  const [apiUrl, setApiUrl] = useState<string>(getBaseUrl());
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [selectedPreset, setSelectedPreset] = useState<string>("A");
  const [form, setForm] = useState<FormPayload>(PRESETS.A.payload);
  const [lastIdemKey, setLastIdemKey] = useState<string | null>(null);
  const [lastTxnId, setLastTxnId] = useState<string | null>(null);
  const [scoring, setScoring] = useState<boolean>(false);
  const [pulseSeq, setPulseSeq] = useState<number>(0);
  const [theaterMode, setTheaterMode] = useState<boolean>(false);

  const [assessment, setAssessment] = useState<RiskAssessmentResponse | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<RiskAssessmentResponse[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [evalReport, setEvalReport] = useState<EvaluationReport | null>(null);
  const [policy, setPolicy] = useState<BankPolicyConfig | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [apkMeta, setApkMeta] = useState<ApkMetadata | null>(null);

  const [inspectedItem, setInspectedItem] = useState<InspectedContextItem | null>(null);
  const [guardianOpen, setGuardianOpen] = useState<boolean>(false);
  const [guardianContextItem, setGuardianContextItem] = useState<InspectedContextItem | null>(null);
  const [guardianPendingQuestion, setGuardianPendingQuestion] = useState<string | null>(null);

  const [triageOpen, setTriageOpen] = useState<boolean>(false);
  const [triageLang, setTriageLang] = useState<TriageLang>("en");
  const [qCall, setQCall] = useState<boolean>(true);
  const [qOtp, setQOtp] = useState<boolean>(true);
  const [qPressure, setQPressure] = useState<boolean>(true);
  const [qNote, setQNote] = useState<string>(
    "Caller claimed CBI arrest warrant and asked for urgent verification transfer."
  );
  const [triageResult, setTriageResult] = useState<TriageResponse | null>(null);
  const [evidencePack, setEvidencePack] = useState<EvidencePack | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>("");

  const updateApiUrl = useCallback((nextUrl: string) => {
    setApiUrl(nextUrl);
    localStorage.setItem("winch_api_url", nextUrl);
  }, []);

  const refreshApkMetadata = useCallback(async () => {
    try {
      const meta = await apiCall<ApkMetadata>("/api/v1/downloads/apk/metadata");
      setApkMeta(meta);
      setBackendOnline(true);
    } catch {
      // Static /downloads/winch-companion-poc.apk remains available even offline
    }
  }, []);

  const refreshAdminFeeds = useCallback(async () => {
    if (!enabled) return;
    try {
      const activePolicy = await apiCall<BankPolicyConfig>("/api/v1/admin/policy");
      setPolicy(activePolicy);
      if (userRole === "BANK_ADMIN") {
        const [logs, users] = await Promise.all([
          apiCall<AuditLogItem[]>("/api/v1/audit-logs?limit=50"),
          apiCall<UserProfile[]>("/api/v1/admin/users"),
        ]);
        setAuditLogs(logs);
        setAdminUsers(users);
      }
    } catch {
      // Ignore unauthorized or offline transient failures
    }
  }, [enabled, userRole]);

  const refreshLiveFeeds = useCallback(async () => {
    if (!enabled) return;
    try {
      const [al, ov, pol, txns] = await Promise.all([
        apiCall<AlertItem[]>("/api/v1/alerts?limit=20"),
        apiCall<AnalyticsOverview>("/api/v1/analytics/overview"),
        apiCall<BankPolicyConfig>("/api/v1/admin/policy"),
        apiCall<RiskAssessmentResponse[]>("/api/v1/transactions?limit=12"),
      ]);
      setAlerts(al);
      setOverview(ov);
      setPolicy(pol);
      setRecentTransactions(txns);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
  }, [enabled]);

  useEffect(() => {
    void refreshApkMetadata();
  }, [apiUrl, refreshApkMetadata]);

  useEffect(() => {
    if (!enabled) return;
    void refreshLiveFeeds();
    void refreshAdminFeeds();
    const timer = setInterval(() => {
      void refreshLiveFeeds();
    }, 2500);
    return () => clearInterval(timer);
  }, [apiUrl, enabled, refreshLiveFeeds, refreshAdminFeeds]);

  useEffect(() => {
    if (enabled && tab === "eval" && !evalReport) {
      apiCall<EvaluationReport>("/api/v1/evaluation")
        .then(setEvalReport)
        .catch(() => {});
    }
    if (enabled && tab === "admin") {
      void refreshAdminFeeds();
    }
  }, [enabled, tab, evalReport, refreshAdminFeeds]);

  const handleSelectPreset = useCallback((key: string) => {
    const preset = PRESETS[key];
    if (!preset) return;
    setSelectedPreset(key);
    setForm(preset.payload);
    setTriageResult(null);
    setEvidencePack(null);
    setTriageOpen(false);
  }, []);

  const scorePayload = useCallback(
    async (payloadToSend: FormPayload, replayIdempotent = false) => {
      setScoring(true);
      setStatusBanner("");
      try {
        const txnId =
          replayIdempotent && lastTxnId ? lastTxnId : generateTransactionId("TXN");
        const idemKey =
          replayIdempotent && lastIdemKey ? lastIdemKey : generateIdempotencyKey(txnId);

        setLastTxnId(txnId);
        setLastIdemKey(idemKey);

        const res = await apiCall<RiskAssessmentResponse>("/api/v1/risk/score", {
          method: "POST",
          body: JSON.stringify({
            ...payloadToSend,
            transaction_id: txnId,
            idempotency_key: idemKey,
          }),
        });
        setAssessment(res);
        setPulseSeq((n) => n + 1);
        setTriageResult(null);
        setEvidencePack(null);
        setTriageOpen(res.recommendation !== "ALLOW" && !res.shadow_mode_active);
        setBackendOnline(true);
        setTimeout(() => {
          void refreshLiveFeeds();
        }, 650);
      } catch (err) {
        setStatusBanner(`API Error: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setScoring(false);
      }
    },
    [lastIdemKey, lastTxnId, refreshLiveFeeds]
  );

  const handleStageTriggerPreset = useCallback(
    (presetKey: string) => {
      const preset = PRESETS[presetKey];
      if (!preset) return;
      setSelectedPreset(presetKey);
      setForm(preset.payload);
      void scorePayload(preset.payload, false);
    },
    [scorePayload]
  );

  const runTriage = useCallback(
    async (caseId: string) => {
      try {
        const res = await apiCall<TriageResponse>(`/api/v1/cases/${caseId}/triage`, {
          method: "POST",
          body: JSON.stringify({
            language: triageLang,
            on_active_call_with_stranger: qCall,
            asked_for_otp_or_remote_app: qOtp,
            pressured_or_threatened: qPressure,
            customer_note: qNote,
          }),
        });
        setTriageResult(res);
        void refreshLiveFeeds();
      } catch (err) {
        setStatusBanner(`Triage Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [qCall, qNote, qOtp, qPressure, refreshLiveFeeds, triageLang]
  );

  const triggerMockAction = useCallback(
    async (actionType: string) => {
      if (!assessment) return;
      try {
        await apiCall("/api/v1/protective-actions", {
          method: "POST",
          body: JSON.stringify({
            transaction_id: assessment.transaction_id,
            case_id: assessment.case_id,
            action_type: actionType,
            is_simulated: true,
          }),
        });
        setStatusBanner(
          `Recorded simulated action: ${actionType} (No real bank account or UPI settings modified)`
        );
      } catch (err) {
        setStatusBanner(`Action Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [assessment]
  );

  const fetchEvidencePack = useCallback(async (caseId: string) => {
    try {
      const pack = await apiCall<EvidencePack>(`/api/v1/cases/${caseId}/evidence-pack`);
      setEvidencePack(pack);
    } catch (err) {
      setStatusBanner(
        `Evidence Pack Error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }, []);

  const submitFeedback = useCallback(
    async (caseId: string, label: string) => {
      try {
        await apiCall(`/api/v1/cases/${caseId}/feedback`, {
          method: "POST",
          body: JSON.stringify({
            outcome_label: label,
            scam_mo_tag: "DIGITAL_ARREST_OR_COERCION",
            reviewer: userEmail || "lead_analyst_demo",
            notes: "Reviewed in WINCH PoC Console",
          }),
        });
        setStatusBanner(
          `Saved feedback ${label} on ${caseId} to isolated analyst_feedback table.`
        );
        void refreshLiveFeeds();
      } catch (err) {
        setStatusBanner(`Feedback Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [refreshLiveFeeds, userEmail]
  );

  const updatePolicy = useCallback(
    async (patch: {
      shadow_mode_enabled?: boolean;
      warn_threshold?: number;
      intervene_threshold?: number;
    }): Promise<boolean> => {
      try {
        const updated = await apiCall<BankPolicyConfig>("/api/v1/admin/policy", {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        setPolicy(updated);
        setStatusBanner(
          `Issuing Bank Policy Updated — Shadow Mode: ${
            updated.shadow_mode_enabled ? "ON (Silent Audit)" : "OFF (Active)"
          }, WARN >= ${updated.warn_threshold}, INTERVENE >= ${updated.intervene_threshold}`
        );
        void refreshAdminFeeds();
        return true;
      } catch (err) {
        setStatusBanner(`Policy Update Error: ${err instanceof Error ? err.message : String(err)}`);
        return false;
      }
    },
    [refreshAdminFeeds]
  );

  const askGemmaAboutItem = useCallback((item: InspectedContextItem, question: string) => {
    setInspectedItem(null);
    setGuardianContextItem(item);
    setGuardianPendingQuestion(question);
    setGuardianOpen(true);
  }, []);

  const openGuardianGeneral = useCallback((initialQuestion?: string) => {
    setGuardianContextItem(null);
    if (initialQuestion) {
      setGuardianPendingQuestion(initialQuestion);
    }
    setGuardianOpen(true);
  }, []);

  const exactMatchingAlert = assessment
    ? alerts.find((a) => a.transaction_id === assessment.transaction_id) || null
    : null;
  const displayedAlert = exactMatchingAlert || alerts[0] || null;
  const showingPriorAlertNotice =
    Boolean(assessment) && !exactMatchingAlert && Boolean(displayedAlert);

  return {
    tab,
    setTab,
    apiUrl,
    updateApiUrl,
    backendOnline,
    selectedPreset,
    handleSelectPreset,
    form,
    setForm,
    hasIdemKey: Boolean(lastIdemKey),
    scoring,
    pulseSeq,
    theaterMode,
    toggleTheaterMode: () => setTheaterMode((v) => !v),
    assessment,
    recentTransactions,
    alerts,
    overview,
    evalReport,
    policy,
    auditLogs,
    adminUsers,
    apkMeta,
    inspectedItem,
    setInspectedItem,
    guardianOpen,
    setGuardianOpen,
    guardianContextItem,
    guardianPendingQuestion,
    clearGuardianPendingQuestion: () => setGuardianPendingQuestion(null),
    askGemmaAboutItem,
    openGuardianGeneral,
    triageOpen,
    triageLang,
    setTriageLang,
    qCall,
    setQCall,
    qOtp,
    setQOtp,
    qPressure,
    setQPressure,
    qNote,
    setQNote,
    triageResult,
    evidencePack,
    statusBanner,
    setStatusBanner,
    displayedAlert,
    showingPriorAlertNotice,
    refreshLiveFeeds,
    refreshAdminFeeds,
    scorePayload,
    handleStageTriggerPreset,
    runTriage,
    triggerMockAction,
    fetchEvidencePack,
    submitFeedback,
    updatePolicy,
  };
}
