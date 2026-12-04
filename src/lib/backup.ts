import type { Page, Space, Tag, Template, Settings, Block } from '@/types';

export interface Backup {
  version: 1;
  exportedAt: number;
  spaces: Space[];
  pages: Page[];
  tags: Tag[];
  templates: Template[];
  settings: Settings[];
  blocks?: Block[];
}

type Row = Record<string, unknown>;
const object = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const string = (v: unknown) => typeof v === 'string';
const id = (v: unknown) => typeof v === 'string' && v.length > 0;
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const boolean = (v: unknown) => typeof v === 'boolean';
const fields = (r: Row, names: string[], predicate: (v: unknown) => boolean) => names.every((name) => predicate(r[name]));

function documentJSON(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const node = JSON.parse(value);
    return object(node) && node.type === 'doc' && (node.content === undefined || Array.isArray(node.content));
  } catch { return false; }
}

function validRows(value: unknown, valid: (r: Row) => boolean): boolean {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const row of value) {
    if (!object(row) || !id(row.id) || ids.has(row.id as string) || !valid(row)) return false;
    ids.add(row.id as string);
  }
  return true;
}

/** Validate the full backup before opening an IndexedDB write transaction. */
export function parseBackup(text: string): Backup {
  const data: unknown = JSON.parse(text);
  if (!object(data) || data.version !== 1 || !number(data.exportedAt)) throw new Error('Unsupported ENGRAM backup');
  if (!validRows(data.spaces, r => fields(r, ['name', 'icon', 'color'], string) && fields(r, ['order', 'createdAt', 'updatedAt'], number))) throw new Error('Invalid spaces');
  if (!validRows(data.pages, r => id(r.spaceId) && (r.parentId === null || id(r.parentId)) && string(r.title) && documentJSON(r.content) && fields(r, ['order', 'createdAt', 'updatedAt', 'lastEditedAt'], number) && fields(r, ['isFavorite', 'isTrashed'], boolean) && (r.tagIds === undefined || (Array.isArray(r.tagIds) && r.tagIds.every(id))))) throw new Error('Invalid notes');
  if (!validRows(data.tags, r => fields(r, ['name', 'color'], string) && number(r.createdAt))) throw new Error('Invalid tags');
  if (!validRows(data.templates, r => fields(r, ['name', 'category', 'icon', 'color'], string) && documentJSON(r.content) && boolean(r.isBuiltIn) && number(r.createdAt))) throw new Error('Invalid templates');
  if (!validRows(data.settings, r => id(r.key) && 'value' in r && number(r.updatedAt))) throw new Error('Invalid settings');
  if (data.blocks !== undefined && !validRows(data.blocks, r => id(r.pageId) && string(r.type) && 'content' in r && fields(r, ['order', 'createdAt', 'updatedAt'], number))) throw new Error('Invalid blocks');
  return data as unknown as Backup;
}

export function backupSummary(backup: Backup): string {
  return [backup.pages.length + ' notes', backup.spaces.length + ' spaces', backup.tags.length + ' tags', backup.templates.length + ' templates'].join(' · ');
}
