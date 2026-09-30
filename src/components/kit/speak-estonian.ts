/** Says the word aloud, but only if the phone has an Estonian voice. Never throws. */
export function speakEstonian(text: string): void {
  try {
    if (typeof speechSynthesis === "undefined") return;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("et"));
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
