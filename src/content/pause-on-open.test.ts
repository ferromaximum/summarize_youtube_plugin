import { afterEach, describe, expect, it, vi } from "vitest";
import { PauseOnOpenController } from "./pause-on-open";

class FakeVideo {
  tagName = "VIDEO";
  paused = false;
  currentTime = 0;
  pauseCalls = 0;
  private frameCallbacks = new Map<number, () => void>();
  private nextHandle = 1;
  matches(selector: string): boolean {
    return selector === "#movie_player video";
  }
  pause(): void {
    this.paused = true;
    this.pauseCalls += 1;
  }
  requestVideoFrameCallback(callback: () => void): number {
    const handle = this.nextHandle++;
    this.frameCallbacks.set(handle, callback);
    return handle;
  }
  cancelVideoFrameCallback(handle: number): void {
    this.frameCallbacks.delete(handle);
  }
  presentFrame(): void {
    const callbacks = [...this.frameCallbacks.values()];
    this.frameCallbacks.clear();
    for (const callback of callbacks) callback();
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
    video.presentFrame();
    expect(video.pauseCalls).toBe(0);
  });

  it("pauses an already-playing video immediately", () => {
    const video = new FakeVideo();
    video.currentTime = 5;
    const { controller } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    expect(video.paused).toBe(true);
    expect(video.pauseCalls).toBe(1);
  });

  it("waits for the first frame before pausing a newly starting video", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
    expect(video.pauseCalls).toBe(0);

    video.presentFrame();
    expect(video.paused).toBe(true);
    expect(video.pauseCalls).toBe(1);
  });

  it("still waits for a frame when playback starts at a non-zero timestamp", () => {
    const video = new FakeVideo();
    video.paused = true;
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    video.paused = false;
    video.currentTime = 42;
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
    video.presentFrame();
    expect(video.paused).toBe(true);
  });

  it("blocks later autoplay attempts after pausing", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("play", video);
    video.presentFrame();
    expect(video.pauseCalls).toBe(1);

    video.paused = false;
    doc.dispatch("play", video);
    video.presentFrame();
    expect(video.paused).toBe(true);
    expect(video.pauseCalls).toBe(2);
  });

  it("allows playback after a user click and cancels a pending pause", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("play", video);
    doc.dispatch("pointerdown", {});
    video.presentFrame();
    expect(video.paused).toBe(false);
    expect(video.pauseCalls).toBe(0);
  });

  it("allows playback after a user key press", () => {
    const video = new FakeVideo();
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("keydown", {});
    video.paused = false;
    doc.dispatch("play", video);
    video.presentFrame();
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

  it("falls back to a timer when requestVideoFrameCallback is unavailable", () => {
    vi.useFakeTimers();
    const video = new FakeVideo();
    Object.defineProperty(video, "requestVideoFrameCallback", { value: undefined });
    const { controller, doc } = createController(video);
    controller.setEnabled(true);
    controller.arm();
    doc.dispatch("play", video);
    expect(video.paused).toBe(false);
    vi.advanceTimersByTime(100);
    expect(video.paused).toBe(true);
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
    video.presentFrame();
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
    video.presentFrame();
    expect(video.paused).toBe(false);

    controller.setEnabled(true);
    controller.arm();
    controller.setEnabled(false);
    video.paused = false;
    doc.dispatch("play", video);
    video.presentFrame();
    expect(video.paused).toBe(false);
  });
});
