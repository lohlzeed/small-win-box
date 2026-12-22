// สำรองและกู้คืนดาว ด้วยไฟล์ .json
const BACKUP_APP = 'small-win-box';
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

// ---------- สำรองข้อมูล (Export) ----------
function exportBackup() {
  const wins = loadWins();
  if (!wins.length) {
    showNotice('ยังไม่มีดาวให้สำรอง', 'หย่อนดาวดวงแรกก่อน แล้วค่อยกลับมาสำรองนะ');
    return;
  }

  // แปลงข้อมูลเป็นข้อความ JSON แล้วสร้างเป็นไฟล์ให้ดาวน์โหลด
  const backup = { app: BACKUP_APP, version: 1, wins };
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `small-win-backup-${toDateText(new Date())}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000); // คืนหน่วยความจำ
}

// ---------- ตรวจสอบไฟล์ (Validation) ----------
// วันที่ต้องเป็นรูปแบบ ปี-เดือน-วัน และมีอยู่จริง (เช่น ไม่ใช่ 30 กุมภาพันธ์)
function isRealDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  return toDateText(new Date(year, month - 1, day)) === text;
}

// ดาว 1 ดวงต้องมีข้อมูลครบและถูกชนิด
function isValidWin(win) {
  return win !== null && typeof win === 'object'
    && Number.isFinite(win.id)
    && isRealDate(win.date)
    && Object.prototype.hasOwnProperty.call(CATEGORIES, win.category)
    && typeof win.text === 'string'
    && win.text.trim() !== ''
    && win.text.length <= 80;
}

// อ่านข้อความในไฟล์ ถ้าถูกต้องคืนรายการดาว ถ้าผิดคืน null
function parseBackup(content) {
  try {
    const data = JSON.parse(content);
    if (!data || data.app !== BACKUP_APP || data.version !== 1) return null;
    if (!Array.isArray(data.wins) || !data.wins.length) return null;
    if (!data.wins.every(isValidWin)) return null;
    // id ห้ามซ้ำ ไม่อย่างนั้นลบดาวดวงเดียวจะหายหลายดวง
    if (new Set(data.wins.map((w) => w.id)).size !== data.wins.length) return null;
    // เก็บเฉพาะช่องที่แอปใช้ ตัดข้อมูลแปลกปลอมทิ้ง
    return data.wins.map(({ id, date, category, text }) => ({ id, date, category, text }));
  } catch (error) {
    return null; // ไม่ใช่ไฟล์ JSON
  }
}

// ---------- กู้คืนข้อมูล (Import) ----------
function showNotice(title, message) {
  openModal(title, [makeElement('p', message)], [makeButton('ตกลง', closeModal)]);
}

// ถามยืนยันก่อนเขียนทับข้อมูลเดิม
function confirmRestore(wins) {
  const current = loadWins().length;
  const replace = makeButton('แทนที่ข้อมูลเดิม', () => {
    if (!saveWins(wins)) {
      showNotice('กู้คืนไม่สำเร็จ', 'เครื่องนี้บันทึกข้อมูลไม่ได้ ดาวเดิมยังอยู่เหมือนเดิมนะ');
      return;
    }
    renderSummary();
    showNotice('กู้คืนแล้ว ⭐', `ดาว ${wins.length} ดวงกลับมาแล้วนะ`);
  });

  openModal(
    'กู้คืนข้อมูลดาว?',
    [
      makeElement('p', `ในไฟล์มีดาว ${wins.length} ดวง`),
      makeElement('p', `ดาว ${current} ดวงในเครื่องตอนนี้จะถูกแทนที่`)
    ],
    [replace, makeButton('ยกเลิก', closeModal)]
  );
}

function importBackup(file) {
  const fail = () => showNotice(
    'เปิดไฟล์นี้ไม่ได้',
    'ลองเลือกไฟล์ที่ชื่อขึ้นต้นด้วย small-win-backup ที่สำรองจากแอปนี้นะ ดาวเดิมยังอยู่ครบ'
  );
  if (file.size > MAX_FILE_SIZE) return fail();

  const reader = new FileReader(); // ตัวช่วยอ่านไฟล์ในเครื่อง
  reader.onload = () => {
    const wins = parseBackup(reader.result);
    if (wins) confirmRestore(wins);
    else fail();
  };
  reader.onerror = fail;
  reader.readAsText(file);
}

// ---------- ผูกปุ่ม ----------
const fileInput = document.getElementById('import-file');
document.getElementById('export-button').addEventListener('click', exportBackup);
document.getElementById('import-button').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  if (fileInput.files.length) importBackup(fileInput.files[0]);
  fileInput.value = ''; // ล้างค่า จะได้เลือกไฟล์เดิมซ้ำได้
});
