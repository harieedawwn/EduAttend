import {
  createActivation, createClass, createInvite, deleteClass, listMembers, me, recover, resetDevice, revokeMember,
} from './classes';
import { VERSION } from './http';
import { join } from './join';
import { answerKeys, encryptRows, startEncrypt, updateMe } from './keys';
import { syncRoute } from './sync';
import type { Ctx } from './types';

export interface Route {
  method: string; path: string; re: RegExp; keys: string[]; limited: boolean;
  handler: (c: Ctx) => Promise<unknown> | unknown;
}

function route(method: string, path: string, handler: Route['handler'], limited = false): Route {
  const keys: string[] = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  return { method, path, re, keys, limited, handler };
}

const P = '/api';
export const classesRoutes: Route[] = [
  route('GET', `${P}/health`, () => ({ ok: true, version: VERSION })),
  route('POST', `${P}/classes`, createClass, true),
  route('POST', `${P}/recover`, recover, true),
  route('POST', `${P}/join`, join, true),
  route('POST', `${P}/classes/:id/sync`, syncRoute),
  route('POST', `${P}/classes/:id/invites`, createInvite),
  route('POST', `${P}/classes/:id/activation`, createActivation),
  route('GET', `${P}/classes/:id/members`, listMembers),
  route('POST', `${P}/classes/:id/members/:mid/revoke`, revokeMember),
  route('POST', `${P}/classes/:id/students/:sid/reset-device`, resetDevice),
  route('GET', `${P}/me`, me),
  route('POST', `${P}/classes/:id/me`, updateMe),
  route('POST', `${P}/classes/:id/keys`, answerKeys),
  route('POST', `${P}/classes/:id/encrypt/start`, startEncrypt),
  route('POST', `${P}/classes/:id/encrypt`, encryptRows),
  route('DELETE', `${P}/classes/:id`, deleteClass),
];
