import { Body, Button, Label, Notice, Panel } from '@/features/applications/ui';

import { profileError } from './errors';
import type { useCvActions } from './view-models';

export function CvUpload({ vm, disabled }: { vm: ReturnType<typeof useCvActions>; disabled?: boolean }) {
  const { attempt, me } = vm;
  const current = me.result.status === 'ready' && me.result.data.cv;
  const busy = disabled || vm.pending || me.refreshing || !!me.refreshError;
  return <>
    {attempt && <Panel>
      <Label>Tệp đã chọn</Label>
      <Body>{attempt.file.name}{attempt.file.size === undefined ? '' : ` · ${Math.ceil(attempt.file.size / 1000)} KB`}</Body>
      {current && <Body>Thay CV sẽ thu hồi quyền chia sẻ gắn với bản hiện tại.</Body>}
      {vm.failure && <Notice error>{profileError(vm.failure.cause)}</Notice>}
      <Button label={vm.uploading ? 'Đang tải lên…' : vm.failure ? 'Thử tải lại' : 'Tải CV lên'}
        disabled={busy} onPress={() => void vm.upload()} />
      <Button label="Bỏ tệp đã chọn" disabled={vm.pending} tone="plain" onPress={vm.clear} />
    </Panel>}
    {vm.me.result.status === 'ready' && !attempt && <>
      <Body>Chọn tệp PDF tối đa 5 MB.</Body>
      <Button label={current ? 'Chọn PDF thay thế' : 'Chọn PDF'} disabled={busy} onPress={() => void vm.choose()} />
    </>}
    {vm.issue && <Notice error>{vm.issue}</Notice>}
    {!attempt && vm.failure && <Notice error>{profileError(vm.failure.cause)}</Notice>}
  </>;
}
