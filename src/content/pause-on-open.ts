/**
 * Pause the main YouTube video when a video page is opened.
 *
 * YouTube starts playback asynchronously after page load and SPA navigation,
 * so pausing once is not enough: play events keep being intercepted until the
 * user interacts (click or key press) or the window elapses. After that the
 * user's own playback request is left alone.
 *
 * A freshly starting video is paused on its first presented frame rather than
 * synchronously inside the `play` event. Pausing before YouTube's player has
 * finished starting it leaves the player without a usable player response /
 * caption tracks, which makes caption loading fail with "player not ready".
 */

const PLAYER_VIDEO_SELECTOR = "#movie_player video";
const AUTO_PAUSE_WINDOW_MS = 30000;
const FALLBACK_PAUSE_DELAY_MS = 100;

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
    let cancelPendingPause: (() => void) | null = null;

    const cancelScheduledPause = () => {
      cancelPendingPause?.();
      cancelPendingPause = null;
    };

    const pauseVideo = (video: HTMLVideoElement) => {
      if (!video.paused) video.pause();
    };

    // Let the first frame render so YouTube finishes initializing the player
    // (including its player response and caption tracks) before we pause.
    const schedulePauseAfterFirstFrame = (video: HTMLVideoElement) => {
      if (cancelPendingPause) return;
      if (typeof video.requestVideoFrameCallback === "function") {
        let handle: number | null = null;
        const cancel = () => {
          if (handle !== null) {
            video.cancelVideoFrameCallback?.(handle);
            handle = null;
          }
        };
        handle = video.requestVideoFrameCallback(() => {
          handle = null;
          if (cancelPendingPause === cancel) cancelPendingPause = null;
          pauseVideo(video);
        });
        cancelPendingPause = cancel;
        return;
      }
      const timeout = setTimeout(() => {
        cancelPendingPause = null;
        pauseVideo(video);
      }, FALLBACK_PAUSE_DELAY_MS);
      cancelPendingPause = () => clearTimeout(timeout);
    };

    const cleanup = () => {
      doc.removeEventListener("play", onPlay, true);
      doc.removeEventListener("playing", onPlay, true);
      doc.removeEventListener("pointerdown", onUserGesture, true);
      doc.removeEventListener("keydown", onUserGesture, true);
      cancelScheduledPause();
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (this.cleanup === cleanup) this.cleanup = null;
    };

    const onPlay = (event: Event) => {
      const target = event.target;
      if (!isMainPlayerVideo(target)) return;
      const video = target;
      if (video.paused) return;
      // Play events can fire before the first frame is presented (including
      // resumed/timestamped starts), so always wait for the frame here.
      schedulePauseAfterFirstFrame(video);
    };

    const onUserGesture = () => cleanup();

    const existing = doc.querySelector<HTMLVideoElement>(PLAYER_VIDEO_SELECTOR);
    if (existing && !existing.paused) {
      if (existing.currentTime > 0) {
        // Already playing before this controller was armed: player is ready.
        pauseVideo(existing);
      } else {
        schedulePauseAfterFirstFrame(existing);
      }
    }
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
