import { BoxScene, createBoxSteps } from './box';
import { BearScene, createBearSteps } from './bear';
import { createLanternSteps, LanternScene } from './lantern';
import { createRadioSteps, RadioScene } from './radio';
import { createKitSteps, KitScene } from './kit';
import { RELICS } from './relics';
import type { Work } from './save';
import type { ItemScene, SceneDeps } from './stage';
import type { Step, Workshop } from './steps';
import { createTeapotSteps, TeapotScene } from './teapot';
import { createOrder, createTrinketSteps, TrinketScene } from './trinket';
import { createVaseSteps, VaseScene } from './vase';
import { createSecretSteps, createWatchSteps, SECRET_START, WatchScene } from './watch';

export interface Item {
  scene: ItemScene;
  steps: Step[];
  /** Stage number of the scene for the first step. */
  offset: number;
  /** Place on the collection shelf. */
  shelfId: string;
}

export function createItem(work: Work, deps: SceneDeps & Workshop): Item {
  const build = <S extends ItemScene>(scene: S, create: (g: Workshop & { scene: S }) => Step[], shelfId: string, offset = 0): Item => ({
    scene,
    steps: create({ ...deps, scene }),
    offset,
    shelfId,
  });
  switch (work.kind) {
    case 'watch': return build(new WatchScene(deps), createWatchSteps, 'watch');
    case 'box': return build(new BoxScene(deps), createBoxSteps, 'box');
    case 'lantern': return build(new LanternScene(deps), createLanternSteps, 'lantern');
    case 'secret': return build(new WatchScene(deps), createSecretSteps, 'watch', SECRET_START);
    case 'bear': return build(new BearScene(deps), createBearSteps, 'bear');
    case 'radio': return build(new RadioScene(deps), createRadioSteps, 'radio');
    case 'teapot': return build(new TeapotScene(deps), createTeapotSteps, 'teapot');
    case 'vase': return build(new VaseScene(deps), createVaseSteps, 'vase');
    case 'order': {
      const order = createOrder(work.seed, work.golden, work.size);
      return build(new TrinketScene(deps, order), createTrinketSteps, order.form);
    }
    default: return build(new KitScene(deps, RELICS[work.kind]), createKitSteps, work.kind);
  }
}
