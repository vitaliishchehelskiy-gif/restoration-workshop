import type { Blueprint } from './kit';
import { camera, safe, telephone, telescope, typewriter } from './relics-devices';
import { accordion, carousel, cuckoo, gramophone, violin } from './relics-music';
import { horse, robot, ship, train, umbrella } from './relics-toys';
import { crown, globe, samovar, scales, stained } from './relics-treasures';
import type { RelicId } from './save';

/** The long, hard items of the third chapter. */
export const RELICS: Record<RelicId, Blueprint> = {
  gramophone, camera, horse, globe, robot, violin, telescope, train, crown, typewriter,
  cuckoo, umbrella, telephone, stained, accordion, samovar, ship, scales, safe, carousel,
};
