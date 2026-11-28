import { draftMode } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

/** Leaves preview mode: the public version of the page shows again. */
export async function GET(req: NextRequest) {
  (await draftMode()).disable();
  const to = req.nextUrl.searchParams.get('to') ?? '/';
  return NextResponse.redirect(new URL(/^\/[a-z/-]*$/.test(to) ? to : '/', req.url));
}
