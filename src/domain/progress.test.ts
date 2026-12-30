import { describe, expect, it } from 'vitest';
import type { Goal } from './logs';
import type { Assessment, Exercise } from './program';
import { goalCard } from './progress';

const assessment = { key: 'pullups' } as Assessment;
const exercise = { id: 'pullups', metricType: 'REPS' } as Exercise;

describe('goalCard', () => {
  it('arma la meta cuando tiene target numérico', () => {
    const goal: Goal = { key: 'pullups', target: 10 };
    const c = goalCard(assessment, exercise, {}, goal);
    expect(c.goal).toEqual(goal);
  });

  it('ignora un doc {key} sin target como si no hubiera meta', () => {
    const huerfano = { key: 'pullups' } as Goal;
    const c = goalCard(assessment, exercise, {}, huerfano);
    expect(c.goal).toBeUndefined();
    expect(c.progress).toBeUndefined();
  });
});
