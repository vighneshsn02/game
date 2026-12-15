/**
 * One-Euro Filter for low-latency smoothing of noisy webcam landmarks.
 * Smooths out high-frequency jitter when still, while remaining responsive on fast movement.
 */
class LowPassFilter {
  constructor(alpha, initval = 0) {
    this.y = initval;
    this.s = initval;
    this.initialized = false;
    this.setAlpha(alpha);
  }

  setAlpha(alpha) {
    this.alpha = Math.max(0.0001, Math.min(1.0, alpha));
  }

  filter(value, alpha) {
    if (alpha !== undefined) this.setAlpha(alpha);
    let result;
    if (this.initialized) {
      result = this.alpha * value + (1.0 - this.alpha) * this.s;
    } else {
      result = value;
      this.initialized = true;
    }
    this.y = value;
    this.s = result;
    return result;
  }

  lastValue() {
    return this.y;
  }
}

export class OneEuroFilter {
  constructor(freq = 30, minCutoff = 1.2, beta = 0.08, dCutoff = 1.0) {
    this.freq = freq;
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = new LowPassFilter(this._alpha(minCutoff));
    this.dx = new LowPassFilter(this._alpha(dCutoff));
    this.lastTime = null;
  }

  _alpha(cutoff) {
    const te = 1.0 / this.freq;
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / te);
  }

  filter(value, timestampMs = null) {
    if (this.lastTime !== null && timestampMs !== null && timestampMs > this.lastTime) {
      const dt = (timestampMs - this.lastTime) / 1000;
      if (dt > 0.001) {
        this.freq = 1.0 / dt;
      }
    }
    this.lastTime = timestampMs;

    const dValue = this.x.initialized ? (value - this.x.lastValue()) * this.freq : 0.0;
    const edValue = this.dx.filter(dValue, this._alpha(this.dCutoff));
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.x.filter(value, this._alpha(cutoff));
  }

  reset() {
    this.x.initialized = false;
    this.dx.initialized = false;
    this.lastTime = null;
  }
}

export class OneEuroFilter2D {
  constructor(freq = 30, minCutoff = 1.4, beta = 0.12, dCutoff = 1.0) {
    this.fx = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
  }

  filter(x, y, timestampMs = null) {
    return {
      x: this.fx.filter(x, timestampMs),
      y: this.fy.filter(y, timestampMs),
    };
  }

  reset() {
    this.fx.reset();
    this.fy.reset();
  }
}
