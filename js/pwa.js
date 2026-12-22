// ลงทะเบียน Service Worker เพื่อให้ติดตั้งเป็นแอปและใช้ออฟไลน์ได้
// ใช้ได้เมื่อเปิดผ่านเว็บ (https หรือ localhost) เท่านั้น ถ้าดับเบิลคลิกเปิดไฟล์จะข้ามไป
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch((error) => {
      console.warn('ใช้งานออฟไลน์ไม่ได้:', error.message);
    });
  });
}
