/** Protestant canon used by the reading plans and daily emails. */

export const SITE = "https://thewaybible.app";

export const CANON = [
  { name: "Genesis", chapters: 50, testament: "OT", slug: "genesis" },
  { name: "Exodus", chapters: 40, testament: "OT", slug: "exodus" },
  { name: "Leviticus", chapters: 27, testament: "OT", slug: "leviticus" },
  { name: "Numbers", chapters: 36, testament: "OT", slug: "numbers" },
  { name: "Deuteronomy", chapters: 34, testament: "OT", slug: "deuteronomy" },
  { name: "Joshua", chapters: 24, testament: "OT", slug: "joshua" },
  { name: "Judges", chapters: 21, testament: "OT", slug: "judges" },
  { name: "Ruth", chapters: 4, testament: "OT", slug: "ruth" },
  { name: "1 Samuel", chapters: 31, testament: "OT", slug: "1-samuel" },
  { name: "2 Samuel", chapters: 24, testament: "OT", slug: "2-samuel" },
  { name: "1 Kings", chapters: 22, testament: "OT", slug: "1-kings" },
  { name: "2 Kings", chapters: 25, testament: "OT", slug: "2-kings" },
  { name: "1 Chronicles", chapters: 29, testament: "OT", slug: "1-chronicles" },
  { name: "2 Chronicles", chapters: 36, testament: "OT", slug: "2-chronicles" },
  { name: "Ezra", chapters: 10, testament: "OT", slug: "ezra" },
  { name: "Nehemiah", chapters: 13, testament: "OT", slug: "nehemiah" },
  { name: "Esther", chapters: 10, testament: "OT", slug: "esther" },
  { name: "Job", chapters: 42, testament: "OT", slug: "job" },
  { name: "Psalms", chapters: 150, testament: "OT", slug: "psalms" },
  { name: "Proverbs", chapters: 31, testament: "OT", slug: "proverbs" },
  { name: "Ecclesiastes", chapters: 12, testament: "OT", slug: "ecclesiastes" },
  { name: "Song of Solomon", chapters: 8, testament: "OT", slug: "song-of-solomon" },
  { name: "Isaiah", chapters: 66, testament: "OT", slug: "isaiah" },
  { name: "Jeremiah", chapters: 52, testament: "OT", slug: "jeremiah" },
  { name: "Lamentations", chapters: 5, testament: "OT", slug: "lamentations" },
  { name: "Ezekiel", chapters: 48, testament: "OT", slug: "ezekiel" },
  { name: "Daniel", chapters: 12, testament: "OT", slug: "daniel" },
  { name: "Hosea", chapters: 14, testament: "OT", slug: "hosea" },
  { name: "Joel", chapters: 3, testament: "OT", slug: "joel" },
  { name: "Amos", chapters: 9, testament: "OT", slug: "amos" },
  { name: "Obadiah", chapters: 1, testament: "OT", slug: "obadiah" },
  { name: "Jonah", chapters: 4, testament: "OT", slug: "jonah" },
  { name: "Micah", chapters: 7, testament: "OT", slug: "micah" },
  { name: "Nahum", chapters: 3, testament: "OT", slug: "nahum" },
  { name: "Habakkuk", chapters: 3, testament: "OT", slug: "habakkuk" },
  { name: "Zephaniah", chapters: 3, testament: "OT", slug: "zephaniah" },
  { name: "Haggai", chapters: 2, testament: "OT", slug: "haggai" },
  { name: "Zechariah", chapters: 14, testament: "OT", slug: "zechariah" },
  { name: "Malachi", chapters: 4, testament: "OT", slug: "malachi" },
  { name: "Matthew", chapters: 28, testament: "NT", slug: "matthew" },
  { name: "Mark", chapters: 16, testament: "NT", slug: "mark" },
  { name: "Luke", chapters: 24, testament: "NT", slug: "luke" },
  { name: "John", chapters: 21, testament: "NT", slug: "john" },
  { name: "Acts", chapters: 28, testament: "NT", slug: "acts" },
  { name: "Romans", chapters: 16, testament: "NT", slug: "romans" },
  { name: "1 Corinthians", chapters: 16, testament: "NT", slug: "1-corinthians" },
  { name: "2 Corinthians", chapters: 13, testament: "NT", slug: "2-corinthians" },
  { name: "Galatians", chapters: 6, testament: "NT", slug: "galatians" },
  { name: "Ephesians", chapters: 6, testament: "NT", slug: "ephesians" },
  { name: "Philippians", chapters: 4, testament: "NT", slug: "philippians" },
  { name: "Colossians", chapters: 4, testament: "NT", slug: "colossians" },
  { name: "1 Thessalonians", chapters: 5, testament: "NT", slug: "1-thessalonians" },
  { name: "2 Thessalonians", chapters: 3, testament: "NT", slug: "2-thessalonians" },
  { name: "1 Timothy", chapters: 6, testament: "NT", slug: "1-timothy" },
  { name: "2 Timothy", chapters: 4, testament: "NT", slug: "2-timothy" },
  { name: "Titus", chapters: 3, testament: "NT", slug: "titus" },
  { name: "Philemon", chapters: 1, testament: "NT", slug: "philemon" },
  { name: "Hebrews", chapters: 13, testament: "NT", slug: "hebrews" },
  { name: "James", chapters: 5, testament: "NT", slug: "james" },
  { name: "1 Peter", chapters: 5, testament: "NT", slug: "1-peter" },
  { name: "2 Peter", chapters: 3, testament: "NT", slug: "2-peter" },
  { name: "1 John", chapters: 5, testament: "NT", slug: "1-john" },
  { name: "2 John", chapters: 1, testament: "NT", slug: "2-john" },
  { name: "3 John", chapters: 1, testament: "NT", slug: "3-john" },
  { name: "Jude", chapters: 1, testament: "NT", slug: "jude" },
  { name: "Revelation", chapters: 22, testament: "NT", slug: "revelation" },
];

export const TOTAL_CHAPTERS = CANON.reduce((n, b) => n + b.chapters, 0);

const BY_NAME = new Map(CANON.map((b) => [b.name.toLowerCase(), b]));

export function getCanonBook(name) {
  return BY_NAME.get(String(name || "").toLowerCase()) || null;
}

export function bookSlug(name) {
  return getCanonBook(name)?.slug || String(name || "").trim().toLowerCase().replace(/\s+/g, "-");
}

export function chapterUrl(book, chapter) {
  return `${SITE}/bible/${bookSlug(book)}/${chapter}`;
}

export function readerPath(book, chapter) {
  return `/read/${encodeURIComponent(book)}/${chapter}`;
}

export function flattenBooks(books) {
  const out = [];
  for (const b of books) {
    for (let c = 1; c <= b.chapters; c++) out.push({ book: b.name, chapter: c });
  }
  return out;
}

/** Spread `total` items across `days` buckets as evenly as possible. */
export function spreadCounts(total, days) {
  const counts = [];
  let assigned = 0;
  for (let d = 0; d < days; d++) {
    const next = Math.round(((d + 1) * total) / days);
    counts.push(next - assigned);
    assigned = next;
  }
  return counts;
}

export function readingLabel(refs) {
  if (!refs?.length) return "";
  const parts = [];
  let i = 0;
  while (i < refs.length) {
    const book = refs[i].book;
    const start = refs[i].chapter;
    let end = start;
    let j = i + 1;
    while (j < refs.length && refs[j].book === book && refs[j].chapter === end + 1) {
      end = refs[j].chapter;
      j++;
    }
    parts.push(start === end ? `${book} ${start}` : `${book} ${start}–${end}`);
    i = j;
  }
  return parts.join("; ");
}
