function normalizePhone(input) {
  const digits = String(input || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

function formatDisplayPhone(phone) {
  const clean = normalizePhone(phone);
  if (!clean) return '-';
  if (clean.startsWith('62') && clean.length >= 10) {
    return `0${clean.slice(2)}`;
  }
  return clean;
}

module.exports = {
  normalizePhone,
  formatDisplayPhone,
};
