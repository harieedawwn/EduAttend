export interface Env { DB: D1Database }

export interface Ctx {
  req: Request;
  env: Env;
  params: Record<string, string>;
  ip: string;
  now: number;
}

export type Role = 'owner' | 'class' | 'group' | 'student';

/** The authenticated caller. Never contains the token hash. */
export interface Me {
  id: string;
  classId: string;
  name: string;
  role: Role;
  group: number | null;
  studentId: string | null;
  /** v4: the class is end-to-end encrypted (spec v2 §3) */
  enc: boolean;
  migrating: boolean;
}
