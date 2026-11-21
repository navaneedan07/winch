/**
 * Root application orchestrating the interactive 3D neon scroll Landing showcase,
 * Sakura Sign-In Portal, and Daylight/Midnight Sakura authenticated console with
 * Visual Shield Inspector and pan-India Voice Gemma 4 Guardian.
 */

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Download,
  FileWarning,
  Home,
  LogOut,
  Moon,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
} from "lucide-react";
import { UserRole } from "./api";
import AnalystCopilot from "./components/AnalystCopilot";
import AnalystQueueTab from "./components/AnalystQueueTab";
import ApiConnectionPill from "./components/ApiConnectionPill";
import AuthModal from "./components/AuthModal";
import BankAdminTab from "./components/BankAdminTab";
import BankEwsControlCard from "./components/BankEwsControlCard";
import EvaluationTab from "./components/EvaluationTab";
import GemmaGuardianDrawer from "./components/GemmaGuardianDrawer";
import GuidedDemoBar from "./components/GuidedDemoBar";
import LandingPage from "./components/LandingPage";
import PhoneSimulator from "./components/PhoneSimulator";
import SakuraPetals from "./components/SakuraPetals";
import SignalBoard13 from "./components/SignalBoard13";
import SyncTelemetry from "./components/SyncTelemetry";
import VisualContextBoard from "./components/VisualContextBoard";
import VisualInspectorModal from "./components/VisualInspectorModal";
import Winch3DScene from "./components/Winch3DScene";
import WinchLogo from "./components/WinchLogo";
import { useAuth } from "./hooks/useAuth";
import { useSakuraTheme } from "./hooks/useTheme";
import { useWinchWorkbench, WorkbenchTab } from "./hooks/useWinchWorkbench";

interface NavItemConfig {
  readonly id: WorkbenchTab;
  readonly label: string;
  readonly icon: typeof Smartphone;
}

function resolveRoleNavigationTabs(role: UserRole, alertCount: number): NavItemConfig[] {
  const items: NavItemConfig[] = [
    { id: "warroom", label: "3D War Room", icon: Smartphone },
  ];
  if (role === "ANALYST" || role === "BANK_ADMIN") {
    items.push({ id: "analyst", label: `Queue (${alertCount})`, icon: Activity });
  }
  items.push({ id: "eval", label: "ML Eval", icon: BarChart3 });
  if (role === "BANK_ADMIN") {
    items.push({ id: "admin", label: "Policy", icon: Sliders });
  }
  return items;
}

/**
 * Render the WINCH Landing Showcase, Sakura Login Portal, or Sakura Console.
 */
export default function App() {
  const auth = useAuth();
  const { theme, isNight, toggleTheme } = useSakuraTheme();
  const [surface, setSurface] = useState<"landing" | "console">("landing");
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [showGuidedBar, setShowGuidedBar] = useState<boolean>(true);
  const [pendingDeepLinkConsole, setPendingDeepLinkConsole] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("app") === "console";
  });

  useEffect(() => {
    if (!pendingDeepLinkConsole || auth.authLoading) return;
    if (auth.user) {
      setSurface("console");
      setAuthModalOpen(false);
    } else {
      setAuthModalOpen(true);
    }
    setPendingDeepLinkConsole(false);
  }, [auth.authLoading, auth.user, pendingDeepLinkConsole]);

  const consoleActive = Boolean(auth.user) && surface === "console";
  const wb = useWinchWorkbench({
    enabled: consoleActive,
    userRole: auth.user?.role,
    userEmail: auth.user?.email,
  });

  const handleLoginAndEnter = async (email: string, password: string): Promise<boolean> => {
    const ok = await auth.login(email, password);
    if (ok) {
      setSurface("console");
      setAuthModalOpen(false);
    }
    return ok;
  };

  const handleRegisterAndEnter = async (
    payload: Parameters<typeof auth.register>[0]
  ): Promise<boolean> => {
    const ok = await auth.register(payload);
    if (ok) {
      setSurface("console");
      setAuthModalOpen(false);
    }
    return ok;
  };

  const handleDemoLoginAndEnter = async (role: UserRole): Promise<boolean> => {
    const ok = await auth.demoLogin(role);
    if (ok) {
      setSurface("console");
      setAuthModalOpen(false);
    }
    return ok;
  };

  useEffect(() => {
    if (!auth.user) {
      setSurface("landing");
      return;
    }
    const allowed = resolveRoleNavigationTabs(auth.user.role, wb.alerts.length).map((t) => t.id);
    if (!allowed.includes(wb.tab)) {
      wb.setTab("warroom");
    }
  }, [auth.user, wb]);

  const handleSignOut = () => {
    auth.logout();
    setSurface("landing");
  };

  const handleJumpToTamilGuide = () => {
    wb.setTriageLang("ta");
    if (!wb.assessment || wb.assessment.recommendation === "ALLOW") {
      wb.handleStageTriggerPreset("A");
    }
    setTimeout(() => {
      document
        .getElementById("customer-phone-preview")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  };

  const navTabs = auth.user ? resolveRoleNavigationTabs(auth.user.role, wb.alerts.length) : [];
  const apkDownloadHref =
    wb.backendOnline && wb.apkMeta?.available
      ? `${wb.apiUrl.trim().replace(/\/+$/, "")}/api/v1/downloads/winch-companion.apk`
      : "/downloads/winch-companion-poc.apk";

  if (!auth.user || surface === "landing") {
    return (
      <>
        <LandingPage
          user={auth.user}
          backendOnline={wb.backendOnline}
          apkMeta={wb.apkMeta}
          apiUrl={wb.apiUrl}
          onChangeApiUrl={wb.updateApiUrl}
          onOpenAuth={() => setAuthModalOpen(true)}
          onEnterConsole={() => setSurface("console")}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onLogin={handleLoginAndEnter}
          onRegister={handleRegisterAndEnter}
          onDemoLogin={handleDemoLoginAndEnter}
          loading={auth.authLoading}
          error={auth.authError}
          onClearError={auth.clearAuthError}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </>
    );
  }

  return (
    <div className="relative min-h-screen sakura-surface">
      <SakuraPetals count={10} />

      {/* Subtle Blossom Branch Watercolor Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 h-[360px] overflow-hidden z-0 ${
          isNight ? "opacity-15" : "opacity-45"
        }`}
      >
        <img
          src="/assets/sakura-blossom-header.jpg"
          alt=""
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--sakura-canvas)]/70 to-[var(--sakura-canvas)]" />
      </div>

      <div className="relative z-10">
        {/* Truthfulness + Endpoint + Sakura Theme Bar */}
        <div className="relative z-50 sakura-card border-b border-[var(--sakura-border)] px-4 py-1.5 text-[11px] sakura-muted flex items-center justify-between gap-2">
          <span className="font-medium flex items-center gap-1.5 truncate">
            <FileWarning className="w-3.5 h-3.5 text-[#E04F7B] shrink-0" />
            <span className="truncate">
              SIMULATED PoC — No live bank/NPCI connection. Issuing bank retains final decision authority.
            </span>
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {wb.policy?.shadow_mode_enabled && (
              <span className="px-2 py-0.5 rounded-full badge-medium border font-mono text-[10px] font-semibold whitespace-nowrap">
                SHADOW MODE ON
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="px-2.5 py-1 rounded-full sakura-pill text-[10px] font-mono font-semibold sakura-ink flex items-center gap-1.5 cursor-pointer"
              title="Toggle Daylight Sakura vs Midnight Sakura"
            >
              {isNight ? (
                <>
                  <Sun className="w-3 h-3 text-[#F472B6]" />
                  Daylight
                </>
              ) : (
                <>
                  <Moon className="w-3 h-3 text-[#5B28EE]" />
                  Midnight
                </>
              )}
            </button>
            <ApiConnectionPill
              backendOnline={wb.backendOnline}
              offlineLabel="API OFFLINE"
              apiUrl={wb.apiUrl}
              onChangeApiUrl={wb.updateApiUrl}
              surfaceTone="sakura"
            />
          </div>
        </div>

        {/* Single-Row Sakura Console Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--sakura-border)] sakura-card px-3 lg:px-5 py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <WinchLogo size={32} variant="sakura" />
            <div className="whitespace-nowrap">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-base font-bold leading-none tracking-tight sakura-ink">
                  WINCH
                </h1>
                <span className="px-1.5 py-0.5 rounded-full sakura-pill text-[9px] font-mono text-[#5B28EE] font-semibold">
                  {auth.user.role}
                </span>
              </div>
              <p
                className="hidden xl:block text-[10px] sakura-muted truncate max-w-[180px] mt-0.5"
                title={`${auth.user.full_name} (${auth.user.email})`}
              >
                {auth.user.full_name}
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 sakura-pill p-1 rounded-xl shrink-0 whitespace-nowrap overflow-x-auto">
            {navTabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => wb.setTab(id)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  wb.tab === id
                    ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white shadow-sm"
                    : "sakura-muted hover:sakura-ink"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => wb.openGuardianGeneral()}
              className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm cursor-pointer"
              title="Open Gemma 4 Multilingual Voice & Chat Guardian"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gemma 4
            </button>

            <a
              href={apkDownloadHref}
              download="winch-demobank-poc.apk"
              className="px-2.5 py-1 rounded-xl sakura-pill text-[11px] font-semibold sakura-ink flex items-center gap-1"
              title="Download Updated Demo Bank Android APK"
            >
              <Download className="w-3.5 h-3.5 text-[#5B28EE]" />
              APK
            </a>

            <button
              type="button"
              onClick={() => setSurface("landing")}
              className="px-2.5 py-1 rounded-xl sakura-pill text-[11px] font-semibold sakura-ink flex items-center gap-1 cursor-pointer"
              title="Return to 3D scroll showcase"
            >
              <Home className="w-3.5 h-3.5 text-[#E04F7B]" />
              Intro
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="px-2.5 py-1 rounded-xl badge-high border text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {wb.statusBanner && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-2xl sakura-card border-[#5B28EE]/35 text-xs sakura-ink flex justify-between items-center">
            <span>{wb.statusBanner}</span>
            <button
              type="button"
              onClick={() => wb.setStatusBanner("")}
              className="underline ml-4 text-[#5B28EE] font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: SAKURA VISUAL WAR ROOM */}
        {wb.tab === "warroom" && (
          <main className="p-5 md:p-6 max-w-[1600px] mx-auto space-y-5">
            {showGuidedBar && (
              <GuidedDemoBar
                selectedPreset={wb.selectedPreset}
                triageActive={wb.triageOpen && wb.triageLang === "ta"}
                onTriggerScenarioA={() => wb.handleStageTriggerPreset("A")}
                onTriggerSameCall={() => wb.handleStageTriggerPreset("D_CALL")}
                onJumpToTamilGuide={handleJumpToTamilGuide}
                onDismiss={() => setShowGuidedBar(false)}
              />
            )}

            {/* Visual-First 5-Tile Context Map & Clickable Recent Checks */}
            <VisualContextBoard
              form={wb.form}
              assessment={wb.assessment}
              recentTransactions={wb.recentTransactions}
              onInspectItem={wb.setInspectedItem}
              onOpenGuardian={() => wb.openGuardianGeneral()}
            />

            <Winch3DScene
              assessment={wb.assessment}
              latestAlert={wb.displayedAlert}
              amount={wb.form.amount}
              beneficiaryId={wb.form.beneficiary_id}
              callState={wb.form.call_state}
              screenShare={wb.form.screen_share_or_remote_access}
              otpDuringCall={wb.form.otp_requested_during_call}
              isScoring={wb.scoring}
              pulseSeq={wb.pulseSeq}
              selectedPreset={wb.selectedPreset}
              onTriggerPreset={wb.handleStageTriggerPreset}
              theaterMode={wb.theaterMode}
              onToggleTheaterMode={wb.toggleTheaterMode}
            />

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <article className="sakura-card rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                <div className="sm:col-span-5 h-44 sm:h-auto overflow-hidden bg-[#1A1026]">
                  <img
                    src="/assets/digital-arrest-editorial.png"
                    alt="Live voice call coercion illustration"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#E11D48] font-semibold">
                      Archetype 01 • Voice &amp; OTP Coercion
                    </div>
                    <h3 className="font-display text-lg font-bold sakura-ink mt-0.5">
                      Digital Arrest &amp; Authority Impersonation
                    </h3>
                    <p className="text-xs sakura-muted mt-1 leading-relaxed">
                      Detects active cellular or VoIP calls paired with brand-new payees and
                      bank-side OTP timing without touching microphone audio.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => wb.handleStageTriggerPreset("A")}
                    className="self-start px-3 py-1.5 rounded-xl sakura-pill text-[11px] font-mono font-semibold text-[#5B28EE] flex items-center gap-1.5 cursor-pointer"
                  >
                    Simulate Scenario A
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              <article className="sakura-card rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                <div className="sm:col-span-5 h-44 sm:h-auto overflow-hidden bg-[#1A1026]">
                  <img
                    src="/assets/remote-kyc-editorial.png"
                    alt="Screen-share isolation illustration"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#059669] font-semibold">
                      Archetype 02 • Same-Call Routine Passage
                    </div>
                    <h3 className="font-display text-lg font-bold sakura-ink mt-0.5">
                      ₹500 Known Payee on Active Call &rarr; ALLOW
                    </h3>
                    <p className="text-xs sakura-muted mt-1 leading-relaxed">
                      Proves WINCH never blocks everyday callers—transfers to known family payees on
                      the exact same call clear cleanly below threshold.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => wb.handleStageTriggerPreset("D_CALL")}
                    className="self-start px-3 py-1.5 rounded-xl sakura-pill text-[11px] font-mono font-semibold text-[#059669] flex items-center gap-1.5 cursor-pointer"
                  >
                    Test Same-Call ₹500 (ALLOW)
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-4 min-w-0">
                <PhoneSimulator
                  selectedPreset={wb.selectedPreset}
                  onSelectPreset={wb.handleSelectPreset}
                  form={wb.form}
                  onChangeForm={wb.setForm}
                  onSubmitPayment={(replay) => void wb.scorePayload(wb.form, replay)}
                  scoring={wb.scoring}
                  hasIdemKey={wb.hasIdemKey}
                  assessment={wb.assessment}
                  triageOpen={wb.triageOpen}
                  triageLang={wb.triageLang}
                  onChangeTriageLang={wb.setTriageLang}
                  qCall={wb.qCall}
                  onChangeQCall={wb.setQCall}
                  qOtp={wb.qOtp}
                  onChangeQOtp={wb.setQOtp}
                  qPressure={wb.qPressure}
                  onChangeQPressure={wb.setQPressure}
                  qNote={wb.qNote}
                  onChangeQNote={wb.setQNote}
                  onRunTriage={(caseId) => void wb.runTriage(caseId)}
                  triageResult={wb.triageResult}
                  onTriggerMockAction={(act) => void wb.triggerMockAction(act)}
                  onFetchEvidencePack={(caseId) => void wb.fetchEvidencePack(caseId)}
                  customerReportReceipt={wb.customerReportReceipt}
                  authorityReportResult={wb.authorityReportResult}
                  onShareConsentedReport={(caseId) => void wb.shareConsentedCustomerReport(caseId)}
                  onPrepareAuthorityReport={(caseId, note) =>
                    void wb.prepareAuthorityReportPack(caseId, note)
                  }
                  onOpenVoiceGuardian={() => wb.openGuardianGeneral()}
                />
              </div>

              <div className="lg:col-span-4 min-w-0">
                <SyncTelemetry assessment={wb.assessment} onInspectItem={wb.setInspectedItem} />
              </div>

              <div className="lg:col-span-4 min-w-0">
                <AnalystCopilot
                  assessment={wb.assessment}
                  displayedAlert={wb.displayedAlert}
                  showingPriorAlertNotice={wb.showingPriorAlertNotice}
                  onRefresh={() => void wb.refreshLiveFeeds()}
                  onSubmitFeedback={(caseId, label) => void wb.submitFeedback(caseId, label)}
                  evidencePack={wb.evidencePack}
                  authorityReportResult={wb.authorityReportResult}
                  onInspectItem={wb.setInspectedItem}
                />
              </div>
            </div>

            <BankEwsControlCard
              customerId={wb.form.customer_id}
              facts={wb.ewsFacts}
              loading={wb.ewsLoading}
              scoring={wb.scoring}
              onUpdateFacts={(patch) => void wb.updateEwsFacts(patch)}
              onResetFacts={() => void wb.resetEwsFacts()}
              onRescoreNow={() => void wb.scorePayload(wb.form, false)}
            />

            <SignalBoard13
              signalBoard={wb.assessment?.signal_board}
              callerAssessment={wb.assessment?.caller_assessment}
              onInspectItem={wb.setInspectedItem}
            />
          </main>
        )}

        {/* TAB 2: ANALYST QUEUE */}
        {wb.tab === "analyst" && (
          <AnalystQueueTab
            overview={wb.overview}
            alerts={wb.alerts}
            consoleCases={wb.consoleCases}
            onSubmitFeedback={(caseId, label) => void wb.submitFeedback(caseId, label)}
            onInspectItem={wb.setInspectedItem}
          />
        )}

        {/* TAB 3: ML EVALUATION */}
        {wb.tab === "eval" && <EvaluationTab evalReport={wb.evalReport} />}

        {/* TAB 4: BANK ADMIN */}
        {wb.tab === "admin" && auth.user.role === "BANK_ADMIN" && (
          <BankAdminTab
            policy={wb.policy}
            auditLogs={wb.auditLogs}
            adminUsers={wb.adminUsers}
            apkMeta={wb.apkMeta}
            onSavePolicy={wb.updatePolicy}
            onRefresh={() => void wb.refreshAdminFeeds()}
          />
        )}
      </div>

      {/* Click-to-Ask Pop-Up Modal */}
      <VisualInspectorModal
        item={wb.inspectedItem}
        onClose={() => wb.setInspectedItem(null)}
        onAskGemma={wb.askGemmaAboutItem}
      />

      {/* Voice + 8-Language Conversational Gemma 4 Guardian Drawer */}
      <GemmaGuardianDrawer
        open={wb.guardianOpen}
        onClose={() => wb.setGuardianOpen(false)}
        inspectedItem={wb.guardianContextItem}
        pendingQuestion={wb.guardianPendingQuestion}
        onClearPendingQuestion={wb.clearGuardianPendingQuestion}
        activeCaseId={wb.assessment?.case_id || wb.displayedAlert?.case_id}
        activeTransactionId={wb.assessment?.transaction_id || wb.displayedAlert?.transaction_id}
      />
    </div>
  );
}
