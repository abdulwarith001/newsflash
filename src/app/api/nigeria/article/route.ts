import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrFetchCached } from '@/lib/cache/memoryCache';
import { isValidHttpUrl, sanitizeText } from '@/lib/validation/schemas';

const ALLOWED_PUBLISHER_HOSTS = new Set([
  'premiumtimesng.com',
  'www.premiumtimesng.com',
  'thecable.ng',
  'www.thecable.ng',
  'channelstv.com',
  'www.channelstv.com',
  'punchng.com',
  'www.punchng.com',
  'vanguardngr.com',
  'www.vanguardngr.com',
  'dailytrust.com',
  'www.dailytrust.com',
  'guardian.ng',
  'www.guardian.ng',
  'arise.tv',
  'www.arise.tv',
]);

interface ExtractedArticle {
  status: 'ok' | 'unavailable';
  paragraphs: string[];
  imageUrl?: string;
  byline?: string;
}

function extractReadableArticle(html: string): ExtractedArticle {
  // Detect Cloudflare challenge / bot wall pages early
  if (
    /<title>\s*Just a moment/i.test(html) ||
    /cf-browser-verification|challenges\.cloudflare\.com/i.test(html)
  ) {
    return { status: 'unavailable', paragraphs: [] };
  }

  // Extract optional OpenGraph lead image
  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const imageUrl =
    ogImgMatch?.[1] && isValidHttpUrl(ogImgMatch[1]) && ogImgMatch[1].startsWith('https://')
      ? ogImgMatch[1]
      : undefined;

  // Narrow down to <article> or <main> if present to avoid sidebar/footer noise
  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let scope = articleMatch?.[1] || mainMatch?.[1] || html;

  // Strip non-content blocks and common WordPress ad/promo containers
  scope = scope
    .replace(/<(script|style|noscript|svg|iframe|nav|aside|footer|form|button)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<div[^>]+(?:class|id)=["'][^"']*(?:ad-|ads|advert|sponsored|promo|newsletter|whatsapp|related|share|social|jp-relatedposts|code-block)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

  const AD_OR_PROMO_REGEX =
    /(?:click here to start|click for details|earn as much as|monthly salary is no longer enough|premium domains|profitable forex|binary trading|binary options|weekly returns of|manage your forex|cryptocurrency and binary|whatsapp:\s*\+?\d|follow .* on whatsapp|stay informed and ahead of the curve|stay in the know|download now and never miss|punch news app|whatsapp channel|telegram channel|newsletter|advertise with us|kindly share this story|join our whatsapp|get instant alerts.*app|don't miss a headline|text ad|sponsored content|make money online|earn millions monthly|dm on whatsapp)/i;

  // Extract <p> blocks cleanly
  const paragraphs: string[] = [];
  const seen = new Set<string>();
  const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;

  while ((match = pRegex.exec(scope)) !== null) {
    const text = sanitizeText(match[1], 1400);
    if (text.length < 40) continue;
    // Filter out common Nigerian newsroom boilerplate, classifieds, and app/WhatsApp promos
    if (
      /^(read also|also read|related news|share this|follow us|subscribe|join our|click here|download our|copyright|all rights reserved|the post .* appeared first on|news flash:\s*nigerians can now earn|sponsored:)/i.test(
        text
      )
    ) {
      continue;
    }
    if (AD_OR_PROMO_REGEX.test(text)) {
      continue;
    }
    const key = text.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    paragraphs.push(text);
    if (paragraphs.length >= 28) break;
  }

  if (paragraphs.length < 2) {
    return { status: 'unavailable', paragraphs: [], imageUrl };
  }

  return {
    status: 'ok',
    paragraphs,
    imageUrl,
  };
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rate = checkRateLimit(`article:${ip}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ status: 'unavailable', paragraphs: [] }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url')?.trim() || '';

  if (!isValidHttpUrl(targetUrl)) {
    return NextResponse.json({ status: 'unavailable', paragraphs: [] }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return NextResponse.json({ status: 'unavailable', paragraphs: [] }, { status: 400 });
  }

  if (!ALLOWED_PUBLISHER_HOSTS.has(parsed.hostname.toLowerCase())) {
    return NextResponse.json(
      { status: 'unavailable', paragraphs: [], error: 'Host not in curated newsroom allowlist.' },
      { status: 403 }
    );
  }

  const cacheKey = `reader:v2:${targetUrl}`;
  const { data } = await getOrFetchCached<ExtractedArticle>(
    cacheKey,
    15 * 60 * 1000,
    30 * 60 * 1000,
    async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(targetUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-NG,en;q=0.9',
          },
        });
        if (!res.ok) return { status: 'unavailable', paragraphs: [] };
        const html = await res.text();
        return extractReadableArticle(html);
      } catch {
        return { status: 'unavailable', paragraphs: [] };
      } finally {
        clearTimeout(timer);
      }
    }
  );

  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800',
    },
  });
}
