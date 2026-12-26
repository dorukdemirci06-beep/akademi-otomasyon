/**
 * Formats currency numbers into Turkish Lira format (tr-TR):
 * Thousands separator: dot (.)
 * Decimal (kuruş) separator: comma (,)
 * Example: 342299.99 -> "342.299,99"
 */
export const formatTL = (val) => {
  const num = Number(val) || 0;
  return num.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

/**
 * Capitalizes the first letter of each word using Turkish locale rules (i -> İ, ı -> I)
 * while preserving spaces and existing subsequent casing while typing.
 */
export const capitalizeTurkishWords = (val) => {
  if (!val || typeof val !== 'string') return val || '';
  return val.replace(/(^|\s+)(\S)/gu, (_, space, firstChar) => `${space}${firstChar.toLocaleUpperCase('tr-TR')}`);
};
