// On close in scan mode: "Còn N bạn chưa quét" → mark them all, or look at each one.
import { Button, Sheet } from '../../ui';
import { vi } from '../../constants/vi';

interface Props { count: number; onAbsent: () => void; onPresent: () => void; onReview: () => void }

export function UnscannedSheet({ count, onAbsent, onPresent, onReview }: Props) {
  return (
    <Sheet open={count > 0} onClose={onReview} title={vi.scan.leftTitle(count)}>
      <Button variant="primary" size="sheet" block sound="commit" onClick={onAbsent}>{vi.scan.markAbsent}</Button>
      <Button size="sheet" block sound="select" onClick={onPresent}>{vi.scan.markPresent}</Button>
      <Button size="sheet" block onClick={onReview}>{vi.scan.viewEach}</Button>
    </Sheet>
  );
}
