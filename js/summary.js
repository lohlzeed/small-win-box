// สรุปพลังใจ 7 วันล่าสุด (ไม่เทียบกับคนอื่น และไม่เทียบกับสัปดาห์ก่อน)
let shownMemoryId = null;

// เลือกเฉพาะรายการของวันนี้ และ 6 วันก่อนหน้า
function winsOfLastWeek() {
  const start = new Date();
  start.setDate(start.getDate() - 6);
  const startText = toDateText(start);
  const todayText = toDateText(new Date());
  // วันที่รูปแบบ ปี-เดือน-วัน นำมาเปรียบเทียบมากน้อยแบบข้อความได้เลย
  return loadWins().filter((w) => w.date >= startText && w.date <= todayText);
}

// หยิบความสำเร็จ 1 รายการมาให้อ่านอีกครั้ง โดยพยายามไม่ซ้ำอันเดิม
function showMemory() {
  const wins = winsOfLastWeek();
  if (!wins.length) return;
  const others = wins.filter((w) => w.id !== shownMemoryId);
  const choices = others.length ? others : wins;
  const win = choices[Math.floor(Math.random() * choices.length)];
  shownMemoryId = win.id;
  document.getElementById('week-memory').textContent =
    `${CATEGORIES[win.category].icon} “${win.text}” (${thaiDate(win.date)})`;
  document.getElementById('memory-again').hidden = wins.length < 2;
}

function renderSummary() {
  const wins = winsOfLastWeek();
  document.getElementById('week-total').textContent = `⭐ ${wins.length}`;
  document.getElementById('week-detail').hidden = wins.length === 0;

  const message = document.getElementById('week-message');
  if (wins.length === 0) {
    message.textContent = 'ช่วงนี้อาจจะเหนื่อยก็ได้ ไม่เป็นไรเลยนะ โหลรอได้เสมอ';
    return;
  } else if (wins.length === 1) {
    message.textContent = 'มีดาวหนึ่งดวงที่เป็นของเรา แค่นี้ก็มีความหมายแล้ว';
  } else if (wins.length < 7) {
    message.textContent = 'ดูสิ มีเรื่องดี ๆ ที่เราทำได้ตั้งหลายอย่าง';
  } else {
    message.textContent = 'สัปดาห์นี้ดาวเต็มฟ้าเลย ขอบคุณตัวเองด้วยนะ';
  }

  // นับจำนวนดาวของแต่ละหมวด
  const counts = {};
  Object.keys(CATEGORIES).forEach((key) => {
    counts[key] = wins.filter((w) => w.category === key).length;
  });

  const list = document.getElementById('week-categories');
  list.replaceChildren();
  Object.entries(CATEGORIES).forEach(([key, category]) => {
    if (!counts[key]) return; // ไม่แสดงหมวดที่เป็น 0 จะได้ไม่รู้สึกว่าขาดอะไร
    const item = document.createElement('li');
    item.style.setProperty('--color', category.color);
    const name = document.createElement('span');
    name.textContent = `${category.icon} ${category.name}`;
    const count = document.createElement('strong');
    count.textContent = `${counts[key]} ดวง`;
    item.append(name, count);
    list.appendChild(item);
  });

  // หมวดที่ทำบ่อยที่สุด (ถ้าเท่ากันจะแสดงทุกหมวด)
  const max = Math.max(...Object.values(counts));
  const favorites = Object.keys(counts)
    .filter((key) => counts[key] === max)
    .map((key) => CATEGORIES[key].name);
  document.getElementById('week-favorite').textContent =
    `หมวดที่ทำบ่อย: ${favorites.join(', ')}`;

  showMemory();
}
