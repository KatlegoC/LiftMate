const LIMITS = {
  text: 4096,
  buttonTitle: 20,
  buttons: 3,
  listRows: 10,
  listTitle: 24,
  listDescription: 72,
  listButton: 20,
  ctaTitle: 20,
};

function clip(text, max, label) {
  const value = String(text || '');
  if (value.length <= max) return value;
  console.warn(`WhatsApp ${label} truncated from ${value.length} to ${max} characters`);
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

function validateButtons(buttons = []) {
  if (buttons.length > LIMITS.buttons) {
    console.warn(`WhatsApp reply buttons truncated from ${buttons.length} to ${LIMITS.buttons}`);
  }
  return buttons.slice(0, LIMITS.buttons).map((button) => ({
    id: String(button.id || '').slice(0, 256),
    title: clip(button.title, LIMITS.buttonTitle, 'button title'),
  }));
}

function validateList(list) {
  if (!list) return null;
  const rows = (list.rows || []).slice(0, LIMITS.listRows).map((row) => ({
    id: String(row.id || '').slice(0, 200),
    title: clip(row.title, LIMITS.listTitle, 'list row title'),
    description: row.description ? clip(row.description, LIMITS.listDescription, 'list row description') : undefined,
  }));
  if ((list.rows || []).length > LIMITS.listRows) {
    console.warn(`WhatsApp list rows truncated from ${list.rows.length} to ${LIMITS.listRows}`);
  }
  return {
    button: clip(list.button || 'Choose', LIMITS.listButton, 'list button'),
    rows,
  };
}

module.exports = { LIMITS, clip, validateButtons, validateList };
