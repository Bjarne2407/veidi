/**
 * Says the word aloud, but only if the phone has an on-device Estonian voice. Never throws.
 * Remote voices (Edge's "Online (Natural)" ones) send the phrase and the visitor's IP to a
 * third party, so they are skipped: decision L6, nothing leaves the device.
 */
export function speakEstonian(text: string): void {
  try {
    if (typeof speechSynthesis === "undefined") return;
    const voice = speechSynthesis
      .getVoices()
      .find((v) => v.localService && v.lang.toLowerCase().startsWith("et"));
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  } catch (error) {
    // Speech is a bonus; a browser that refuses it is fine, so log and go on.
    console.warn("Speech unavailable", error);
  }
}
