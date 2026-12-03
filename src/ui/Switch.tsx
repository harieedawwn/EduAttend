import { sound } from '../sound/sound';

interface Props { checked: boolean; onChange: (v: boolean) => void; label: string }

/** On/off switch used by Settings. role=switch, plays `toggle`. */
export function Switch({ checked, onChange, label }: Props) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => { sound.play('toggle'); onChange(!checked); }} />;
}
