import { requireNativeModule } from 'expo';

import type { Studio } from './Studio.types';

export default requireNativeModule<Studio>('WardrobeStudio');
