import type { ButtonHTMLAttributes } from 'react';
import { sound, type SoundName } from '../sound/sound';
import { haptic } from '../platform/haptics';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  /** 'footer' = 52 px tall, 'sheet' = 54 px */
  size?: 'md' | 'footer' | 'sheet';
  /** plays on click (not pointerdown) so scrolling never triggers it */
  sound?: SoundName;
  block?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', sound: snd, block, className = '', onClick, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size}${block ? ' btn-block' : ''} ${className}`}
      onClick={(e) => { if (snd) { sound.play(snd); haptic(snd === 'commit' ? 'success' : snd === 'scanErr' ? 'warning' : snd === 'toggle' || snd === 'undo' ? undefined : 'light'); } onClick?.(e); }}
      {...rest}
    />
  );
}
