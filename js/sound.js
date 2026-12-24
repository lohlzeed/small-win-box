// เสียงชื่นชม สร้างสดด้วย Web Audio API ไม่ต้องใช้ไฟล์เสียง
const SOUND_KEY = 'smallWinBox.sound';
let audioContext = null;
let cheerEndsAt = 0;   // เวลาที่เสียงกระดิ่งจบ (มิลลิวินาที) ใช้กันเสียงพูดทับกระดิ่ง
let speechTimer = null;
let speechPrimed = false;
const CHEER_LENGTH = 1600;  // โน้ตสุดท้ายเริ่มที่ 0.9 วินาที ยาว 0.7 วินาที
const SPEECH_PAUSE = 500;   // เว้นจังหวะก่อนเริ่มพูด
const PHRASE_PAUSE = 280;   // พักหายใจระหว่างวรรค
const AUDIO_WAIT = 3000;    // รอไฟล์เสียงนานสุด ก่อนเปลี่ยนไปใช้เสียงของเบราว์เซอร์
let voiceSource = null;     // ไฟล์เสียงคำชมที่กำลังเล่น
let currentSpeech = null;   // เก็บอ้างอิงไว้ ไม่ให้ onend หายระหว่างพูด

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
function openAudioContext() {
  const AudioClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioClass) return null;
  audioContext = audioContext || new AudioClass();
  if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  return audioContext;
}

function playCheer() {
  if (!soundOn) return;
  primeSpeech();
  try {
    if (!openAudioContext()) return;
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

// คำในชื่อเสียงที่มักฟังเป็นธรรมชาติกว่า เรียงจากที่อยากได้ที่สุด
const BEST_VOICE_WORDS = ['natural', 'neural', 'premwadee', 'niwat', 'google', 'enhanced'];
const VOICE_WAIT = 1500; // รอรายชื่อเสียงนานสุด (มิลลิวินาที)
let voicesPromise = null;
let speechRequest = 0;   // เลขคำขอล่าสุด คำขอเก่าที่ถูกหยุดแล้วจะไม่พูด

// Chrome บางครั้งโหลดรายชื่อเสียงช้า ต้องรออีเวนต์ voiceschanged
function loadVoices() {
  const synth = window.speechSynthesis;
  if (synth.getVoices().length) return Promise.resolve(synth.getVoices());
  if (!voicesPromise) {
    voicesPromise = new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        if (synth.removeEventListener) synth.removeEventListener('voiceschanged', done);
        voicesPromise = null; // ถ้ายังว่าง ครั้งหน้าจะลองรอใหม่
        resolve(synth.getVoices());
      };
      const timer = setTimeout(done, VOICE_WAIT);
      if (synth.addEventListener) synth.addEventListener('voiceschanged', done);
    });
  }
  return voicesPromise;
}

// เลือกเสียงไทยที่ดีที่สุด
// localOnly: เฉพาะเสียงไทยในเครื่อง ไม่มีก็ไม่คืนค่าใด (ห้ามส่งข้อความออกนอกเครื่อง)
function pickBestThaiVoice(voices, localOnly) {
  // ตอนออฟไลน์ เสียงที่ต้องใช้เน็ตจะพูดไม่ออก จึงตัดออกด้วย
  const needLocal = localOnly || !navigator.onLine;
  const usable = needLocal ? voices.filter((voice) => voice.localService === true) : voices;
  const rank = (voice) => {
    const index = BEST_VOICE_WORDS.findIndex((word) => voice.name.toLowerCase().includes(word));
    return index === -1 ? BEST_VOICE_WORDS.length : index;
  };
  const thai = usable
    .filter((voice) => voice.lang.toLowerCase().startsWith('th'))
    .sort((a, b) => rank(a) - rank(b));
  if (thai[0] || localOnly) return thai[0];
  return usable.find((voice) => voice.default);
}

// หยุดทั้งไฟล์เสียง เสียงที่กำลังพูด และเสียงที่รอพูดอยู่
function stopSpeaking() {
  speechRequest += 1;
  clearTimeout(speechTimer);
  if (voiceSource) {
    try {
      voiceSource.stop();
    } catch (error) {
      // เล่นจบไปแล้ว
    }
    voiceSource = null;
  }
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch (error) {
    // หยุดไม่ได้ก็ไม่เป็นไร
  }
}

// แบ่งข้อความเป็นวรรคตามช่องว่างและเครื่องหมายวรรคตอน วรรคสั้นมากจะรวมกับวรรคก่อนหน้า
function splitPhrases(text) {
  const parts = text
    .replace(/\s+ๆ/g, 'ๆ') // ไม้ยมกต้องติดกับคำหน้า
    .split(/(?:\s|[!?…;]|[.,](?!\d))+/)
    .filter(Boolean);
  return parts.reduce((phrases, part) => {
    const last = phrases.length - 1;
    if (last >= 0 && (part.length < 6 || phrases[last].length < 6)) phrases[last] += ` ${part}`;
    else phrases.push(part);
    return phrases;
  }, []);
}

// จังหวะแต่ละวรรค: เปิดสดใสนิด กลางนุ่ม ท้ายช้าลงและเสียงอ่อนลง
function phraseStyle(index, total) {
  if (total > 1 && index === 0) return { rate: 0.92, pitch: 1.05 };
  if (total > 1 && index === total - 1) return { rate: 0.88, pitch: 1.02 };
  return { rate: 0.9, pitch: 1.03 };
}

// พูดด้วยเสียงของเบราว์เซอร์ทีละวรรค
async function speakPhrases(text, localOnly, request) {
  if (!canSpeak()) return;
  try {
    const voices = await loadVoices();
    if (request !== speechRequest) return; // ถูกหยุดหรือมีข้อความใหม่ระหว่างรอ
    const voice = pickBestThaiVoice(voices, localOnly);
    if (localOnly && !voice) return;
    const phrases = splitPhrases(text);
    const sayNext = (index) => {
      if (request !== speechRequest || index >= phrases.length) return;
      const speech = new SpeechSynthesisUtterance(phrases[index]);
      if (voice) {
        speech.voice = voice;
        speech.lang = voice.lang;
      }
      Object.assign(speech, phraseStyle(index, phrases.length));
      speech.onend = () => {
        if (request !== speechRequest) return;
        speechTimer = setTimeout(() => sayNext(index + 1), PHRASE_PAUSE);
      };
      currentSpeech = speech;
      window.speechSynthesis.speak(speech);
    };
    window.speechSynthesis.cancel();
    sayNext(0);
  } catch (error) {
    // พูดไม่ได้ก็ไม่เป็นไร แอปต้องทำงานต่อได้
  }
}

// อ่านข้อความที่ผู้ใช้เขียนเอง: ใช้เสียงไทยในเครื่องเท่านั้น
function speakText(text) {
  stopSpeaking(); // กันเสียงพูดซ้อนกัน
  if (!soundOn || !canSpeak()) return;
  primeSpeech();
  const request = speechRequest;
  speechTimer = setTimeout(() => speakPhrases(text, true, request), 100);
}

// โหลดและถอดรหัสไฟล์เสียง
async function loadCheerAudio(context, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUDIO_WAIT);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`โหลดเสียงไม่ได้ ${response.status}`);
    return await context.decodeAudioData(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

// พูดคำชมหลังกระดิ่งจบ: เล่นไฟล์ MP3 ถ้าเล่นไม่ได้ค่อยใช้เสียงของเบราว์เซอร์
// เล่นผ่าน AudioContext ที่เปิดไว้ตอนกดปุ่มแล้ว มือถือจึงไม่บล็อก
async function speakCheer(message) {
  stopSpeaking();
  if (!soundOn) return;
  const request = speechRequest;
  const startAt = Math.max(Date.now(), cheerEndsAt + SPEECH_PAUSE);
  const later = (action) => {
    speechTimer = setTimeout(action, Math.max(0, startAt - Date.now()));
  };
  primeSpeech();
  try {
    // เปิดระบบเสียงทันทีขณะกดปุ่ม (กรณีไม่มีกระดิ่งมาก่อน) แล้วรอให้พร้อมไม่เกินครึ่งวินาที
    const context = openAudioContext();
    if (context && context.state !== 'running') {
      await Promise.race([context.resume(), new Promise((resolve) => setTimeout(resolve, 500))]);
      if (request !== speechRequest) return;
    }
    const url = CHEER_AUDIO[message];
    if (!context || context.state !== 'running' || !url) throw new Error('ไม่มีไฟล์เสียงให้เล่น');
    const buffer = await loadCheerAudio(context, url);
    if (request !== speechRequest) return;
    later(() => {
      voiceSource = context.createBufferSource();
      voiceSource.buffer = buffer;
      voiceSource.connect(context.destination);
      voiceSource.start();
    });
  } catch (error) {
    if (request !== speechRequest) return;
    later(() => speakPhrases(message, false, request));
  }
}

// เริ่มโหลดรายชื่อเสียงตั้งแต่เปิดแอป
if (canSpeak()) loadVoices();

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
