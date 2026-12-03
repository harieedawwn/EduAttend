// Which cards each role sees (tutorial.md "Cards").
import type { ComponentType } from 'react';
import { vi } from '../../constants/vi';
import type { Role } from '../../types/attendance';
import type { DemoCtx } from './demos/kit';
import { MarkDemo } from './demos/MarkDemo';
import { UndoDemo } from './demos/UndoDemo';
import { CloseDemo } from './demos/CloseDemo';
import { GroupDoneDemo } from './demos/GroupDoneDemo';
import { ShareDemo } from './demos/ShareDemo';
import { OfflineDemo } from './demos/OfflineDemo';
import { CardDemo } from './demos/CardDemo';

export interface GuideCard { key: string; title: string; text: string; Demo: ComponentType<{ ctx: DemoCtx }>; finger: boolean }

const G = vi.guide;
const mark: GuideCard = { key: 'mark', ...G.mark, Demo: MarkDemo, finger: true };
const undo: GuideCard = { key: 'undo', ...G.undo, Demo: UndoDemo, finger: true };
const close: GuideCard = { key: 'close', ...G.close, Demo: CloseDemo, finger: true };
const groupDone: GuideCard = { key: 'groupDone', ...G.groupDone, Demo: GroupDoneDemo, finger: true };
const share: GuideCard = { key: 'share', ...G.share, Demo: ShareDemo, finger: true };
const offline: GuideCard = { key: 'offline', ...G.offline, Demo: OfflineDemo, finger: true };
const card: GuideCard = { key: 'card', ...G.card, Demo: CardDemo, finger: false };

export function cardsFor(role: Role): GuideCard[] {
  switch (role) {
    case 'owner': return [mark, undo, close, share, offline];
    case 'class': return [mark, undo, close];
    case 'group': return [mark, undo, groupDone];
    case 'student': return [card];
  }
}
