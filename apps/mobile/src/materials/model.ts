import { sanitizeFileName } from './fileLabel';
import cards from './cards.json';

export type CardId = keyof typeof cards;
export type Card = (typeof cards)[CardId];
export const cardIds = Object.keys(cards) as CardId[];
export function hasCard(id: string): id is CardId {
  return Object.prototype.hasOwnProperty.call(cards, id);
}
export function getCard(id: string) {
  return hasCard(id) ? cards[id] : undefined;
}
export function original(id: CardId): string {
  if (!hasCard(id)) throw Error('没有此资料的文件授权');
  // Lazy loading keeps embedded PDF bytes off the startup path.
  return (require('./files.json') as Record<CardId, string>)[id];
}
export interface FileStore {
  exists(id: CardId): boolean;
  save(id: CardId): Promise<void>;
  remove(id: CardId): void;
  preview(id: CardId): Promise<string | null>;
  open(id: CardId): Promise<void>;
  share(id: CardId): Promise<void>;
}
const subjects: Record<CardId, string> = {
  linear: '线性代数',
  os: '操作系统',
  net: '计算机网络',
  physics: '大学物理 A1',
};
export function shareName(id: CardId) {
  if (!hasCard(id)) throw Error('没有此资料的文件授权');
  return sanitizeFileName(subjects[id] + '·原创复习卡', '.pdf');
}
export const fileName = (id: CardId) => 'dut-card-' + id + '.pdf';
export const fileSize = (id: CardId) => Math.floor((original(id).replace(/=+$/, '').length * 3) / 4);
