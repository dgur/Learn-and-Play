// Strings for the standalone games (math, music, violin).
// Per Daniel's decision these are translated to Hebrew and English only
// for now; any other UI language falls back to English.
import { getUiLanguage } from './i18n.js';

export function getGameStrings(table) {
  return getUiLanguage() === 'he' ? table.he : table.en;
}

export const MATH_STRINGS = {
  he: {
    title: '🔢 למד חשבון!',
    subtitle: 'תרגול חשבון בכיף',
    stageWord: 'שלב',
    nextAfter: (n) => `? מה בא אחרי ${n}`,
    prevBefore: (n) => `? מה בא לפני ${n}`,
    even: 'זוגי',
    odd: 'אי-זוגי',
    evenOrOdd: (n) => `? ${n} - זוגי או אי-זוגי`,
    pages: ['🎒 תרגולי כיתה א׳', '📐 חשבון בסיסי', '📝 חשבון בטור וסדר פעולות'],
    stageNames: ['חיבור עד 10','חיסור עד 10','חיבור עד 20','חיסור עד 20','המספר הבא','המספר הקודם','זוגי או אי-זוגי','חיבור - מצא את החסר','חיסור - מצא את החסר','סדרות פשוטות','חיבור חד-ספרתי','חיסור חד-ספרתי','חיבור דו + חד','חיסור דו − חד','חיבור דו-ספרתי','חיסור דו-ספרתי','כפל חד-ספרתי','חילוק חד-ספרתי','כפל דו × חד','תרגיל מעורב','חיבור בטור (ללא נשא)','חיסור בטור (ללא פריטה)','חיבור בטור (עם נשא)','חיסור בטור (עם פריטה)','סוגריים פשוטים','כפל לפני חיבור','חיסור וכפל','סדר פעולות מעורב','חילוק בביטויים','מעורב הכל'],
    stageDescs: ['סכום עד 10','מחסר עד 10','סכום עד 20','מחסר עד 20','? מה בא אחרי','? מה בא לפני','זוגי / אי-זוגי','___ + b = c','___ − b = c','מצא את הבא בסדרה','a + b (1-9)','a − b (1-9)','(10-99) + (1-9)','(10-99) − (1-9)','(10-99) + (10-99)','(10-99) − (10-99)','a × b (2-9)','a ÷ b (result 1-9)','(10-20) × (2-9)','מכל הסוגים','3 ספרות, ללא העברה','3 ספרות, ללא פריטה','3 ספרות, עם העברה','3 ספרות, עם פריטה','(a + b) × c','a + b × c','a − b × c','(a+b)×c − d','a ÷ b + c × d','מכל הסוגים!'],
    resultPerfect: '!מושלם! כל הכבוד',
    resultGreat: '!כמעט מושלם, יופי',
    resultOk: 'לא רע, נסה שוב לשפר',
    resultRetry: 'צריך עוד תרגול, אל תוותר!',
    resetConfirm: 'למחוק את כל ההתקדמות?',
  },
  en: {
    title: '🔢 Learn Math!',
    subtitle: 'Math practice the fun way',
    stageWord: 'Stage',
    nextAfter: (n) => `What comes after ${n}?`,
    prevBefore: (n) => `What comes before ${n}?`,
    even: 'Even',
    odd: 'Odd',
    evenOrOdd: (n) => `${n} — even or odd?`,
    pages: ['🎒 First grade practice', '📐 Basic math', '📝 Column math and order of operations'],
    stageNames: ['Addition up to 10','Subtraction up to 10','Addition up to 20','Subtraction up to 20','The next number','The previous number','Even or odd','Addition — find the missing number','Subtraction — find the missing number','Simple sequences','One-digit addition','One-digit subtraction','Two digits + one digit','Two digits − one digit','Two-digit addition','Two-digit subtraction','One-digit multiplication','One-digit division','Two digits × one digit','Mixed exercises','Column addition (no carrying)','Column subtraction (no borrowing)','Column addition (with carrying)','Column subtraction (with borrowing)','Simple parentheses','Multiplication before addition','Subtraction and multiplication','Mixed order of operations','Division in expressions','Everything mixed'],
    stageDescs: ['Sums up to 10','Subtracting up to 10','Sums up to 20','Subtracting up to 20','What comes after?','What comes before?','Even / odd','___ + b = c','___ − b = c','Find the next in the sequence','a + b (1-9)','a − b (1-9)','(10-99) + (1-9)','(10-99) − (1-9)','(10-99) + (10-99)','(10-99) − (10-99)','a × b (2-9)','a ÷ b (result 1-9)','(10-20) × (2-9)','All kinds','3 digits, no carrying','3 digits, no borrowing','3 digits, with carrying','3 digits, with borrowing','(a + b) × c','a + b × c','a − b × c','(a+b)×c − d','a ÷ b + c × d','All kinds!'],
    resultPerfect: 'Perfect! Well done!',
    resultGreat: 'Almost perfect, great job!',
    resultOk: 'Not bad, try to improve!',
    resultRetry: 'More practice needed, do not give up!',
    resetConfirm: 'Delete all progress?',
  },
};
