/**
 * Minimalistic Sakura Login & Account Portal with drifting petals, Daylight/Midnight
 * polarity toggle, and 1-click Buildathon demo role quick-login cards.
 */

import { useState } from "react";
import { KeyRound, Moon, ShieldCheck, Sun, UserCheck, UserCog, X } from "lucide-react";
import { UserRole } from "../api";
import { RegisterInput } from "../hooks/useAuth";
import { SakuraThemeMode } from "../hooks/useTheme";
import SakuraPetals from "./SakuraPetals";
import WinchLogo from "./WinchLogo";

export interface AuthModalProps {
  /** Controls visibility of the authentication dialog. */
  readonly open: boolean;
  /** Callback to close the dialog without authenticating. */
  readonly onClose: () => void;
  /** Sign in with email and password via `/api/v1/auth/login`. */
  readonly onLogin: (email: string, password: string) => Promise<boolean>;
  /** Create a new persisted console account via `/api/v1/auth/register`. */
  readonly onRegister: (payload: RegisterInput) => Promise<boolean>;
  /** Authenticate instantly as a Buildathon demo persona via `/api/v1/auth/demo-login`. */
  readonly onDemoLogin: (role: UserRole) => Promise<boolean>;
  /** True while any auth request is pending. */
  readonly loading: boolean;
  /** Server or validation error message displayed inline. */
  readonly error: string;
  /** Clear any previous auth error banner when switching modes. */
  readonly onClearError: () => void;
  /** Current Sakura theme polarity. */
  readonly theme?: SakuraThemeMode;
  /** Toggle Daylight vs Midnight Sakura right from login. */
  readonly onToggleTheme?: () => void;
}

interface DemoRoleCardConfig {
  readonly role: UserRole;
  readonly title: string;
  readonly persona: string;
  readonly scope: string;
  readonly icon: typeof ShieldCheck;
}

const DEMO_ROLE_CARDS: readonly DemoRoleCardConfig[] = [
  {
    role: "ANALYST",
    title: "Bank Fraud Analyst",
    persona: "analyst@winch.bank",
    scope: "Visual Shield, Alert Queue, Gemma 4 Voice & 1930 Pack",
    icon: ShieldCheck,
  },
  {
    role: "BANK_ADMIN",
    title: "Bank Policy Admin",
    persona: "admin@winch.bank",
    scope: "Shadow Mode Toggle, Thresholds, Users & Audit Logs",
    icon: UserCog,
  },
  {
    role: "DEMO_USER",
    title: "Judge / Customer Sandbox",
    persona: "judge@winch.demo",
    scope: "Device Simulator, Same-Call Proof & 8-Lang Guardian",
    icon: UserCheck,
  },
];

/**
 * Render the Sakura frosted-glass authentication dialog supporting credentials and 1-click roles.
 */
export default function AuthModal({
  open,
  onClose,
  onLogin,
  onRegister,
  onDemoLogin,
  loading,
  error,
  onClearError,
  theme = "sakura-day",
  onToggleTheme,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState<string>("analyst@winch.bank");
  const [password, setPassword] = useState<string>("WinchAnalyst2026!");
  const [fullName, setFullName] = useState<string>("");
  const [organization, setOrganization] = useState<string>("Demo Issuing Bank");
  const [role, setRole] = useState<UserRole>("ANALYST");

  if (!open) return null;

  const handleModeSwitch = (next: "login" | "register") => {
    setMode(next);
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok =
      mode === "login"
        ? await onLogin(email, password)
        : await onRegister({
            email,
            password,
            full_name: fullName || "Partner Operator",
            organization,
            role,
          });
    if (ok) {
      onClose();
    }
  };

  const handleDemoClick = async (selectedRole: UserRole) => {
    const ok = await onDemoLogin(selectedRole);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="winch-auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1024]/45 backdrop-blur-md p-4 overflow-y-auto"
    >
      <SakuraPetals count={8} />

      <div className="relative z-10 sakura-card-elevated rounded-3xl w-full max-w-2xl overflow-hidden my-auto">
        {/* Subtle Sakura Blossom Header Strip */}
        <div className="relative h-24 overflow-hidden border-b border-[var(--sakura-border)]">
          <img
            src="/assets/sakura-blossom-header.jpg"
            alt=""
            className="w-full h-full object-cover object-right opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--sakura-elevated)] via-[var(--sakura-elevated)]/85 to-transparent" />

          <div className="absolute inset-0 px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <WinchLogo size={42} variant="sakura" />
              <div>
                <h2
                  id="winch-auth-modal-title"
                  className="font-display text-2xl font-bold tracking-tight sakura-ink"
                >
                  WINCH Sakura Portal
                </h2>
                <p className="text-xs sakura-muted">
                  Minimalist Issuing-Bank Console • Signed JWT &amp; GCP Identity Ready
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="px-2.5 py-1.5 rounded-xl sakura-pill text-[11px] font-mono sakura-ink flex items-center gap-1.5 cursor-pointer"
                  title="Switch Daylight / Midnight Sakura"
                >
                  {theme === "sakura-day" ? (
                    <>
                      <Moon className="w-3.5 h-3.5 text-[#5B28EE]" />
                      Midnight
                    </>
                  ) : (
                    <>
                      <Sun className="w-3.5 h-3.5 text-[#F472B6]" />
                      Daylight
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="p-2 rounded-xl sakura-pill sakura-muted hover:sakura-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* 1-Click Judge & Banker Persona Access */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E04F7B] font-semibold">
              One-Click Buildathon Role Access (Signed JWT)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DEMO_ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.role}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleDemoClick(card.role)}
                    className="text-left p-3.5 rounded-2xl sakura-card hover:border-[#5B28EE]/55 transition cursor-pointer disabled:opacity-60 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold sakura-ink">{card.title}</span>
                      <Icon className="w-4 h-4 text-[#E04F7B] shrink-0" />
                    </div>
                    <div className="text-[10px] font-mono text-[#5B28EE] font-semibold">
                      {card.persona}
                    </div>
                    <div className="text-[11px] sakura-muted leading-snug">{card.scope}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--sakura-border)] pt-4 space-y-4">
            <div className="flex gap-1 sakura-pill p-1 rounded-xl w-fit">
              {(["login", "register"] as const).map((tabId) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => handleModeSwitch(tabId)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === tabId
                      ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white shadow-sm"
                      : "sakura-muted hover:sakura-ink"
                  }`}
                >
                  {tabId === "login" ? "Email Sign In" : "Create Account"}
                </button>
              ))}
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl badge-high border text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
              {mode === "register" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-fullname" className="block text-[11px] sakura-muted mb-1">
                      Full Name
                    </label>
                    <input
                      id="auth-fullname"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Karthik Subramanian"
                      className="w-full sakura-input rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-org" className="block text-[11px] sakura-muted mb-1">
                      Institution / Team
                    </label>
                    <input
                      id="auth-org"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full sakura-input rounded-xl px-3 py-2"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-email" className="block text-[11px] sakura-muted mb-1">
                    Work or Demo Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full sakura-input rounded-xl px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-[11px] sakura-muted mb-1">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full sakura-input rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {mode === "register" && (
                <div>
                  <label htmlFor="auth-role" className="block text-[11px] sakura-muted mb-1">
                    Requested Workspace Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full sakura-input rounded-xl px-3 py-2 font-mono"
                  >
                    <option value="DEMO_USER">DEMO_USER — Customer Simulator &amp; Guardian</option>
                    <option value="ANALYST">ANALYST — Fraud Queue &amp; 1930 Evidence</option>
                    <option value="BANK_ADMIN">BANK_ADMIN — Shadow Mode &amp; Policy Control</option>
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] sakura-muted flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#E04F7B]" />
                  Demo password pre-filled for{" "}
                  <code className="text-[#5B28EE] font-semibold">analyst@winch.bank</code>
                </span>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 min-h-[42px] rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] hover:opacity-95 text-white font-semibold shadow-md transition cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? "Authenticating..."
                    : mode === "login"
                    ? "Enter Sakura Console"
                    : "Create Account & Enter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
