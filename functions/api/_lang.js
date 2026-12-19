// Languages and currencies shared by the API functions.
export const LANG_NAMES = { en:'English', es:'Spanish', fr:'French', pt:'Portuguese', de:'German', it:'Italian', pl:'Polish', tr:'Turkish', ru:'Russian', ar:'Arabic', ur:'Urdu', hi:'Hindi', zh:'Simplified Chinese', sw:'Swahili', yo:'Yoruba', ha:'Hausa', ig:'Igbo', zu:'Zulu', am:'Amharic', ht:'Haitian Creole' };

export const langName = l => LANG_NAMES[l] || 'English';

// Instruction to add to prompts so all text comes back in the visitor's language.
export const langRule = l => (LANG_NAMES[l] && l !== 'en')
  ? `\n- Write every text value in ${LANG_NAMES[l]} (keep JSON keys in English, keep numbers as digits).`
  : '';

export function validCur(c) {
  if (!/^[A-Z]{3}$/.test(String(c || ''))) return 'GBP';
  try { new Intl.NumberFormat('en', { style: 'currency', currency: c }); return c; } catch { return 'GBP'; }
}

export function curSym(c) {
  try {
    const s = new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency').value;
    return /^[A-Z]{2,3}$/.test(s) ? s + ' ' : s;
  } catch { return c + ' '; }
}
