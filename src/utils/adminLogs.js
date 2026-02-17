const ADMIN_LOGS_KEY = "admin_activity_logs_v1";
const MAX_LOGS = 200;

export const readAdminLogs = () => {
  try {
    const raw = localStorage.getItem(ADMIN_LOGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const addAdminLog = ({ action, details = "", actor = "Admin" }) => {
  const logs = readAdminLogs();
  const entry = {
    id: `admin-log-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    action: action || "Admin interaction",
    details: details || "",
    actor: actor || "Admin",
    createdAt: new Date().toISOString(),
  };

  const nextLogs = [entry, ...logs].slice(0, MAX_LOGS);
  localStorage.setItem(ADMIN_LOGS_KEY, JSON.stringify(nextLogs));
  window.dispatchEvent(new Event("admin-logs-updated"));
  return entry;
};
