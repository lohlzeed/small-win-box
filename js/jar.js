// วาดโหลดาว
const JAR_SIZE = 30; // โหลหนึ่งใส่ดาวได้กี่ดวง
const COLUMNS = 5;   // แถวละกี่ดวง

const STAR_SVG = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 63 35 95 38 71 60 78 92 50 75 22 92 29 60 5 38 37 35Z"/></svg>';

// สร้างปุ่มดาว 1 ดวง ตำแหน่งคำนวณจากลำดับที่ (index)
function createStar(win, index, onClick) {
  const column = index % COLUMNS;            // เศษจากการหาร = อยู่คอลัมน์ไหน
  const row = Math.floor(index / COLUMNS);   // ผลหาร = อยู่แถวไหน (นับจากล่าง)

  const star = document.createElement('button');
  star.type = 'button';
  star.className = 'star';
  star.innerHTML = STAR_SVG;
  star.setAttribute('aria-label', `${CATEGORIES[win.category].name}: ${win.text}`);
  star.style.setProperty('--color', CATEGORIES[win.category].color);
  // แถวคี่ขยับไปทางขวานิดหนึ่ง และเอียงดาวต่างกัน ให้ดูเป็นธรรมชาติ
  star.style.left = `${1 + column * 19 + (row % 2) * 3}%`;
  const bottom = `${2 + row * 14.5}%`;
  star.style.bottom = bottom;
  star.style.setProperty('--bottom', bottom);
  star.style.setProperty('--tilt', `${((index * 47) % 31) - 15}deg`);
  star.addEventListener('click', () => onClick(win));
  return star;
}

// แบ่งรายการทั้งหมดเป็นโหล โหลละ 30 ดวง
function splitIntoJars(wins) {
  const jars = [];
  for (let i = 0; i < wins.length; i += JAR_SIZE) {
    jars.push(wins.slice(i, i + JAR_SIZE));
  }
  return jars;
}

// viewIndex = เลขโหลที่อยากดู (null คือโหลล่าสุด)
// newId = id ของดาวดวงใหม่ที่ต้องทำแอนิเมชันหล่น
function renderJar({ viewIndex, newId, onStarClick, onShelfClick }) {
  const jars = splitIntoJars(loadWins());
  const latest = Math.max(jars.length - 1, 0);
  const index = viewIndex === null || viewIndex > latest ? latest : viewIndex;
  const stars = jars[index] || [];

  const body = document.getElementById('jar-body');
  body.replaceChildren();
  stars.forEach((win, i) => {
    const star = createStar(win, i, onStarClick);
    if (win.id === newId) star.classList.add('falling');
    body.appendChild(star);
  });

  document.getElementById('jar-title').textContent =
    jars.length > 1 ? `โหลใบที่ ${index + 1}` : 'โหลดาวของเรา';
  document.getElementById('jar-count').textContent = stars.length
    ? `มีดาว ${stars.length} จาก ${JAR_SIZE} ดวง`
    : 'โหลยังว่างอยู่ พร้อมเมื่อไรค่อยมาหย่อนดาวนะ';
  document.getElementById('jar-current').hidden = index === latest;

  // ชั้นวาง: โหลที่มีครบ 30 ดวง และไม่ใช่โหลที่กำลังดูอยู่
  const shelf = document.getElementById('shelf');
  shelf.replaceChildren();
  jars.forEach((jar, i) => {
    if (jar.length < JAR_SIZE || i === index) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `🌟 ใบที่ ${i + 1}`;
    button.addEventListener('click', () => onShelfClick(i));
    shelf.appendChild(button);
  });
  document.getElementById('shelf-card').hidden = shelf.children.length === 0;
}
