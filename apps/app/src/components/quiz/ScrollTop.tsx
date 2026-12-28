'use client';

import { useEffect } from 'react';

/** Starts at the top when it appears: the quiz and its result share one address, so the browser would stay where it was. */
export function ScrollTop() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return null;
}
