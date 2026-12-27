'use client';

import type { ReactNode } from 'react';
import { signOut } from '@/app/actions/auth';
import { clearDownloads } from '@/lib/downloads';

/** Sign out: also removes the trainings downloaded to this device (lib/downloads). */
export const SignOutForm = ({ className, children }: { className?: string; children: ReactNode }) => <form action={signOut} onSubmit={clearDownloads} className={className}>{children}</form>;
