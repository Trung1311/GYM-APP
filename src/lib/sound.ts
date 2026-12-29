let audio: AudioContext | undefined;

/** Trình duyệt chỉ cho phát tiếng sau khi người dùng bấm, nên gọi hàm này lúc bấm xong set. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Không có âm thanh thì vẫn còn đồng hồ trên màn hình.
  }
}

export function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (const delay of [0, 0.25]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + delay);
    osc.stop(audio.currentTime + delay + 0.15);
  }
}
