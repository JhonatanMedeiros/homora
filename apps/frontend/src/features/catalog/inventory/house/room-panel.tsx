/** The rooms of a floor: the selected one, and all of them to choose from. */
import { EmptyNote } from '@/components/empty-note';
import { formatNumber, t } from '@/i18n';
import { Section } from '../section';
import { PickList } from './pick-list';
import { SelectedRoom, type RoomProps } from './selected-room';

export function RoomPanel(props: RoomProps) {
  const { floor, room, onSelect } = props;
  return (
    <Section title={room ? t('house.room.selected', { name: room.name }) : t('house.room.list')}>
      {room ? (
        <SelectedRoom {...props} room={room} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('house.room.none')}</p>
      )}
      {floor.rooms.length === 0 ? (
        <EmptyNote>{t('house.emptyFloor')}</EmptyNote>
      ) : (
        <PickList
          label={t('house.room.list')}
          selected={room?.id}
          onPick={onSelect}
          items={floor.rooms.map((item) => ({
            id: item.id,
            name: item.name,
            note: t('house.room.area', { area: formatNumber(item.width * item.height) }),
          }))}
        />
      )}
    </Section>
  );
}
