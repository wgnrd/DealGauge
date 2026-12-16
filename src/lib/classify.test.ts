import { describe, expect, it } from 'vitest';
import { classifyFromTitle } from './classify';

describe('classifyFromTitle', () => {
  it.each([
    ['Mercedes-Benz C 200 Avantgarde', 'mercedes-benz', 'c', null],
    ['Mercedes C 180', 'mercedes-benz', 'c', null],
    ['Land Rover Range Rover Sport', 'land-rover', 'range', null],
    ['Alfa Romeo Giulia', 'alfa-romeo', 'giulia', null],
    ['Rolls-Royce Ghost', 'rolls-royce', 'ghost', null],
    ['VW Golf 2.0 TDI', 'vw', 'golf', null],
    ['Skoda Octavia RS', 'skoda', 'octavia', 'rs'],
    ['Skoda Octavia Combi', 'skoda', 'octavia', 'standard'],
  ])('%s', (title, brand, model, trim) => {
    expect(classifyFromTitle(title)).toEqual({ brand, model, trim });
  });

  it('returns nulls for a missing title', () => {
    expect(classifyFromTitle(null)).toEqual({ brand: null, model: null, trim: null });
  });
});
