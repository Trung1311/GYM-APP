let audio: AudioContext | undefined;

/** Trình duyệt chỉ cho phát tiếng sau khi người dùng bấm, nên gọi hàm này lúc bấm xong set. */
export function unlockSound() {
  try {
    if (!audio || audio.state === 'closed') audio = new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => {});
  } catch {
    // Không có âm thanh thì vẫn còn đồng hồ trên màn hình.
  }
}

/**
 * iPhone ngắt âm thanh khi khóa máy, có cuộc gọi hoặc chuyển app, và chỉ mở lại chắc chắn khi người dùng chạm màn hình.
 * Gọi lúc đang nghỉ để chuông hết giờ luôn sẵn sàng. Trả về hàm dọn dẹp.
 */
export function keepSoundReady(): () => void {
  const onVisible = () => {
    if (document.visibilityState === 'visible' && audio && audio.state !== 'running') unlockSound();
  };
  document.addEventListener('touchend', unlockSound, { passive: true });
  document.addEventListener('click', unlockSound);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    document.removeEventListener('touchend', unlockSound);
    document.removeEventListener('click', unlockSound);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

function vibrate(pattern: number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Một số trình duyệt (iOS Safari) không hỗ trợ rung.
  }
}

function playTones(tones: { freq: number; delay: number; duration: number; gain?: number }[]) {
  if (!audio) return;
  const run = () => {
    if (!audio) return;
    for (const t of tones) {
      const osc = audio.createOscillator();
      const g = audio.createGain();
      const start = audio.currentTime + t.delay;
      const gain = t.gain ?? 0.15;
      osc.frequency.value = t.freq;
      g.gain.setValueAtTime(gain, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + t.duration);
      osc.connect(g).connect(audio.destination);
      osc.start(start);
      osc.stop(start + t.duration + 0.02);
    }
  };
  if (audio.state === 'running') return run();
  // Ngoài 'suspended', iOS còn có trạng thái 'interrupted'. Mở lại quá muộn thì bỏ, tránh chuông cũ kêu bất ngờ.
  const askedAt = Date.now();
  void audio.resume().then(() => { if (Date.now() - askedAt < 2000) run(); }).catch(() => {});
}

export function beep() {
  vibrate([200, 100, 200]);
  playTones([
    { freq: 880, delay: 0, duration: 0.15 },
    { freq: 880, delay: 0.25, duration: 0.15 },
  ]);
}

/** Chuông báo hết giờ nghỉ: 3 hồi chuông đôi rõ ràng kèm rung dài. */
export function alarmRing() {
  vibrate([300, 120, 300, 120, 400]);
  playTones([
    { freq: 880, delay: 0, duration: 0.22, gain: 0.28 },
    { freq: 1174.66, delay: 0.14, duration: 0.22, gain: 0.28 },
    { freq: 880, delay: 0.5, duration: 0.22, gain: 0.28 },
    { freq: 1174.66, delay: 0.64, duration: 0.22, gain: 0.28 },
    { freq: 880, delay: 1.0, duration: 0.22, gain: 0.28 },
    { freq: 1174.66, delay: 1.14, duration: 0.22, gain: 0.28 },
  ]);
}

export function warnBeep() {
  vibrate([120, 60, 120]);
  playTones([
    { freq: 440, delay: 0, duration: 0.12 },
    { freq: 340, delay: 0.16, duration: 0.18 },
  ]);
}

export function prChime() {
  vibrate([80, 50, 120]);
  playTones([
    { freq: 523.25, delay: 0, duration: 0.12, gain: 0.16 },
    { freq: 659.25, delay: 0.12, duration: 0.12, gain: 0.16 },
    { freq: 783.99, delay: 0.24, duration: 0.24, gain: 0.18 },
  ]);
}
