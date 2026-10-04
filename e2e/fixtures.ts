// Playwright's `test` with every browser context silenced, so a run makes no sound.
import { expect, test as base } from "@playwright/test";

export { expect };

/** What the init script silenced in a page. */
export interface QuietCounts {
  /** Media elements played, each muted first. */
  clips: number;
  /** AudioContexts made, each routed through a gain of 0. */
  contexts: number;
  /** Utterances not spoken. */
  speech: number;
}

declare global {
  interface Window {
    __quiet?: QuietCounts;
    webkitAudioContext?: typeof AudioContext;
  }
}

// Runs in the page before the app, so it closes over nothing from Node. Idempotent.
function quietInit(): void {
  if (window.__quiet) return;
  const quiet: QuietCounts = { clips: 0, contexts: 0, speech: 0 };
  window.__quiet = quiet;

  // Clips still load, play and fire `ended`.
  // Kept to call with the element as `this`, which is the point.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const realPlay: (this: HTMLMediaElement) => Promise<void> = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function play() {
    this.muted = true;
    quiet.clips += 1;
    return realPlay.call(this);
  };

  // The plucks still render, into a gain of 0.
  const quieten = (Real: typeof AudioContext): typeof AudioContext =>
    class QuietAudioContext extends Real {
      constructor(options?: AudioContextOptions) {
        super(options);
        quiet.contexts += 1;
        const real = this.destination;
        const mute = this.createGain();
        mute.gain.value = 0;
        mute.connect(real);
        Object.defineProperty(this, "destination", { value: mute });
      }
    };
  window.AudioContext = quieten(window.AudioContext);
  if (window.webkitAudioContext) window.webkitAudioContext = quieten(window.webkitAudioContext);

  // Nothing is spoken, but whatever waits for `end` is released.
  if (typeof speechSynthesis !== "undefined") {
    speechSynthesis.speak = (utterance) => {
      quiet.speech += 1;
      setTimeout(() => utterance.dispatchEvent(new Event("end")), 0);
    };
  }
}

const patched = new WeakSet<object>();

export const test = base.extend<object, object>({
  // Every context comes from `browser.newContext`: the default `context` fixture, `newPage`
  // and the ones tests open themselves. Patching it once per worker covers them all.
  browser: [
    async ({ browser }, use) => {
      if (!patched.has(browser)) {
        const newContext = browser.newContext.bind(browser);
        browser.newContext = async (options) => {
          const context = await newContext(options);
          await context.addInitScript(quietInit);
          return context;
        };
        patched.add(browser);
      }
      await use(browser);
    },
    { scope: "worker" },
  ],
});
