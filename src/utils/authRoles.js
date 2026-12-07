const DEFAULT_ADMIN_EMAILS = ['admin@dartliga.local'];
export const VIEWER_EMAIL =
  import.meta.env.VITE_VIEWER_EMAIL?.trim().toLowerCase() ||
  'podglad@dartliga.local';

export function getAdminEmails() {
  const configuredEmails = import.meta.env.VITE_ADMIN_EMAILS;
  if (!configuredEmails?.trim()) return DEFAULT_ADMIN_EMAILS;

  const emails = configuredEmails
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return emails.length ? emails : DEFAULT_ADMIN_EMAILS;
}

export function getUserRole(email) {
  return getAdminEmails().includes(email?.trim().toLowerCase())
    ? 'admin'
    : 'viewer';
}
