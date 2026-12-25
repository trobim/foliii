import { describe, expect, it } from 'vitest';
import { glisser } from './tactile';

describe('le pouce droit', () => {
  it('glisse de TIR vers SAUT sans arrêter de tirer, puis revient', () => {
    expect(glisser(['tir'], 'saut')).toEqual(['tir', 'saut']);
    expect(glisser(['tir', 'saut'], 'saut')).toEqual(['tir', 'saut']);
    expect(glisser(['tir', 'saut'], 'tir')).toEqual(['tir']);
    expect(glisser(['saut'], 'solo')).toEqual(['solo']);
  });
});
