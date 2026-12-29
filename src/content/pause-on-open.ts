/**
 * Pause the main YouTube video when a video page is opened.
 *
 * YouTube starts playback asynchronously after page load and SPA navigation,
 * so pausing once is not enough: play events keep being intercepted until the
 * user interacts (click or key press) or the window elapses. After that the
 * user's own playback request is left alone.
 */

const PLAYER_VIDEO_SELECTOR = "#movie_player video";
const AUTO_PAUSE_WINDOW_MS = 30000;

interface PauseOnOpenOptions {
  doc?: Document;
  timeoutMs?: number;
}

function isMainPlayerVideo(target: EventTarget | null): target is HTMLVideoElement {
  if (!target || typeof target !== "object") return false;
  const candidate = target as Partial<HTMLVideoElement>;
  return candidate.tagName === "VIDEO" &&
    typeof candidate.matches === "function" &&
    candidate.matches(PLAYER_VIDEO_SELECTOR) &&
    typeof candidate.pause === "function";
}

export class PauseOnOpenController {
  private enabled = false;
  private cleanup: (() => void) | null = null;
  private readonly doc: Document;
  private readonly timeoutMs: number;

  constructor(options: PauseOnOpenOptions = {}) {
    this.doc = options.doc ?? document;
    this.timeoutMs = options.timeoutMs ?? AUTO_PAUSE_WINDOW_MS;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.disarm();
  }

  /** Arm for a newly opened video page. */
  arm(): void {
    this.disarm();
    if (!this.enabled) return;

    const doc = this.doc;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      doc.removeEventListener("play", onPlay, true);
      doc.removeEventListener("playing", onPlay, true);
      doc.removeEventListener("pointerdown", onUserGesture, true);
      doc.removeEventListener("keydown", onUserGesture, true);
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (this.cleanup === cleanup) this.cleanup = null;
    };

    const pauseMainVideo = () => {
      const video = doc.querySelector<HTMLVideoElement>(PLAYER_VIDEO_SELECTOR);
      if (video && !video.paused) video.pause();
    };

    const onPlay = (event: Event) => {
      const target = event.target;
      if (!isMainPlayerVideo(target)) return;
      if (!target.paused) target.pause();
    };

    const onUserGesture = () => cleanup();

    pauseMainVideo();
    doc.addEventListener("play", onPlay, true);
    doc.addEventListener("playing", onPlay, true);
    doc.addEventListener("pointerdown", onUserGesture, true);
    doc.addEventListener("keydown", onUserGesture, true);
    timer = setTimeout(cleanup, this.timeoutMs);
    this.cleanup = cleanup;
  }

  disarm(): void {
    this.cleanup?.();
  }

  destroy(): void {
    this.disarm();
    this.enabled = false;
  }
}
