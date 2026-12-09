import { describe, expect, it } from 'vitest';
import {
  ADVERT_DURATION_SEC,
  getAdvertDimensions,
  renderAdvertFrame,
} from '../src/utils/advertRenderer';

function createMockCtx(): CanvasRenderingContext2D {
  const noop = () => undefined;
  return {
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    measureText: (txt: string) => ({ width: txt.length * 10 }) as TextMetrics,
    createRadialGradient: () => ({ addColorStop: noop }) as unknown as CanvasGradient,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '16px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
  } as unknown as CanvasRenderingContext2D;
}

describe('advertRenderer', () => {
  it('renders every timestamp cleanly across 0..18s in both 9:16 and 16:9 without crashing', () => {
    const ctx = createMockCtx();
    for (const aspect of ['9:16', '16:9'] as const) {
      const dims = getAdvertDimensions(aspect, 'fast-720p');
      for (let t = 0; t <= ADVERT_DURATION_SEC + 0.01; t += 0.1) {
        expect(() => renderAdvertFrame(ctx, dims.width, dims.height, t)).not.toThrow();
      }
    }
  });
});
