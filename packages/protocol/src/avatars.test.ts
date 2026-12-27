import { describe, expect, it } from 'vitest';
import { avatarDe, AvatarLuSchema, avatarParDefaut, AVATARS, avatarsDuStyle } from './index';

const ID = '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f';

describe('les avatars', () => {
  it('48 avatars, 16 par style', () => {
    expect(new Set(AVATARS).size).toBe(48);
    expect(avatarsDuStyle('dessin')).toHaveLength(16);
  });

  it('sans choix : toujours le même avatar pour le même joueur, en feutrine', () => {
    expect(avatarDe({ id: ID })).toBe(avatarParDefaut(ID));
    expect(avatarParDefaut(ID)).toMatch(/^feutrine-/);
    expect(avatarDe({ id: ID, avatar: 'dessin-rock' })).toBe('dessin-rock');
  });

  it('un avatar que cette page ne connaît pas encore ne casse rien', () => {
    expect(AvatarLuSchema.parse('futur-robot')).toBe('feutrine-popcorn');
  });
});
