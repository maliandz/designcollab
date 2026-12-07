// Pulls plain text out of the documents a studio receives (Word, PowerPoint,
// Excel) so the worker can send it to the model. Runs in the browser: the
// bytes never leave the machine, only the extracted text is posted.
import { unzipSync } from 'fflate';

const MAX_CHARS = 12000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decode(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value =
        code[1] === 'x' || code[1] === 'X'
          ? parseInt(code.slice(2), 16)
          : Number(code.slice(1));
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function xmlText(bytes?: Uint8Array): string {
  if (!bytes) return '';
  return new TextDecoder().decode(bytes);
}

function unzip(file: File): Promise<Record<string, Uint8Array>> {
  return file.arrayBuffer().then((buffer) => unzipSync(new Uint8Array(buffer)));
}

function docxText(zip: Record<string, Uint8Array>): string {
  const xml = xmlText(zip['word/document.xml']);
  const withParagraphs = xml
    .replace(/<w:tab\b[^>]*\/>/g, ' ')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:br\b[^>]*\/>/g, '\n');
  return tidy(decode(withParagraphs.replace(/<[^>]+>/g, ' ')));
}

function pptxText(zip: Record<string, Uint8Array>): string {
  const slides = Object.keys(zip)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort(
      (a, b) =>
        Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')),
    );
  return slides
    .map((name, index) => {
      const xml = xmlText(zip[name]);
      const runs = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((match) =>
        decode(match[1]),
      );
      const body = tidy(runs.join(' ').replace(/[ \t\u00a0]+/g, ' '));
      return body ? `Diapositive ${index + 1} : ${body}` : '';
    })
    .filter(Boolean)
    .join('\n');
}

function xlsxText(zip: Record<string, Uint8Array>): string {
  const sharedXml = xmlText(zip['xl/sharedStrings.xml']);
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((match) =>
    decode(match[1].replace(/<[^>]+>/g, ' ')).replace(/[ \t\u00a0]+/g, ' ').trim(),
  );

  const sheets = Object.keys(zip)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort(
      (a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')),
    );

  return sheets
    .map((name, index) => {
      const xml = xmlText(zip[name]);
      const rows = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)]
        .map((row) => {
          const cells = [...row[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)].map(
            (cell) => {
              const attributes = cell[1];
              const body = cell[2];
              if (/t="s"/.test(attributes)) {
                const value = body.match(/<v>([\s\S]*?)<\/v>/);
                const entry = value ? shared[Number(value[1])] : '';
                return entry ?? '';
              }
              const inline = body.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/);
              if (inline) return decode(inline[1]).trim();
              const value = body.match(/<v>([\s\S]*?)<\/v>/);
              return value ? decode(value[1]).trim() : '';
            },
          );
          return cells.filter((cell) => cell !== '').join(' | ');
        })
        .filter(Boolean);
      return rows.length > 0 ? `Feuille ${index + 1} :\n${rows.join('\n')}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

const PLAIN = new Set(['txt', 'md', 'csv', 'tsv', 'json']);

/** Extracts readable text from one uploaded document, ready to prompt with. */
export async function extractDocumentText(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  let text = '';

  if (PLAIN.has(extension)) {
    text = await file.text();
  } else if (extension === 'docx' || extension === 'pptx' || extension === 'xlsx') {
    const zip = await unzip(file);
    text =
      extension === 'docx'
        ? docxText(zip)
        : extension === 'pptx'
          ? pptxText(zip)
          : xlsxText(zip);
    if (!text) {
      throw new Error(`Aucun texte lisible dans « ${file.name} ».`);
    }
  } else {
    throw new Error(
      `Format non pris en charge : « ${file.name} ». Utilisez Word (.docx), PowerPoint (.pptx), Excel (.xlsx), TXT, MD ou CSV.`,
    );
  }

  const trimmed = text.trim();
  return trimmed.length > MAX_CHARS ? `${trimmed.slice(0, MAX_CHARS)}…` : trimmed;
}
