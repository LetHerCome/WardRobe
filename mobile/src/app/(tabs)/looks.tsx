import { router } from 'expo-router';

import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { LookTile } from '@/looks/LookTile';
import { Button, RoundButton } from '@/ui/Button';
import { Grid } from '@/ui/Grid';
import { Page } from '@/ui/Page';
import { Empty } from '@/ui/Screen';

const open = (id: string) => router.push({ pathname: '/look/[id]', params: { id } });

export default function Looks() {
  const { t } = useWords();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  return (
    <Page tucks title={t('looks')} note={looks.length ? t('looksNote') : undefined} right={looks.length > 0 && <RoundButton icon="video" label={t('makeVideo')} onPress={() => router.push('/video')} />} style={{ maxWidth: '100%' }}>
      {looks.length === 0 && (
        <Empty icon="looks" title={t('emptyLooksTitle')} text={t('emptyLooks')}>
          <Button kind="accent" icon="hanger" label={t('goRoom')} onPress={() => router.navigate('/')} />
        </Empty>
      )}
      <Grid items={looks} row={18} tile={(look, size, i) => <LookTile opens testID={`look-${i}`} look={look} wardrobe={garments} width={size} onPress={open} />} />
    </Page>
  );
}
