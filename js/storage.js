// LocalStorage คือที่เก็บข้อมูลในเบราว์เซอร์ ปิดเว็บแล้วเปิดใหม่ข้อมูลยังอยู่
const STORAGE_KEY = 'smallWinBox.wins';

// ข้อมูลที่อ่านไม่ออกจะถูกคัดลอกเก็บไว้ในคีย์นี้ (และ _2, _3 ... ถ้าเกิดซ้ำ) ก่อนยอมให้บันทึกทับ
const CORRUPT_KEY = 'small_win_box_corrupt_backup';
let corruptData = null; // { raw, saved } เมื่อพบข้อมูลเสีย ใช้แจ้งผู้ใช้

// คัดลอกข้อมูลดิบเก็บไว้ คืนค่า true เมื่อมีสำเนาแน่นอนแล้ว ไม่เขียนทับสำเนาเก่า
function keepCorruptCopy(raw) {
  try {
    for (let n = 1; n <= 20; n += 1) {
      const key = n === 1 ? CORRUPT_KEY : `${CORRUPT_KEY}_${n}`;
      const saved = localStorage.getItem(key);
      if (saved === raw) return true;
      if (saved === null) {
        localStorage.setItem(key, raw);
        return localStorage.getItem(key) === raw;
      }
    }
  } catch (error) {
    // พื้นที่เต็มหรือเขียนไม่ได้
  }
  return false;
}

function isReadableWin(win) {
  return Boolean(win) && Object.prototype.hasOwnProperty.call(CATEGORIES, win.category)
    && typeof win.text === 'string' && typeof win.date === 'string';
}

// canSave = false หมายถึงบันทึกตอนนี้จะทำให้ข้อมูลเดิมหาย
function readStore() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    return { wins: [], canSave: false };
  }
  if (raw === null) return { wins: [], canSave: true };

  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    // ไม่ใช่ JSON ที่สมบูรณ์
  }
  const wins = Array.isArray(data) ? data.filter(isReadableWin) : [];
  if (Array.isArray(data) && wins.length === data.length) return { wins, canSave: true };

  const saved = keepCorruptCopy(raw);
  corruptData = { raw, saved };
  return { wins, canSave: saved };
}

// อ่านรายการทั้งหมด (เรียงจากเก่าไปใหม่)
function loadWins() {
  return readStore().wins;
}

// บันทึกลงเครื่อง LocalStorage เก็บได้แค่ข้อความ จึงต้องแปลงด้วย JSON.stringify
// คืนค่า false ถ้าบันทึกไม่ได้ (เช่น พื้นที่เต็ม หรือยังสำรองข้อมูลที่เสียไว้ไม่ได้)
function saveWins(wins) {
  if (!readStore().canSave) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wins));
    return true;
  } catch (error) {
    return false;
  }
}

// แปลงวันที่เป็นรูปแบบ ปี-เดือน-วัน ตามเวลาในเครื่องของเรา
function toDateText(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function addWin(category, text) {
  const wins = loadWins();
  const win = { id: Date.now(), date: toDateText(new Date()), category, text };
  wins.push(win);
  return saveWins(wins) ? win : null;
}

// แก้ข้อความของดาวดวงเดิม (หมวดและวันที่ไม่เปลี่ยน)
function updateWin(id, text) {
  return saveWins(loadWins().map((w) => (w.id === id ? { ...w, text } : w)));
}

function deleteWin(id) {
  return saveWins(loadWins().filter((w) => w.id !== id));
}

// แสดงวันที่แบบไทย เช่น 22 ธันวาคม 2569
function thaiDate(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('th-TH', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
}
