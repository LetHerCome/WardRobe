import { Platform } from 'react-native';
import { FadeIn, FadeInDown, ReduceMotion, useReducedMotion, withDelay, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';

import { spring } from './theme';

const soft = spring(0.6, 0.06);
const pop = spring(0.45, 0.28);
/** Whoever turned movement off in the phone's settings sees things fade in where they are. Read once: despite its name it is not a hook. */
const still = useReducedMotion();

/** Things showing up in place. Without movement too: a single frame could come before the view and leave it invisible. */
export const fade = (duration = 300, wait = 0) => FadeIn.delay(wait).duration(duration).reduceMotion(ReduceMotion.Never);

/** Things coming down into place in a set time. */
export const drop = (duration: number) => (still ? fade(duration) : FadeInDown.duration(duration));

/** Things coming up into place, one just after the other. */
export const rise = (order = 0, wait = 0) =>
  still ? fade(200) : FadeInDown.delay(wait + order * 42).springify().mass(soft.mass).stiffness(soft.stiffness).damping(soft.damping);

/** One small thing appearing where something just changed. */
export const appear = (wait = 0) => {
  if (still) return fade(200, wait);
  if (Platform.OS === 'web') return ZoomIn.delay(wait).springify().mass(pop.mass).stiffness(pop.stiffness).damping(pop.damping);
  // Reanimated 4.7 now and then leaves what comes in with ZoomIn invisible on Android (fixed in 4.8): it hides it at first,
  // and only an animation that has an opacity of its own is sure to bring it back.
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: 0 }] },
      animations: {
        opacity: withDelay(wait, withTiming(1, { duration: 120 })),
        transform: [{ scale: withDelay(wait, withSpring(1, pop)) }],
      },
    };
  };
};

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
