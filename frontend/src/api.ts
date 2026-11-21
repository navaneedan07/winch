/**
 * WINCH HTTP client, Bearer JWT token helpers, and shared API contracts.
 */

const API_URL_STORAGE_KEY = "winch_api_url";
const AUTH_TOKEN_STORAGE_KEY = "winch_auth_token";

export const getBaseUrl = (): string =>
  localStorage.getItem(API_URL_STORAGE_KEY) ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:8080";

export const getAuthToken = (): string | null => localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

export const setAuthToken = (token: string): void => {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
};

export const clearAuthToken = (): void => {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
};

export const getApkDownloadUrl = (): string =>
  `${getBaseUrl().trim().replace(/\/+$/, "")}/api/v1/downloads/winch-companion.apk`;

export const getLegacyConsoleUrl = (): string =>
  `${getBaseUrl().trim().replace(/\/+$/, "")}/console`;

export type CallContentStatus = "NOT_REPORTED" | "NOT_RUNNING" | "NO_AUDIO" | "HEARD";
export type CallVerdict = "CLEAR" | "SUSPICIOUS" | "SCAM";
export type SignalBoardStatus = "TRIGGERED" | "CLEAR" | "UNAVAILABLE";

export interface SignalBoardItem {
  id: string;
  name: string;
  source: string;
  status: SignalBoardStatus;
  score: number;
  evidence: string;
}

export interface CallerAssessment {
  label: string;
  confidence: number;
  basis: string[];
  call_content: string;
  risk_index?: number;
}

export interface EwsFacts {
  device_binding_age_hours: number;
  sim_change_hours_ago: number | null;
  recent_limit_change: boolean;
}

export interface EwsResponse {
  customer_id: string;
  facts: EwsFacts;
  is_simulated: boolean;
}

export interface CustomerReportResponse {
  status: string;
  case_id: string;
  report_id: number;
  consent_recorded: boolean;
}

export interface AuthorityReportResponse {
  status: string;
  reference: string;
  pack: Record<string, unknown> & {
    how_to_file?: string[];
  };
  channels: string[];
  disclaimer: string;
}

export interface ConsoleCaseItem {
  case_id: string;
  transaction_id: string;
  status: string;
  created_utc: string | null;
  created_ist: string;
  updated_ist: string;
  amount: number | null;
  beneficiary_id: string | null;
  risk_index: number | null;
  recommendation: string | null;
  reason_codes: string[];
  signal_board: SignalBoardItem[];
  caller_assessment: CallerAssessment | null;
  customer_reports: Array<{
    id: number;
    at_ist: string;
    consent: Record<string, unknown>;
    report: Record<string, unknown>;
  }>;
  authority_report: {
    reference: string;
    status: string;
    at_ist: string;
  } | null;
  protective_actions: Array<{
    action: string;
    at_ist: string;
  }>;
}

export type UserRole = "DEMO_USER" | "ANALYST" | "BANK_ADMIN";
export type TriageLang = "en" | "hi" | "ta" | "te" | "kn" | "ml" | "mr" | "bn";
export type AssistantLanguageCode = "auto" | TriageLang;

export interface IndianLanguageOption {
  code: TriageLang;
  native_label: string;
  english_label: string;
  speech_locale: string;
  sample_greeting: string;
}

export interface AssistantHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantChatRequest {
  message: string;
  language: AssistantLanguageCode;
  history: AssistantHistoryMessage[];
  context_type?: string;
  context_data?: Record<string, unknown>;
  case_id?: string;
  transaction_id?: string;
}

export interface EmergencyContactItem {
  name: string;
  channel: string;
  purpose: string;
}

export interface AssistantChatResponse {
  reply: string;
  spoken_summary: string;
  detected_language: TriageLang;
  language_label: string;
  speech_locale: string;
  follow_up_questions: string[];
  action_checklist: string[];
  emergency_contacts: EmergencyContactItem[];
  situation_stage: string;
  scam_risk_assessment: string;
  text_coercion_score: number;
  cited_playbooks: RetrievedPlaybook[];
  model_used: string;
  guardrail_triggered: boolean;
  is_simulated_guidance: boolean;
}

export interface ExplainItemRequest {
  item_type: string;
  item_label: string;
  item_data: Record<string, unknown>;
  user_question?: string;
  language: AssistantLanguageCode;
}

export interface InspectedContextItem {
  item_type: string;
  item_label: string;
  summary: string;
  badge?: string;
  item_data: Record<string, unknown>;
}

export interface UserProfile {
  user_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization: string;
  auth_provider: string;
  permissions: string[];
  created_at_utc?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: UserProfile;
}

export interface BankPolicyConfig {
  policy_id: string;
  shadow_mode_enabled: boolean;
  warn_threshold: number;
  intervene_threshold: number;
  decision_owner: string;
  updated_by: string;
  updated_at_utc?: string | null;
}

export interface ApkMetadata {
  available: boolean;
  filename: string;
  version: string;
  package_id: string;
  size_bytes: number;
  size_mb: number;
  sha256: string | null;
  download_path: string;
  permissions: string[];
  security_guarantees: string[];
}

export interface AuditLogItem {
  id: number;
  actor: string;
  action: string;
  resource: string;
  correlation_id: string;
  created_at_utc: string;
}

export interface SignalPayload {
  transaction_id: string;
  customer_id: string;
  beneficiary_id: string;
  amount: number;
  currency: string;
  idempotency_key?: string;
  call_state: "ACTIVE" | "INACTIVE" | "UNKNOWN";
  payment_started_during_call: "TRUE" | "FALSE" | "UNKNOWN";
  screen_share_or_remote_access: "TRUE" | "FALSE" | "UNKNOWN";
  signal_freshness_seconds: number;
  call_duration_seconds?: number;
  call_content_status?: CallContentStatus;
  kekava_verdict?: CallVerdict;
  kekava_pressure?: boolean;
  seconds_since_scam_sign?: number | null;
  call_ended_seconds_ago?: number | null;
  caller_reported_scam?: "TRUE" | "FALSE" | "UNKNOWN";
  is_new_beneficiary: boolean;
  beneficiary_age_minutes: number;
  otp_requested_during_call: boolean;
  recent_limit_change: boolean;
  attempts_last_10_minutes: number;
  amount_deviation_score: number;
  simulated_dot_fri_risk: "NONE" | "MEDIUM" | "HIGH";
  signal_source: string;
}

export interface ShapDriver {
  feature: string;
  impact: number;
  value: string;
}

export interface RiskAssessmentResponse {
  transaction_id: string;
  correlation_id: string;
  risk_index: number;
  risk_level: "LOW" | "MEDIUM" | "HIGH";
  reason_codes: string[];
  shap_drivers: ShapDriver[];
  missing_or_stale_signals: string[];
  model_version: string;
  signal_coverage: number;
  recommendation: "ALLOW" | "WARN" | "INTERVENE";
  decision_owner: string;
  latency_ms: number;
  is_simulated: boolean;
  shadow_mode_active?: boolean;
  alert_id?: string | null;
  case_id?: string | null;
  cached_idempotent_replay: boolean;
  signal_board?: SignalBoardItem[];
  caller_assessment?: CallerAssessment | null;
}

export interface RetrievedPlaybook {
  doc_id: string;
  title: string;
  retrieval_mode: string;
}

export interface AnalystBrief {
  headline: string;
  summary_bullets: string[];
  recommended_analyst_check: string;
  scam_pattern_hypothesis: string;
  cited_doc_ids?: string[];
  retrieved_playbooks?: RetrievedPlaybook[];
  model_used: string;
  grounded_only: boolean;
}

export interface AlertItem {
  alert_id: string;
  case_id: string | null;
  transaction_id: string;
  amount: number | null;
  signal_source: string | null;
  risk_level: "LOW" | "MEDIUM" | "HIGH";
  risk_index: number | null;
  reason_codes: string[];
  shap_drivers?: ShapDriver[];
  status: string;
  analyst_brief: AnalystBrief | null;
  triage_result: unknown;
  created_at_utc: string;
}

export interface AnalyticsOverview {
  total_evaluated: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  analyst_labels_collected: number;
  is_simulated: boolean;
}

export interface TriageResponse {
  calm_guidance: string;
  next_steps: string[];
  escalation_urgency: string;
  official_india_helplines: string[];
  retrieved_playbooks?: RetrievedPlaybook[];
  model_used: string;
  guardrail_triggered: boolean;
  text_coercion_score?: number;
  is_simulated_guidance: boolean;
}

export interface EvidencePack {
  document_title: string;
  case_id: string;
  transaction_id: string;
  timestamp_utc: string | null;
  amount_inr: number | null;
  beneficiary_id: string | null;
  risk_index: number | null;
  reason_codes: string[];
  analyst_brief: AnalystBrief | null;
  customer_triage: unknown;
  mock_protective_actions: string[];
  official_reporting_references: {
    india_helpline: string;
    portal: string;
    disclaimer: string;
  };
}

export interface ConfusionMatrixCounts {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface ModelMetric {
  model_name: string;
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  pr_auc: number;
  roc_auc?: number;
  false_positive_rate: number;
  brier_calibration: number;
  ece?: number;
  latency_p50_ms: number;
  latency_p95_ms: number;
  confusion_matrix?: ConfusionMatrixCounts;
  tuned_params?: Record<string, unknown>;
  test_samples: number;
  test_positives: number;
}

export interface CalibrationBin {
  bin_center: number;
  mean_predicted: number;
  fraction_positive: number;
  count: number;
}

export interface DatasetProvenance {
  paysim_open_rows: number;
  paysim_fraud_rows: number;
  paysim_median_amount: number;
  scam_ham_india_rows: number;
  contextual_corpus_rows: number;
  overall_fraud_prevalence: number;
  disclosure: string;
}

export interface EvaluationReport {
  is_synthetic: boolean;
  split_strategy: string;
  explainer_type?: string;
  dataset_provenance?: DatasetProvenance;
  note: string;
  models: ModelMetric[];
  calibration_curve?: CalibrationBin[];
  scam_text_model?: {
    total_samples: number;
    huggingface_scam_ham_rows: number;
    curated_indian_coercion_rows: number;
    val_pr_auc: number | null;
  };
  selected_model: string;
}

/**
 * Execute an HTTP request against the configured WINCH backend, automatically
 * attaching any persisted JWT Bearer token when present.
 */
export async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const base = getBaseUrl().trim().replace(/\/+$/, "");
  const token = getAuthToken();
  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (token && !mergedHeaders.Authorization) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: mergedHeaders,
  });
  if (!res.ok) {
    const errText = await res.text();
    try {
      const parsed = JSON.parse(errText) as { detail?: string };
      throw new Error(parsed.detail || errText || `HTTP ${res.status}`);
    } catch (inner) {
      if (inner instanceof Error && inner.message && !errText.trim().startsWith("{")) {
        throw new Error(errText || `HTTP ${res.status}`);
      }
      throw inner instanceof Error ? inner : new Error(errText || `HTTP ${res.status}`);
    }
  }
  return res.json() as Promise<T>;
}
