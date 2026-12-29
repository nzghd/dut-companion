import { Parser } from 'htmlparser2';
import { maxDocument, maxFile, type PageText } from './material';

// Only read specific in-memory Office parts. Do not expand archives to disk,
// dereference links, or render document markup. Share this path across platforms.
type Inflater = {
  onData: (chunk: Uint8Array) => void;
  push: (bytes: Uint8Array, last: boolean) => boolean;
  err: number;
};
const { Inflate } = require('pako') as {
  Inflate: new (opts: { raw: boolean; chunkSize: number }) => Inflater;
};
const crc32 = require('pako/lib/zlib/crc32') as (
  seed: number,
  bytes: Uint8Array,
  length: number,
  start: number,
) => number;
type ZipMember = { start: number; packed: number; plain: number; method: number; crc: number };
function check(value: unknown, reason = 'office'): asserts value {
  if (!value) throw Error(reason);
}
export function decodeText(bytes: Uint8Array) {
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\ufeff/u, '');
  check(!/[\u0000\uFFFD]/u.test(text), 'encoding');
  return text;
}
function archive(bytes: Uint8Array) {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (i: number) => file.getUint16(i, true);
  const u32 = (i: number) => file.getUint32(i, true);
  check(bytes.length >= 22 && bytes.length <= maxFile && u32(0) === 0x04034b50);
  let end = bytes.length - 22;
  const min = Math.max(0, end - 65535);
  for (; end >= min; end--)
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length) break;
  check(end >= min && u32(end + 4) === 0 && u16(end + 8) === u16(end + 10));
  const count = u16(end + 10),
    central = u32(end + 16);
  check(count <= 6000 && central + u32(end + 12) === end);
  const members = new Map<string, ZipMember>();
  let cursor = central,
    budget = 14 * 1024 * 1024;
  for (let index = 0; index < count; index++) {
    check(cursor + 46 <= end && u32(cursor) === 0x02014b50);
    const size = u16(cursor + 28);
    const next = cursor + 46 + size + u16(cursor + 30) + u16(cursor + 32);
    check(next <= end && size <= 1024);
    const name = decodeText(bytes.subarray(cursor + 46, cursor + 46 + size));
    // No path matching by suffix. Ignore images, notes, macros, external targets and comments.
    if (
      /^(?:ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml)|word\/document\.xml)$/.test(
        name,
      )
    ) {
      check(!members.has(name) && !(u16(cursor + 8) & 1));
      const start = u32(cursor + 42),
        method = u16(cursor + 10),
        packed = u32(cursor + 20);
      check(
        start + 30 <= central &&
          u32(start) === 0x04034b50 &&
          u16(start + 8) === method &&
          !(u16(start + 6) & 1),
      );
      const header = start + 30 + u16(start + 26);
      check(header <= central && decodeText(bytes.subarray(start + 30, header)) === name);
      const data = header + u16(start + 28);
      check(data + packed <= central && (method === 0 || method === 8));
      members.set(name, {
        start: data,
        packed,
        method,
        plain: u32(cursor + 24),
        crc: u32(cursor + 16),
      });
    }
    cursor = next;
  }
  check(cursor === end);
  return (name: string) => {
    const item = members.get(name);
    check(item);
    const { start, packed, plain, method, crc } = item;
    check(plain > 0 && plain <= 8 * 1024 * 1024 && (budget -= plain) >= 0, 'dense');
    const input = bytes.subarray(start, start + packed);
    let result = input;
    if (method === 8) {
      const out = new Uint8Array(plain);
      let offset = 0;
      const inflate = new Inflate({ raw: true, chunkSize: 32768 });
      inflate.onData = (chunk) => {
        check(offset + chunk.length <= plain, 'dense');
        out.set(chunk, offset);
        offset += chunk.length;
      };
      check(inflate.push(input, true) && !inflate.err && offset === plain);
      result = out;
    }
    check(result.length === plain && crc32(0, result, plain, 0) >>> 0 === crc);
    const xml = decodeText(result);
    check(!/<!DOCTYPE|<!ENTITY/i.test(xml));
    return xml;
  };
}
type Tags = Record<string, string>;
function parse(
  xml: string,
  open: (name: string, attrs: Tags, parents: string[]) => void,
  close?: (name: string) => void,
  text?: (value: string, parents: string[]) => void,
) {
  const stack: string[] = [];
  let count = 0;
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        check(stack.length < 96 && ++count <= 150000, 'dense');
        open(name, attrs, stack);
        stack.push(name);
      },
      onclosetag(name) {
        check(stack.pop() === name);
        close?.(name);
      },
      ontext(value) {
        text?.(value, stack);
      },
      onerror() {
        throw Error('office');
      },
    },
    { xmlMode: true, decodeEntities: true, recognizeSelfClosing: true },
  );
  parser.end(xml);
  check(!stack.length && count > 0);
}
function body(xml: string, slide: boolean) {
  const values: string[] = [];
  const prefix = slide ? 'a:' : 'w:';
  let hidden = 0,
    skipSlide = false;
  const excluded = new Set([
    'w:del',
    'w:moveFrom',
    'w:instrText',
    'w:delText',
    'w:comment',
    'mc:Fallback',
    'p:timing',
    'p:extLst',
  ]);
  parse(
    xml,
    (name, attrs, parents) => {
      if (slide && name === 'p:sld' && ['0', 'false', 'off'].includes(attrs.show)) skipSlide = true;
      if (excluded.has(name)) hidden++;
      if (hidden || skipSlide || !parents.includes(slide ? 'p:cSld' : 'w:body')) return;
      if (name === prefix + 'br' || name === prefix + 'cr') values.push('\n');
      if (name === prefix + 'tab') values.push('\t');
    },
    (name) => {
      if (excluded.has(name)) hidden--;
      if (!hidden && name === prefix + 'p') values.push('\n');
    },
    (value, parents) => {
      if (
        !skipSlide &&
        !hidden &&
        parents[parents.length - 1] === prefix + 't' &&
        parents.includes(slide ? 'p:cSld' : 'w:body')
      )
        values.push(value);
    },
  );
  return values.join('').trim();
}
export function officePages(format: 'pptx' | 'docx', bytes: Uint8Array): PageText[] {
  const read = archive(bytes);
  if (format === 'docx') return [{ page: 1, text: body(read('word/document.xml'), false) }];
  const sequence: string[] = [];
  const links = new Map<string, string>();
  parse(read('ppt/presentation.xml'), (name, attrs, parents) => {
    if (name === 'p:sldId' && parents[parents.length - 1] === 'p:sldIdLst')
      sequence.push(attrs['r:id']);
  });
  check(sequence.length > 0 && sequence.length <= 500, 'dense');
  parse(read('ppt/_rels/presentation.xml.rels'), (name, attrs) => {
    if (
      name !== 'Relationship' ||
      !attrs.Type?.endsWith('/slide') ||
      (attrs.TargetMode && attrs.TargetMode !== 'Internal')
    )
      return;
    const target = attrs.Target?.replace(/^\/ppt\//u, '');
    check(/^slides\/slide[0-9]+\.xml$/.test(target) && !links.has(attrs.Id));
    links.set(attrs.Id, 'ppt/' + target);
  });
  let used = 0;
  const seen = new Set<string>();
  return sequence.map((id, index) => {
    const file = links.get(id);
    check(file && !seen.has(file));
    seen.add(file);
    const text = body(read(file), true);
    check((used += text.length) <= maxDocument, 'dense');
    return { page: index + 1, text };
  });
}
