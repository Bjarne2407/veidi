import { afterEach, describe, expect, it, vi } from "vitest";

import { speakEstonian } from "./speak-estonian";

const speak = vi.fn();

class FakeUtterance {
  voice: unknown;
  lang = "";
  constructor(readonly text: string) {}
}

function stubVoices(voices: { lang: string; localService: boolean }[]) {
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", { getVoices: () => voices, cancel: vi.fn(), speak });
}

afterEach(() => {
  vi.unstubAllGlobals();
  speak.mockReset();
});

describe("speakEstonian", () => {
  it("speaks with an on-device Estonian voice", () => {
    stubVoices([{ lang: "et-EE", localService: true }]);
    speakEstonian("Aitäh!");
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0]?.[0]).toMatchObject({ text: "Aitäh!", lang: "et-EE" });
  });

  it("stays silent when the only Estonian voice is remote, so nothing leaves the device", () => {
    stubVoices([
      { lang: "en-GB", localService: true },
      { lang: "et-EE", localService: false },
    ]);
    speakEstonian("Aitäh!");
    expect(speak).not.toHaveBeenCalled();
  });

  it("prefers the local voice when a remote one is listed first", () => {
    stubVoices([
      { lang: "et-EE", localService: false },
      { lang: "et-EE", localService: true },
    ]);
    speakEstonian("Aitäh!");
    expect(speak).toHaveBeenCalledTimes(1);
    expect((speak.mock.calls[0]?.[0] as FakeUtterance).voice).toMatchObject({
      localService: true,
    });
  });

  it("stays silent when there is no Estonian voice", () => {
    stubVoices([{ lang: "en-GB", localService: true }]);
    speakEstonian("Aitäh!");
    expect(speak).not.toHaveBeenCalled();
  });
});
