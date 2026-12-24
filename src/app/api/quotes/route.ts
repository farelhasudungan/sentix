import { NextResponse } from 'next/server';
import { THETANUTS_API_URL } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function fetchUpstreamQuotes() {
  const response = await fetch(THETANUTS_API_URL, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Upstream API failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

export async function GET() {
  try {
    let data;
    try {
      data = await fetchUpstreamQuotes();
    } catch {
      // Single immediate retry for transient upstream worker/network hiccups
      data = await fetchUpstreamQuotes();
    }

    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  } catch (error) {
    console.error('Proxy Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch quotes' },
      {
        status: 502,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
