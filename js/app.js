// ไฟล์หลัก: ควบคุมปุ่มกดและการสลับหน้า
let selectedCategory = null;
let viewJarIndex = null; // null = ดูโหลล่าสุด
let messageTimer = null;

const textBox = document.getElementById('win-text');
const hint = document.getElementById('form-hint');
const modal = document.getElementById('modal');

// ---------- สลับหน้า: ซ่อนทุกหน้า แล้วแสดงหน้าที่เลือก ----------
function showPage(name) {
  clearTimeout(messageTimer);
  document.querySelectorAll('.page').forEach((page) => {
    page.hidden = page.id !== `page-${name}`;
  });
  document.querySelectorAll('.bottom-nav button').forEach((button) => {
    if (button.dataset.page === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (name === 'jar') refreshJar();
  if (name === 'summary') renderSummary();
  window.scrollTo(0, 0);
}

function refreshJar(newId) {
  renderJar({
    viewIndex: viewJarIndex,
    newId,
    onStarClick: openWin,
    onShelfClick: (index) => {
      viewJarIndex = index;
      refreshJar();
      window.scrollTo(0, 0);
    }
  });
}

// ---------- กล่องข้อความเด้ง ----------
function makeElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text; // ใช้ textContent ข้อความที่พิมพ์จะไม่กลายเป็นโค้ด
  return element;
}

function makeButton(text, onClick) {
  const button = makeElement('button', text);
  button.type = 'button';
  button.className = 'btn';
  button.addEventListener('click', onClick);
  return button;
}

function openModal(title, contents, buttons) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').replaceChildren(...contents);
  document.getElementById('modal-actions').replaceChildren(...buttons);
  modal.hidden = false;
  buttons[buttons.length - 1].focus();
}

function closeModal() {
  modal.hidden = true;
}

// อ่านดาว 1 ดวง และลบได้ (ต้องกด 2 ครั้ง กันกดพลาด)
function openWin(win) {
  const category = CATEGORIES[win.category];
  let confirmed = false;
  const remove = makeButton('ลบดาวดวงนี้', () => {
    if (!confirmed) {
      confirmed = true;
      remove.textContent = 'กดอีกครั้งเพื่อลบจริง';
      return;
    }
    deleteWin(win.id);
    closeModal();
    refreshJar();
  });
  openModal(
    `${category.icon} ${category.name}`,
    [makeElement('p', win.text), makeElement('p', thaiDate(win.date))],
    [remove, makeButton('ปิด', closeModal)]
  );
}

function openHelp() {
  const phone = document.createElement('p');
  const link = makeElement('a', 'สายด่วนสุขภาพจิต 1323');
  link.href = 'tel:1323';
  phone.append(link);
  openModal(
    'เราอยู่ตรงนี้นะ 💛',
    [
      makeElement('p', 'ถ้ารู้สึกหนักใจ ลองเล่าให้ครูแนะแนว ผู้ปกครอง หรือผู้ใหญ่ที่ไว้ใจฟังได้นะ'),
      phone,
      makeElement('p', 'การขอความช่วยเหลือเป็นเรื่องกล้าหาญมาก')
    ],
    [makeButton('ปิด', closeModal)]
  );
}

// ---------- ฟอร์มบันทึก ----------
// เมื่อเลือกหมวด ให้ไฮไลต์ปุ่ม และเปลี่ยนตัวอย่างตามหมวด
function selectCategory(key) {
  selectedCategory = key;
  hint.textContent = '';
  document.querySelectorAll('.category').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.category === key));
  });

  const examples = document.getElementById('example-list');
  examples.replaceChildren(...CATEGORIES[key].examples.map((text) => {
    const chip = makeButton(text, () => {
      textBox.value = text;
      hint.textContent = '';
    });
    chip.className = 'chip';
    return chip;
  }));
}

// สร้างปุ่มหมวดจากข้อมูลใน messages.js
Object.entries(CATEGORIES).forEach(([key, category]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category';
  button.dataset.category = key;
  button.style.setProperty('--color', category.color);
  const icon = makeElement('span', category.icon);
  icon.className = 'icon';
  button.append(icon, category.name);
  button.addEventListener('click', () => selectCategory(key));
  document.getElementById('category-list').appendChild(button);
});

document.getElementById('win-form').addEventListener('submit', (event) => {
  event.preventDefault(); // ไม่ให้หน้าเว็บโหลดใหม่ตอนกดปุ่ม
  const text = textBox.value.trim();
  if (!text) {
    hint.textContent = 'เล่าให้ฟังนิดนึงนะ หรือกดเลือกตัวอย่างก็ได้';
    return;
  }

  const win = addWin(selectedCategory, text);
  if (!win) {
    hint.textContent = 'ขอโทษนะ เครื่องนี้บันทึกไม่ได้ ลองปิดโหมดส่วนตัวแล้วลองใหม่';
    return;
  }

  playCheer(); // เสียงชื่นชม (อยู่ใน sound.js)
  textBox.value = '';
  hint.textContent = '';
  textBox.blur(); // เก็บแป้นพิมพ์มือถือ จะได้เห็นดาวหล่น
  viewJarIndex = null;
  showPage('jar');
  refreshJar(win.id);

  // รอให้ดาวหล่นเสร็จก่อน แล้วค่อยแสดงคำชม
  messageTimer = setTimeout(() => {
    openModal(
      'ได้ดาวเพิ่มอีกดวง ⭐',
      [makeElement('p', randomMessage(win.category))],
      [makeButton('ยิ้มรับ 😊', closeModal)]
    );
  }, 1100);
});

// ---------- ผูกปุ่มต่าง ๆ ----------
document.querySelectorAll('.bottom-nav button').forEach((button) => {
  button.addEventListener('click', () => {
    viewJarIndex = null;
    showPage(button.dataset.page);
  });
});
document.getElementById('jar-current').addEventListener('click', () => {
  viewJarIndex = null;
  refreshJar();
});
document.getElementById('memory-again').addEventListener('click', showMemory);
document.getElementById('help-open').addEventListener('click', openHelp);
modal.addEventListener('click', (event) => {
  if (event.target === modal) closeModal(); // แตะพื้นหลังเพื่อปิด
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});

// เริ่มต้นแอป
selectCategory('study');
showPage('record');
