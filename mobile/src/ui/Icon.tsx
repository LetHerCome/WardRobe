import Svg, { Circle, Path, Rect } from 'react-native-svg';

const P = {
  hanger: ['M12 8.6V7.4a2.2 2.2 0 1 0-2.2-2.2', 'M12 8.6 3.4 15.2c-1 .8-.5 2.3.8 2.3h15.6c1.3 0 1.8-1.5.8-2.3Z'],
  closet: ['M5 3h14v17H5z', 'M12 3v17', 'M9.6 11v2M14.4 11v2', 'M7 20v1.5M17 20v1.5'],
  looks: ['M12 20s-7.6-4.5-7.6-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.6 2.6C19.6 15.5 12 20 12 20Z'],
  me: ['M4.6 20.5c.6-3.8 3.6-6 7.4-6s6.8 2.2 7.4 6'],
  shuffle: ['M3 7h3.2c5.4 0 5.6 10 11 10H21', 'M3 17h3.2c1.7 0 2.9-1 3.8-2.3', 'M14 9.3C14.9 8 16 7 17.2 7H21', 'm18.3 4.2 2.7 2.8-2.7 2.8', 'm18.3 14.2 2.7 2.8-2.7 2.8'],
  video: ['M3.5 6.5h11v11h-11z', 'm14.5 11 6-3.5v9l-6-3.5'],
  plus: ['M12 4.5v15M4.5 12h15'],
  close: ['m6 6 12 12M18 6 6 18'],
  back: ['m14.5 5-7 7 7 7'],
  next: ['m9.5 5 7 7-7 7'],
  check: ['m5 12.6 4.6 4.6L19.2 7.2'],
  lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  camera: ['M3.5 7.5h4l1.6-2.5h5.8l1.6 2.5h4v11.5h-17z'],
  photos: ['M4 5h16v14H4z', 'm4 16 4.6-4.6 4 4 2.6-2.6L20 17.4'],
  trash: ['M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13'],
  share: ['M12 14.5V3.5M8 7l4-3.8L16 7', 'M6 11H4.5v9.5h15V11H18'],
  download: ['M12 3.5v11M8 11l4 3.8 4-3.8', 'M4.5 16.5v4h15v-4'],
  play: ['M7.5 4.5v15l12-7.5Z'],
  pause: ['M8 5v14M16 5v14'],
  outline: ['M6 8.5C8 3.5 17 3 19 9s-2.5 11.5-8 11S3.5 14.5 6 8.5Z'],
  eraser: ['m4 15.5 9.5-9.5 6 6-7.5 7.5H8Z', 'm9 10.5 6 6'],
  paint: ['M5 4h12v5H5z', 'M17 6.5h2.5v5H12v3', 'M10.4 14.5h3.2v6h-3.2z'],
  undo: ['M4.5 9.5H14a5 5 0 0 1 0 10H8.5', 'M8.5 5.5l-4 4 4 4'],
  copy: ['M8.5 8.5h11v11h-11z', 'M15.5 8.5v-4h-11v11h4'],
  settings: ['M4 7h9M17 7h3', 'M4 17h3M11 17h9'],
  star: ['m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8Z'],
} as const;

export type IconName = keyof typeof P;

export function Icon({ name, size = 24, color, fill, weight = 1.9 }: { name: IconName; size?: number; color: string; fill?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">
      {P[name].map((d) => (
        <Path key={d} d={d} fill={fill ?? 'none'} />
      ))}
      {name === 'me' && <Circle cx={12} cy={7.8} r={3.9} />}
      {name === 'camera' && <Circle cx={12} cy={13} r={3.3} />}
      {name === 'photos' && <Circle cx={15.8} cy={9} r={1.3} />}
      {name === 'settings' && <Circle cx={15} cy={7} r={2.2} />}
      {name === 'settings' && <Circle cx={9} cy={17} r={2.2} />}
      {name === 'lock' && <Rect x={11.4} y={14} width={1.2} height={3} />}
    </Svg>
  );
}
