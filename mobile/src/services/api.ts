import { Platform } from 'react-native';
import {
  ApiErrorResponse,
  ApiSuccessResponse,
  BibleVersion,
  Book,
  ChapterSummary,
  ChapterVersesResponse,
  FlatVerse,
  HealthResponse,
  PaginationMeta,
  SingleReferenceResponse,
  Testament,
  VerseItem,
} from '../types/bible';

export interface ChapterDetailResponse {
  id: number;
  number: number;
  verses_count: number;
  book_id: number;
  book_name: string;
  book_short_name: string;
  book_number: number;
  verses: VerseItem[];
}

function getDefaultApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/+$/, '');
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000/api/v1';
  }
  return 'http://localhost:3000/api/v1';
}

let customBaseUrl: string | null = null;

export function setApiBaseUrl(url: string | null): void {
  customBaseUrl = url && url.trim().length > 0 ? url.trim().replace(/\/+$/, '') : null;
}

export function getApiBaseUrl(): string {
  return customBaseUrl || getDefaultApiUrl();
}

export function getSwaggerDocsUrl(): string {
  return getApiBaseUrl().replace(/\/api\/v1\/?$/, '/docs/');
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(
  endpoint: string,
  params?: Record<string, string | number | undefined>
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const query = new URLSearchParams();

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        query.append(key, String(value));
      }
    }
  }

  const queryString = query.toString();
  const url = `${baseUrl}${endpoint}${queryString ? `?${queryString}` : ''}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const body = (await response.json()) as T | ApiErrorResponse;

    if (!response.ok) {
      const errorMsg =
        typeof body === 'object' && body !== null && 'error' in body
          ? (body as ApiErrorResponse).error
          : `Erro HTTP ${response.status}`;
      throw new ApiError(errorMsg, response.status);
    }

    return body as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Tempo limite excedido ao conectar com a API.', 408);
    }
    throw new ApiError(
      'Não foi possível conectar à API da Bíblia. Verifique se o servidor está rodando em http://localhost:3000 ou ajuste a URL nas configurações.',
      0
    );
  } finally {
    clearTimeout(timeout);
  }
}

export const bibleApi = {
  getHealth: () => request<HealthResponse>('/health'),

  getBibles: async (): Promise<BibleVersion[]> => {
    const res = await request<ApiSuccessResponse<BibleVersion[]>>('/bibles');
    return res.data;
  },

  getBibleById: async (bibleId: string): Promise<BibleVersion> => {
    const res = await request<ApiSuccessResponse<BibleVersion>>(
      `/bibles/${encodeURIComponent(bibleId)}`
    );
    return res.data;
  },

  getBooks: async (options?: {
    bibleId?: string;
    testament?: Testament;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Book[]; meta?: PaginationMeta }> => {
    const res = await request<ApiSuccessResponse<Book[]>>('/books', {
      bibleId: options?.bibleId,
      testament: options?.testament,
      limit: options?.limit ?? 100,
      offset: options?.offset ?? 0,
    });
    return { data: res.data, meta: res.meta };
  },

  getBookById: async (bookId: number): Promise<Book> => {
    const res = await request<ApiSuccessResponse<Book>>(`/books/${bookId}`);
    return res.data;
  },

  getChapters: async (bookId: number, bibleId?: string): Promise<ChapterSummary[]> => {
    const res = await request<ApiSuccessResponse<ChapterSummary[]>>('/chapters', {
      bookId,
      bibleId,
    });
    return res.data;
  },

  getChapterById: async (chapterId: number): Promise<ChapterDetailResponse> => {
    const res = await request<ApiSuccessResponse<ChapterDetailResponse>>(
      `/chapters/${chapterId}`
    );
    return res.data;
  },

  getChapterVerses: async (
    bookId: number,
    chapter: number,
    options?: { bibleId?: string; verse?: number; verseEnd?: number }
  ): Promise<ChapterVersesResponse> => {
    const res = await request<ApiSuccessResponse<ChapterVersesResponse>>('/verses', {
      bookId,
      chapter,
      bibleId: options?.bibleId,
      verse: options?.verse,
      verseEnd: options?.verseEnd,
    });
    return res.data;
  },

  getReferenceVerse: async (
    bookName: string,
    chapter: number,
    verse: number,
    bibleId?: string
  ): Promise<SingleReferenceResponse> => {
    const encodedBook = encodeURIComponent(bookName);
    const res = await request<ApiSuccessResponse<SingleReferenceResponse>>(
      `/reference/${encodedBook}/${chapter}/${verse}`,
      { bibleId }
    );
    return res.data;
  },

  getReferenceRange: async (
    bookName: string,
    chapter: number,
    verseStart: number,
    verseEnd: number,
    bibleId?: string
  ): Promise<ChapterVersesResponse> => {
    const encodedBook = encodeURIComponent(bookName);
    const res = await request<ApiSuccessResponse<ChapterVersesResponse>>(
      `/reference/${encodedBook}/${chapter}/${verseStart}-${verseEnd}`,
      { bibleId }
    );
    return res.data;
  },

  getReferenceChapter: async (
    bookName: string,
    chapter: number,
    bibleId?: string
  ): Promise<ChapterVersesResponse> => {
    const encodedBook = encodeURIComponent(bookName);
    const res = await request<ApiSuccessResponse<ChapterVersesResponse>>(
      `/reference/${encodedBook}/${chapter}`,
      { bibleId }
    );
    return res.data;
  },

  getRandomVerse: async (options?: {
    bibleId?: string;
    testament?: Testament;
  }): Promise<FlatVerse> => {
    const res = await request<ApiSuccessResponse<FlatVerse>>('/random-verse', {
      bibleId: options?.bibleId,
      testament: options?.testament,
    });
    return res.data;
  },

  getVerseOfTheDay: async (bibleId?: string): Promise<FlatVerse> => {
    const res = await request<ApiSuccessResponse<FlatVerse>>('/verse-of-the-day', {
      bibleId,
    });
    return res.data;
  },

  searchVerses: async (
    q: string,
    options?: {
      bibleId?: string;
      bookId?: number;
      testament?: Testament;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ data: FlatVerse[]; meta: PaginationMeta }> => {
    const res = await request<ApiSuccessResponse<FlatVerse[]>>('/search', {
      q,
      bibleId: options?.bibleId,
      bookId: options?.bookId,
      testament: options?.testament,
      limit: options?.limit ?? 20,
      offset: options?.offset ?? 0,
    });
    return {
      data: res.data,
      meta: res.meta ?? {
        page: 1,
        limit: options?.limit ?? 20,
        total: res.data.length,
        totalPages: 1,
        query: q,
      },
    };
  },
};
