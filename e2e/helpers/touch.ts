/**
 * Real multi-touch through CDP, so `touch-action`, implicit pointer capture and
 * the browser's own gestures all take part (synthetic DOM events skip them).
 */
import type { CDPSession, Page } from "@playwright/test";

export type Finger = { x: number; y: number };

export class Touch {
  private constructor(
    private page: Page,
    private session: CDPSession,
  ) {}

  static async on(page: Page): Promise<Touch> {
    return new Touch(page, await page.context().newCDPSession(page));
  }

  private async send(type: string, fingers: (Finger | null)[]) {
    // A finger keeps its place in the array as its id; `null` is not listed.
    const touchPoints = fingers.flatMap((finger, id) => (finger ? [{ ...finger, id }] : []));
    await this.session.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
  }

  down(...fingers: (Finger | null)[]) {
    return this.send("touchStart", fingers);
  }

  /** Move the listed fingers. Leaving one out does not lift it: see `lift`. */
  move(...fingers: (Finger | null)[]) {
    return this.send("touchMove", fingers);
  }

  /** Lift only the listed fingers; the others stay down. */
  lift(...fingers: (Finger | null)[]) {
    return this.send("touchEnd", fingers);
  }

  /** Lift every finger. */
  up() {
    return this.send("touchEnd", []);
  }

  cancel() {
    return this.send("touchCancel", []);
  }

  /** Move fingers in straight lines, `steps` moves `stepMs` apart. */
  async glide(from: Finger[], to: Finger[], { steps = 8, stepMs = 25 } = {}) {
    for (let i = 1; i <= steps; i++) {
      await this.page.waitForTimeout(stepMs);
      await this.move(
        ...from.map((finger, id) => ({
          x: finger.x + ((to[id].x - finger.x) * i) / steps,
          y: finger.y + ((to[id].y - finger.y) * i) / steps,
        })),
      );
    }
  }

  async tap(at: Finger) {
    await this.down(at);
    await this.page.waitForTimeout(30);
    await this.up();
  }

  async doubleTap(at: Finger) {
    await this.tap(at);
    await this.page.waitForTimeout(80);
    await this.tap(at);
  }

  async swipe(from: Finger, to: Finger, options?: { steps?: number; stepMs?: number }) {
    await this.down(from);
    await this.glide([from], [to], options);
    await this.up();
  }
}
