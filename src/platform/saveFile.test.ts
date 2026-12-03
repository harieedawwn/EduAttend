import { pickSaveTarget, saveFile } from './saveFile';

const base = { electron: false, native: false, ua: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120' };

describe('pickSaveTarget', () => {
  it('electron beats everything', () => expect(pickSaveTarget({ ...base, electron: true, native: true })).toBe('electron'));
  it('native Android → share sheet', () => expect(pickSaveTarget({ ...base, native: true })).toBe('android'));
  it('Zalo / Facebook in-app browsers → open in browser', () => {
    expect(pickSaveTarget({ ...base, ua: 'Mozilla/5.0 (Linux; Android 13) Zalo/1.2' })).toBe('inapp');
    expect(pickSaveTarget({ ...base, ua: 'Mozilla/5.0 [FBAN/FB4A;FBAV/400.0]' })).toBe('inapp');
    expect(pickSaveTarget({ ...base, ua: 'Mozilla/5.0 [FBAV/400.0]' })).toBe('inapp');
  });
  it('plain browser → download link', () => expect(pickSaveTarget(base)).toBe('web'));
});

describe('saveFile on the web', () => {
  it('clicks a download link with the file name', async () => {
    const clicks: string[] = [];
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) { clicks.push(this.download); };
    expect(await saveFile('Sổ điểm danh T10.xlsx', new Blob(['x']), 'application/octet-stream')).toBe('saved');
    expect(clicks).toEqual(['Sổ điểm danh T10.xlsx']);
  });
});
