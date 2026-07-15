// Anything a caller supplies is untrusted by the time it reaches an email body.
// Escaping the quote characters matters as much as the angle brackets: a bare
// quote inside an href attribute is enough to hang an event handler off the link.
export const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
