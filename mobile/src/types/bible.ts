export type Testament = 'Antigo Testamento' | 'Novo Testamento';

export interface BibleVersion {
  id: string;
  name: string;
  description: string | null;
  language: string;
  testaments: string | null;
  copyright: string | null;
}

export interface Book {
  id: number;
  number: number;
  testament: Testament;
  name: string;
  short_name: string;
  chapters_count: number;
  bible_name?: string;
}

export interface ChapterSummary {
  id: number;
  number: number;
  verses_count: number;
  book_name: string;
  book_short_name: string;
}

export interface VerseItem {
  number: number;
  text: string;
}

export interface ChapterVersesResponse {
  book: Book;
  chapter: number;
  verses: VerseItem[];
}

export interface SingleReferenceResponse {
  book: Omit<Book, 'chapters_count'>;
  chapter: number;
  verse: VerseItem;
}

export interface FlatVerse {
  id?: number;
  verse_number: number;
  text: string;
  chapter_number: number;
  book_id: number;
  book_number: number;
  book_name: string;
  book_short_name: string;
  testament: Testament;
  rank?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  query?: string;
}

export interface ApiSuccessResponse<T> {
  status: 'success';
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  status: 'error';
  error: string;
}

export interface HealthResponse {
  status: 'ok';
  timestamp: string;
  uptime: number;
  version: string;
  database: {
    connected: boolean;
    versesCount: number;
  };
}

export type HighlightColor = 'amber' | 'emerald' | 'sky' | 'rose' | 'violet';

export interface SavedVerse {
  /** Unique key formatted as `${bookId}:${chapter}:${verse}` */
  key: string;
  bookId: number;
  bookName: string;
  bookShortName: string;
  chapter: number;
  verse: number;
  text: string;
  savedAt: string;
}

export interface HighlightedVerse extends SavedVerse {
  color: HighlightColor;
}

export interface ReadingProgress {
  bookId: number;
  bookName: string;
  bookShortName: string;
  chapter: number;
  updatedAt: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';
