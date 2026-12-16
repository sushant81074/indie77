// Display helpers shared across screens.

export const humanize = (value) => (value == null ? "" : String(value).replace(/_/g, " "));

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : "—");

export const formatDateTime = (value) => (value ? new Date(value).toLocaleString() : "—");

export const formatAmount = (value) => `₹ ${value ?? 0}`;

export const truncate = (value, limit = 6) =>
  value && value.length > limit ? `${value.substring(0, limit)}...` : value;

// "mm:ss" split into its four digits, as the round timers display them.
export const timerDigits = (seconds) => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60) % 60;
  const secs = total % 60;
  return `${String(minutes).padStart(2, "0")}${String(secs).padStart(2, "0")}`.split("");
};
