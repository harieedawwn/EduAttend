import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi as vitest } from 'vitest';
import { vi } from '../../constants/vi';
import Camera from './Camera';

vitest.mock('./detector', () => ({ createDetector: () => new Promise(() => undefined) }));

const props = { classId: 'C1', students: new Map(), marks: new Map(), onOk: () => undefined };

beforeEach(() => { vitest.useFakeTimers(); });
afterEach(() => { cleanup(); vitest.useRealTimers(); });

describe('camera never hangs on "Đang mở camera…" (bugs-1.0 #7)', () => {
  it('shows an error with Thử lại after 8 s when the camera never answers, and retrying starts again', async () => {
    const getUserMedia = vitest.fn(() => new Promise<MediaStream>(() => undefined));
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    render(<Camera {...props} />);
    expect(screen.getByText(vi.scan.loading)).toBeTruthy();
    await act(async () => { vitest.advanceTimersByTime(8100); });
    expect(screen.getByRole('alert').textContent).toContain(vi.scan.cameraFailed);
    fireEvent.click(screen.getByRole('button', { name: vi.common.retry }));
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(screen.getByText(vi.scan.loading)).toBeTruthy();
  });
  it('a refused camera shows the permission message with Thử lại', async () => {
    const err = Object.assign(new Error('x'), { name: 'NotAllowedError' });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => Promise.reject(err) }, configurable: true });
    render(<Camera {...props} />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole('alert').textContent).toContain(vi.scan.noCamera);
    expect(screen.getByRole('button', { name: vi.common.retry })).toBeTruthy();
  });
});
