import { afterEach, describe, expect, it, vi } from "vitest";
import { PauseOnOpenController } from "./pause-on-open";

class FakeVideo {
  tagName = "VIDEO";
  paused = false;
  pauseCalls = 0;
  matches(selector: string): boolean {
    return selector === "#movie_player video";
  }
  pause(): void {
    this.paused = true;
    this.pauseCalls += 1;
  }
}

class FakeDocument {
  readonly listeners = new Map<string, Set<EventListener>>();
  constructor(readonly video: FakeVideo | null) {}
  querySelector(selector: string): unknown {
    return selector === "#movie_player video" ? this.video : null;
  }
  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }
  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }
  dispatch(type: string, target: unknown): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener({ target } as unknown as Event);
    }
  }
}

function createController(video: FakeVideo | null): {
  controller: PauseOnOpenController;
  doc: FakeDocument;
} {
  const doc = new FakeDocument(video);
  const controller = new PauseOnOpenController({
    doc: doc as unknown as Document,
    timeoutMs: 30000,
  });
  return { controller, doc };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("PauseOnOpenController", () => {
  it("does nothing when disabled", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.arm();
    expect(video.pauseCalls).toBe(0);
    doc.dispatch("play", video);
    expect(video.pauseCalls).toBe(0);
  });

  it("pauses a video that is already playing and blocks later autoplay starts", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    expect(video.paused).toBe(true);
    expect(video.pauseCalls).toBe(1);

    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(true);
    expect(video.pauseCalls).toBe(2);
  });

  it("allows playback after a user click", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("pointerdown", {});
    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
    expect(video.pauseCalls).toBe(1);
  });

  it("allows playback after a user key press", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("keydown", {});
    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
  });

  it("ignores play events from videos outside the main player", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    const preview = {
      tagName: "VIDEO",
      paused: false,
      matches: () => false,
      pause: vi.fn(),
    };
    doc.dispatch("play", preview);
    expect(preview.pause).not.toHaveBeenCalled();
  });

  it("stops intercepting after the timeout window", () => {
    vi.useFakeTimers();
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    vi.advanceTimersByTime(30000);
    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
  });

  it("disarms on navigation away or when disabled", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("keydown", {});
    controller.disarm();
    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);

    controller.setEnabled(true);
    controller.arm();
    controller.setEnabled(false);
    video.paused = false;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
  });
});
