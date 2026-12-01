/**
 * Scene time. In the explorer it follows the real clock; in the reel player / exporter it is
 * set explicitly so every frame is reproducible.
 */
export const sceneClock = {
  manual: false,
  t: 0,
  set(t: number) {
    this.manual = true;
    this.t = t;
  },
  now(realElapsed: number) {
    return this.manual ? this.t : realElapsed;
  },
  reset() {
    this.manual = false;
    this.t = 0;
  },
};
