import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@homora/ui/sheet';
import { Button } from '@homora/ui/button';
import { Plus } from 'lucide-react';
import { t } from '@/i18n/index';
import { CapacityCreateForm } from './capacity-create';
import type { SourceOption } from './capacity-import';

export function AddMetric({ options }: { options: SourceOption[] }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button">
          <Plus data-icon="inline-start" />
          {t('capacitySettings.add')}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t('capacitySettings.add')}</SheetTitle>
          <SheetDescription>{t('capacitySettings.hint')}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          <CapacityCreateForm
            options={options}
            onCreated={(id, ruleFailed) => {
              setOpen(false);
              void navigate(`/manage/capacity/${id}`, { state: { ruleFailed } });
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
