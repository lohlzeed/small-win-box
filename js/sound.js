// เสียงชื่นชม สร้างสดด้วย Web Audio API ไม่ต้องใช้ไฟล์เสียง
const SOUND_KEY = 'smallWinBox.sound';
let audioContext = null;
let cheerEndsAt = 0;   // เวลาที่เสียงกระดิ่งจบ (มิลลิวินาที) ใช้กันเสียงพูดทับกระดิ่ง
let speechTimer = null;
let speechPrimed = false;
const CHEER_LENGTH = 1600;  // โน้ตสุดท้ายเริ่มที่ 0.9 วินาที ยาว 0.7 วินาที
const SPEECH_PAUSE = 500;   // เว้นจังหวะก่อนเริ่มพูด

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
  primeSpeech();
  try {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioClass) return;
    audioContext = audioContext || new AudioClass();
    if (audioContext.state !== 'running') audioContext.resume();
    scheduleCheer(audioContext, audioContext.currentTime);
    cheerEndsAt = Date.now() + CHEER_LENGTH;
  } catch (error) {
    // เล่นเสียงไม่ได้ก็ไม่เป็นไร แอปต้องทำงานต่อได้
  }
}

// ---------- เสียงพูดให้กำลังใจ (Web Speech API) ----------
function canSpeak() {
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

// iPhone/iPad ยอมให้พูดก็ต่อเมื่อเคยสั่งพูดตอนกดปุ่มมาก่อน จึงพูดข้อความว่างไว้หนึ่งครั้ง
function primeSpeech() {
  if (speechPrimed || !canSpeak()) return;
  try {
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
    speechPrimed = true;
  } catch (error) {
    // พูดไม่ได้ก็ไม่เป็นไร
  }
}

// ใช้เสียงภาษาไทยก่อน ถ้าไม่มีใช้เสียงหลักของเครื่อง
function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((voice) => voice.lang.toLowerCase().startsWith('th'))
    || voices.find((voice) => voice.default);
}

// หยุดทั้งเสียงที่กำลังพูด และเสียงที่รอพูดอยู่
function stopSpeaking() {
  clearTimeout(speechTimer);
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch (error) {
    // หยุดไม่ได้ก็ไม่เป็นไร
  }
}

function speakCheer(text) {
  stopSpeaking(); // กันเสียงพูดซ้อนกัน
  if (!soundOn || !canSpeak()) return;
  primeSpeech();
  // ถ้ากระดิ่งยังดังอยู่ รอให้จบก่อน
  const wait = Math.max(0, cheerEndsAt - Date.now()) + SPEECH_PAUSE;
  speechTimer = setTimeout(() => {
    try {
      const speech = new SpeechSynthesisUtterance(text);
      const voice = pickVoice();
      if (voice) {
        speech.voice = voice;
        speech.lang = voice.lang;
      }
      speech.rate = 0.93; // ช้าลงนิด ฟังนุ่มนวล
      speech.pitch = 1.03;
      window.speechSynthesis.speak(speech);
    } catch (error) {
      // พูดไม่ได้ก็ไม่เป็นไร แอปต้องทำงานต่อได้
    }
  }, wait);
}

// บางเบราว์เซอร์โหลดรายชื่อเสียงช้า ขอไว้ตั้งแต่เปิดแอป
if (canSpeak()) window.speechSynthesis.getVoices();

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
  if (!soundOn) {
    stopSpeaking();
    cheerEndsAt = 0;
    if (audioContext) {
      audioContext.close(); // หยุดเสียงที่ตั้งเวลาไว้ทันที
      audioContext = null;
    }
  }
  showSoundState();
});

showSoundState();
