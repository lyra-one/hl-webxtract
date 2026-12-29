export interface ExtractOptions {
  /** Optional source URL used as fallback for date extraction */
  url?: string;
}

export interface ExtractedArticle {
  isArticle: boolean;
  title: string | null;
  authors: string[];
  publishedAt: string | null;
  bodyText: string;
  markdown: string;
}

/**
 * Extract clean article body, Markdown, and metadata from raw HTML with zero dependencies and zero ML weights.
 */
export function extract(rawHtml: string, opts?: ExtractOptions): ExtractedArticle;
