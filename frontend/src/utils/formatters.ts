/**
 * Shared formatting, policy color, ID generation, and JSON export utilities
 * consumed across the WINCH Sakura Console, Visual Inspector, and Evaluation views.
 */

/**
 * Format a numeric amount using Indian rupee grouping (e.g., `INR 45,000`).
 */
export function formatInr(amount: number): string {
  return `INR ${amount.toLocaleString("en-IN")}`;
}

/**
 * Return theme-adaptive badge utility classes for issuing-bank policy risk tiers.
 */
export function getRiskBadgeClasses(level?: string): string {
  if (level === "HIGH") return "badge-high";
  if (level === "MEDIUM") return "badge-medium";
  return "badge-low";
}

/**
 * Return the CSS hex color matching an issuing-bank policy risk tier.
 */
export function getRiskHexColor(level?: "LOW" | "MEDIUM" | "HIGH"): string {
  if (level === "HIGH") return "#E11D48";
  if (level === "MEDIUM") return "#D97706";
  if (level === "LOW") return "#059669";
  return "#5B28EE";
}

/**
 * Return the numeric Three.js hex color matching a risk tier (`0x5B28EE` standby).
 */
export function getRiskThreeColorHex(level?: "LOW" | "MEDIUM" | "HIGH"): number {
  if (level === "HIGH") return 0xe11d48;
  if (level === "MEDIUM") return 0xd97706;
  if (level === "LOW") return 0x059669;
  return 0x5b28ee;
}

/**
 * Generate a unique simulated transaction identifier.
 */
export function generateTransactionId(prefix = "TXN"): string {
  return `${prefix}-${Math.floor(10000 + Math.random() * 89999)}`;
}

/**
 * Generate an idempotency key bound to a simulated transaction attempt.
 */
export function generateIdempotencyKey(transactionId: string): string {
  return `IDEM-${transactionId}-${Date.now()}`;
}

/**
 * Trigger a browser download of a formatted JSON artifact file.
 */
export function downloadJsonArtifact(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Translate raw backend engine identifier strings into clear, stakeholder-friendly labels.
 */
export function formatModelDisplayName(modelUsed?: string | null): string {
  if (!modelUsed) return "Gemma 4 Grounded Guide";
  if (modelUsed === "deterministic-grounded-fallback" || modelUsed === "gemma4-pan-india-offline-guardian") {
    return "Offline Pan-India Grounded Engine (Gemma 4 Ready)";
  }
  return modelUsed;
}
