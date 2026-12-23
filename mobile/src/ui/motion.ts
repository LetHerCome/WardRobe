import { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { spring } from './theme';

const soft = spring(0.6, 0.06);
const pop = spring(0.45, 0.28);

/** Things coming up into place, one just after the other. */
export const rise = (order = 0, wait = 0) => FadeInDown.delay(wait + order * 42).springify().mass(soft.mass).stiffness(soft.stiffness).damping(soft.damping);

/** One small thing appearing where something just changed. */
export const appear = (wait = 0) => ZoomIn.delay(wait).springify().mass(pop.mass).stiffness(pop.stiffness).damping(pop.damping);

/** What a scroll view does when pulled past its end: it follows less and less. */
export const rubber = (x: number, room: number) => {
  'worklet';
  return (1 - 1 / ((Math.abs(x) * 0.55) / room + 1)) * room * Math.sign(x);
};

/** Where a throw would end up on its own. */
export const thrown = (velocity: number) => {
  'worklet';
  return velocity * 0.16;
};
