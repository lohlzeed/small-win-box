// LocalStorage คือที่เก็บข้อมูลในเบราว์เซอร์ ปิดเว็บแล้วเปิดใหม่ข้อมูลยังอยู่
const STORAGE_KEY = 'smallWinBox.wins';

// อ่านรายการทั้งหมด (เรียงจากเก่าไปใหม่)
function loadWins() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    // เก็บเฉพาะรายการที่ข้อมูลครบ กันแอปพังถ้าข้อมูลเสีย
    return Array.isArray(data) ? data.filter((w) => w && CATEGORIES[w.category]) : [];
  } catch (error) {
    return [];
  }
}

// บันทึกลงเครื่อง LocalStorage เก็บได้แค่ข้อความ จึงต้องแปลงด้วย JSON.stringify
// คืนค่า false ถ้าบันทึกไม่ได้ (เช่น พื้นที่เต็ม)
function saveWins(wins) {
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
