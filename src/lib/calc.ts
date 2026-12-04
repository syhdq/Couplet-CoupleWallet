// Kalkulator speed keypad: ekspresi disimpan sebagai string sederhana, mis. "25000+12500×2".
// Tanpa eval(); operator ×÷ didahulukan dari +−. Hasil dibulatkan ke rupiah.

export const OPERATORS = ['+', '−', '×', '÷'] as const;
export type Operator = (typeof OPERATORS)[number];
export type Key = string; // '0'-'9', '000', operator, '⌫', 'C', '='

const MAX_DIGITS = 12;
const isOp = (c: string): c is Operator => (OPERATORS as readonly string[]).includes(c);
const lastNumber = (expr: string) => expr.split(/[+−×÷]/).pop() ?? '';

export const hasOperator = (expr: string) => /[+−×÷]/.test(expr.replace(/^−/, ''));

export function evaluate(expr: string): number | null {
  const tokens = expr.replace(/-/g, '−').replace(/[x*]/g, '×').replace(/\//g, '÷').match(/\d+|[+−×÷]/g);
  if (!tokens) return null;
  while (tokens.length && isOp(tokens[tokens.length - 1])) tokens.pop();
  if (!tokens.length || isOp(tokens[0])) return null;

  // Lewat pertama: × dan ÷
  const terms: (number | Operator)[] = [Number(tokens[0])];
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i] as Operator;
    const n = Number(tokens[i + 1]);
    if (op === '×' || op === '÷') {
      const prev = terms.pop() as number;
      if (op === '÷' && n === 0) return null;
      terms.push(op === '×' ? prev * n : prev / n);
    } else {
      terms.push(op, n);
    }
  }
  // Lewat kedua: + dan −
  let total = terms[0] as number;
  for (let i = 1; i < terms.length; i += 2) {
    const n = terms[i + 1] as number;
    total = terms[i] === '+' ? total + n : total - n;
  }
  return Number.isFinite(total) ? Math.round(total) : null;
}

export function pressKey(expr: string, key: Key): string {
  if (key === 'C') return '';
  if (key === '⌫') return expr.slice(0, -1);
  if (key === '=') {
    const v = evaluate(expr);
    return v !== null && v >= 0 ? String(v) : expr;
  }
  if (isOp(key)) {
    if (!expr) return expr;
    return isOp(expr[expr.length - 1]) ? expr.slice(0, -1) + key : expr + key;
  }
  if (!/^\d+$/.test(key)) return expr;

  const num = lastNumber(expr);
  if (num === '' || num === '0') {
    // Angka baru: buang nol di depan; "000" tidak berarti apa-apa di awal
    if (/^0+$/.test(key)) return num === '' && key === '0' ? expr + '0' : expr;
    return expr.slice(0, expr.length - num.length) + key;
  }
  const room = MAX_DIGITS - num.length;
  return room > 0 ? expr + key.slice(0, room) : expr;
}

const thousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** "25000+12500" → "25.000 + 12.500" */
export const formatExpr = (expr: string) =>
  expr.replace(/\d+/g, thousands).replace(/([+−×÷])/g, ' $1 ');
