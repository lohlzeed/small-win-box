// ไฟล์หลัก: ควบคุมปุ่มกดและการสลับหน้า
let selectedCategory = null;
let viewJarIndex = null; // null = ดูโหลล่าสุด
let messageTimer = null;
let toastTimer = null;
let pickedStarId = null; // ดาวที่สุ่มหยิบครั้งล่าสุด
const LANDING_TIME = 700; // มิลลิวินาทีที่ดาวถึงก้นโหล (ตรงกับเสียงกระดิ่ง)

const textBox = document.getElementById('win-text');
const hint = document.getElementById('form-hint');
const modal = document.getElementById('modal');

// ---------- สลับหน้า: ซ่อนทุกหน้า แล้วแสดงหน้าที่เลือก ----------
function showPage(name) {
  clearTimeout(messageTimer);
  stopSpeaking();
  hideToast();
  document.querySelectorAll('.page').forEach((page) => {
    page.hidden = page.id !== `page-${name}`;
  });
  document.querySelectorAll('.bottom-nav button').forEach((button) => {
    if (button.dataset.page === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (name === 'jar') refreshJar();
  if (name === 'summary') renderSummary();
  showStorageNotice();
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
  stopSpeaking();
  modal.hidden = true;
}

// อ่านดาว 1 ดวง พร้อมปุ่มแก้ไขและลบ
function openWin(win) {
  const category = CATEGORIES[win.category];
  openModal(
    `${category.icon} ${category.name}`,
    [makeElement('p', win.text), makeElement('p', thaiDate(win.date))],
    [
      makeButton('✏️ แก้ไขข้อความ', () => editWin(win)),
      makeButton('🗑️ ลบดาวดวงนี้', () => confirmDelete(win)),
      makeButton('ปิด', closeModal)
    ]
  );
}

function editWin(win) {
  const input = document.createElement('textarea');
  input.rows = 3;
  input.maxLength = 80;
  input.value = win.text;
  input.setAttribute('aria-label', 'ข้อความของดาว');
  const warning = makeElement('p', '');
  warning.className = 'hint';

  const save = makeButton('บันทึกการแก้ไข', () => {
    const text = input.value.trim();
    if (!text) {
      warning.textContent = 'เขียนอะไรสักนิดนะ';
      return;
    }
    if (!updateWin(win.id, text)) {
      warning.textContent = 'เครื่องนี้บันทึกไม่ได้ ลองใหม่อีกครั้งนะ';
      return;
    }
    refreshJar();
    openWin({ ...win, text });
  });

  openModal('แก้ไขดาวดวงนี้', [input, warning], [save, makeButton('ยกเลิก', () => openWin(win))]);
  input.focus();
}

// ถามยืนยันก่อนลบ กันกดพลาด
function confirmDelete(win) {
  openModal(
    'ลบดาวดวงนี้ใช่ไหม?',
    [makeElement('p', `“${win.text}”`), makeElement('p', 'ลบแล้วจะเอากลับมาไม่ได้นะ')],
    [
      makeButton('ลบเลย', () => {
        deleteWin(win.id);
        closeModal();
        refreshJar();
      }),
      makeButton('เก็บไว้ก่อน', () => openWin(win))
    ]
  );
}

// ---------- สุ่มหยิบดาวมาอ่าน ----------
// ปุ่มลำโพงเล็กบนการ์ด กดฟังซ้ำได้ (กดไม่ได้ถ้าปิดเสียงอยู่)
function makeReplayButton(text) {
  const button = makeElement('button', '🔊');
  button.type = 'button';
  button.className = 'replay-btn';
  button.disabled = !soundOn;
  button.title = soundOn ? 'ฟังอีกครั้ง' : 'เปิดเสียงที่ปุ่มลำโพงก่อนนะ';
  button.setAttribute('aria-label', button.title);
  button.addEventListener('click', async () => {
    speakText(text);
    // ไม่มีเสียงไทยในเครื่อง ให้บอกผู้ใช้ ไม่เงียบไปเฉย ๆ
    if (!pickBestThaiVoice(await loadVoices(), true)) {
      button.after(makeElement('p', 'เครื่องนี้ไม่มีเสียงอ่านภาษาไทยในเครื่องนะ'));
      button.remove();
    }
  });
  return button;
}

function pickRandomStar() {
  const wins = loadWins();
  if (!wins.length) {
    openModal(
      'โหลยังรอดาวดวงแรกอยู่ 🫙',
      [makeElement('p', 'วันนี้มีเรื่องเล็ก ๆ อะไรไหม แค่ลุกจากเตียงได้ก็นับนะ')],
      [
        makeButton('⭐ ไปหย่อนดาวดวงแรก', () => {
          closeModal();
          showPage('record');
        }),
        makeButton('ไว้ก่อน', closeModal)
      ]
    );
    return;
  }

  // สุ่มจากดาวทุกโหล โดยพยายามไม่ให้ได้ดวงเดิมติดกัน
  const others = wins.filter((w) => w.id !== pickedStarId);
  const choices = others.length ? others : wins;
  const win = choices[Math.floor(Math.random() * choices.length)];
  pickedStarId = win.id;

  const buttons = [makeButton('เก็บกลับลงโหล 💛', closeModal)];
  if (wins.length > 1) buttons.unshift(makeButton('✨ หยิบอีกดวง', pickRandomStar));
  openModal('ดาวใจฟูของเรา', [makeStarCard(win)], buttons);
  speakText(win.text); // อ่านดาวที่สุ่มได้ให้ฟัง
}

// การ์ดแสดงดาว 1 ดวง
function makeStarCard(win) {
  const category = CATEGORIES[win.category];
  const card = document.createElement('div');
  card.className = 'star-card';
  card.style.setProperty('--color', category.color);
  const icon = makeElement('span', category.icon);
  icon.className = 'icon';
  const text = makeElement('blockquote', `“${win.text}”`);
  card.append(icon, text, makeElement('p', `${category.name} · ${thaiDate(win.date)}`));
  if (canSpeak()) card.append(makeReplayButton(win.text));
  return card;
}

// ---------- โหมด "วันนี้เหนื่อยมาก" ----------
// เลือกเฉพาะประโยคปลอบใจจากหมวดพักผ่อน (ลำดับใน messages.js) ไม่เอาประโยคแนวชมว่าทำได้เยอะ
const COMFORT_MESSAGES = [0, 1, 2, 4, 8, 9].map((index) => CATEGORIES.rest.messages[index]);
let lastComfort = '';

function openTiredDay() {
  const choices = COMFORT_MESSAGES.filter((m) => m !== lastComfort);
  lastComfort = choices[Math.floor(Math.random() * choices.length)];
  const message = makeElement('p', lastComfort);
  message.className = 'comfort';

  const wins = loadWins();
  const contents = [message];
  if (wins.length) {
    const win = wins[Math.floor(Math.random() * wins.length)];
    contents.push(makeElement('p', 'ดาวดวงนี้เราเคยเก็บไว้เอง'), makeStarCard(win));
  } else {
    contents.push(makeElement('p', 'ยังไม่มีดาวก็ไม่เป็นไรเลยนะ แค่ผ่านวันนี้มาได้ก็พอแล้ว'));
  }
  const help = document.createElement('p');
  help.className = 'help-line';
  const link = makeElement('a', 'โทร 1323');
  link.href = 'tel:1323';
  help.append('ถ้าอยากมีคนรับฟัง สายด่วนสุขภาพจิตอยู่ตรงนี้นะ ', link);
  contents.push(help);

  openModal('เหนื่อยก็พักได้นะ 💛', contents, [makeButton('ขอบคุณนะ', closeModal)]);
  document.querySelector('.modal-box').scrollTop = 0; // ให้เห็นข้อความปลอบใจก่อน
  speakCheer(lastComfort); // เล่นเสียงเมื่อเปิดเสียงอยู่
}

// ---------- แจ้งเมื่อพบข้อมูลที่อ่านไม่ออก ----------
let storageNoticeShown = false;

function showStorageNotice() {
  if (storageNoticeShown) return;
  loadWins();
  if (!corruptData) return;
  storageNoticeShown = true;
  const { raw, saved } = corruptData;
  const download = makeButton('⬇️ ดาวน์โหลดข้อมูลเดิม', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
    link.download = `small-win-recovery-${toDateText(new Date())}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  openModal(
    'มีดาวบางส่วนเปิดไม่ได้ 💛',
    [makeElement('p', saved
      ? 'ไม่ต้องตกใจนะ เราเก็บสำเนาข้อมูลเดิมไว้ในเครื่องแล้ว ใช้แอปต่อได้ตามปกติ'
      : 'เรายังสำรองข้อมูลเดิมไม่ได้ จึงพักการบันทึกไว้ก่อน ดาวเดิมจะได้ไม่ถูกเขียนทับ'),
    makeElement('p', 'ดาวน์โหลดเก็บไว้ แล้วให้ผู้ใหญ่ช่วยดูได้นะ')],
    [download, makeButton('ตกลง', closeModal)]
  );
}

// ---------- ข้อความชม (Toast) ----------
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = `⭐ ${message}`;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000); // หายเองใน 6 วินาที
}

function hideToast() {
  clearTimeout(toastTimer);
  const toast = document.getElementById('toast');
  toast.classList.remove('show');
  toast.textContent = '';
}

// ---------- แชร์แอป ----------
const APP_URL = 'https://lohlzeed.github.io/small-win-box/';

// คัดลอกข้อความ ถ้าเบราว์เซอร์ไม่มี Clipboard API จะใช้วิธีเดิมแทน
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    const box = document.createElement('textarea');
    box.value = text;
    document.body.appendChild(box);
    box.select();
    const copied = document.execCommand('copy');
    box.remove();
    return copied;
  }
}

function openShare() {
  const image = document.createElement('img');
  image.src = 'assets/github-pages-qr.png';
  image.alt = 'QR Code สำหรับเปิดแอปโหลดาวใจฟู';
  image.className = 'share-qr';
  const link = makeElement('p', APP_URL);
  link.className = 'share-link';
  const status = makeElement('p', '');
  status.className = 'hint';
  status.setAttribute('role', 'status');

  const copy = makeButton('🔗 คัดลอกลิงก์', async () => {
    status.textContent = (await copyText(APP_URL))
      ? 'คัดลอกแล้ว ส่งให้เพื่อนได้เลย 💛'
      : 'คัดลอกไม่ได้ ลองกดค้างที่ลิงก์แล้วคัดลอกเองนะ';
  });
  openModal('ชวนเพื่อนมาเก็บดาว', [image, link, status], [copy, makeButton('ปิด', closeModal)]);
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

  // พอดาวถึงก้นโหล ให้สั่นเบา ๆ และแสดงคำชม
  messageTimer = setTimeout(() => {
    buzz();
    const message = randomMessage(win.category);
    showToast(message);
    speakCheer(message);
  }, LANDING_TIME);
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
document.getElementById('random-star').addEventListener('click', pickRandomStar);
document.getElementById('tired-day').addEventListener('click', openTiredDay);
document.getElementById('toast').addEventListener('click', () => {
  stopSpeaking();
  hideToast();
});
document.getElementById('memory-again').addEventListener('click', showMemory);
document.getElementById('help-open').addEventListener('click', openHelp);
document.getElementById('share-button').addEventListener('click', openShare);
modal.addEventListener('click', (event) => {
  // แตะพื้นหลังเพื่อปิด (ยกเว้นตอนกำลังแก้ไข ข้อความจะได้ไม่หาย)
  if (event.target === modal && !modal.querySelector('textarea')) closeModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});

// เริ่มต้นแอป
selectCategory('study');
showPage('record');
