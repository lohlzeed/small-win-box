// เสียงชื่นชม สร้างสดด้วย Web Audio API ไม่ต้องใช้ไฟล์เสียง
const SOUND_KEY = 'smallWinBox.sound';
let audioContext = null;

// ค่าเริ่มต้นคือเปิดเสียง จะปิดเมื่อผู้ใช้เคยเลือกปิดไว้เท่านั้น
let soundOn = true;
try {
  soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
} catch (error) {
  // อ่านไม่ได้ก็เปิดเสียงตามปกติ
}

// โน้ต 1 ตัว: ความถี่ (Hz) ยิ่งมากเสียงยิ่งสูง, start = เวลาที่เริ่ม, length = ความยาว (วินาที)
function playNote(context, frequency, start, length, volume, slideTo) {
  const oscillator = context.createOscillator(); // ตัวสร้างคลื่นเสียง
  const gain = context.createGain();             // ตัวคุมความดัง
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length);

  // ดังขึ้นเร็ว แล้วค่อย ๆ จางหาย เหมือนเสียงกระดิ่ง
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

// เสียง "ป๊อป" ตอนกดปุ่ม แล้วตามด้วยกระดิ่ง 3 โน้ตตอนดาวถึงก้นโหล
function scheduleCheer(context, now) {
  playNote(context, 420, now, 0.12, 0.2, 840);
  playNote(context, 1047, now + 0.7, 0.5, 0.12);  // โด
  playNote(context, 1319, now + 0.8, 0.5, 0.12);  // มี
  playNote(context, 1568, now + 0.9, 0.7, 0.12);  // ซอล
}

// ต้องเรียกตอนผู้ใช้กดปุ่ม เบราว์เซอร์จึงจะยอมให้เล่นเสียง
function playCheer() {
  if (!soundOn) return;
  try {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioClass) return;
    audioContext = audioContext || new AudioClass();
    if (audioContext.state !== 'running') audioContext.resume();
    scheduleCheer(audioContext, audioContext.currentTime);
  } catch (error) {
    // เล่นเสียงไม่ได้ก็ไม่เป็นไร แอปต้องทำงานต่อได้
  }
}

// สั่นเบา ๆ 30 มิลลิวินาที เฉพาะเครื่องที่รองรับ และเมื่อเปิดเสียงอยู่
function buzz() {
  if (soundOn && navigator.vibrate) navigator.vibrate(30);
}

// ---------- ปุ่มลำโพง เปิด/ปิดเสียง ----------
const soundButton = document.getElementById('sound-toggle');

function showSoundState() {
  soundButton.textContent = soundOn ? '🔊' : '🔇';
  soundButton.setAttribute('aria-pressed', String(soundOn));
  soundButton.title = soundOn ? 'ปิดเสียง' : 'เปิดเสียง';
}

soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  try {
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); // จำค่าที่เลือกไว้
  } catch (error) {
    // บันทึกไม่ได้ก็ยังเปิดปิดเสียงได้ในรอบนี้
  }
  if (!soundOn && audioContext) {
    audioContext.close(); // หยุดเสียงที่ตั้งเวลาไว้ทันที
    audioContext = null;
  }
  showSoundState();
});

showSoundState();
