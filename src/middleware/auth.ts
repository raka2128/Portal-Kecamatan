import type { Request, Response, NextFunction } from 'express';
import { db } from '../db/index.ts';
import { adminAccounts, adminSessions } from '../db/schema.ts';
import { and, eq, gt } from 'drizzle-orm';
import { hashSessionToken } from '../lib/password.ts';

export interface AppUserRecord {
  id: number;
  uid: string;
  username: string;
  email: string;
  displayName: string;
  role: string;
  section: string;
  isVerified: boolean;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  appUser?: AppUserRecord;
  sessionTokenHash?: string;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses ditolak: silakan masuk sebagai Super Admin atau Sub Admin.' });
    return;
  }

  const plainToken = authHeader.slice('Bearer '.length).trim();
  if (!plainToken) {
    res.status(401).json({ error: 'Akses ditolak: sesi kosong.' });
    return;
  }

  try {
    const tokenHash = hashSessionToken(plainToken);
    const rows = await db
      .select({
        id: adminAccounts.id,
        username: adminAccounts.username,
        email: adminAccounts.email,
        displayName: adminAccounts.displayName,
        role: adminAccounts.role,
        section: adminAccounts.section,
        isVerified: adminAccounts.isVerified,
        isActive: adminAccounts.isActive,
      })
      .from(adminSessions)
      .innerJoin(adminAccounts, eq(adminSessions.accountId, adminAccounts.id))
      .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, new Date())))
      .limit(1);

    const row = rows[0];
    if (!row) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
      return;
    }

    if (!row.isActive || !row.isVerified) {
      res.status(403).json({
        error: 'Akun Anda belum diverifikasi atau sedang dinonaktifkan oleh Super Admin.',
      });
      return;
    }

    req.appUser = {
      id: row.id,
      uid: `admin-${row.id}`,
      username: row.username,
      email: row.email,
      displayName: row.displayName,
      role: row.role,
      section: row.section,
      isVerified: row.isVerified,
      isActive: row.isActive,
    };
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    console.error('Error validating admin session:', error);
    res.status(500).json({ error: 'Gagal memverifikasi sesi. Silakan coba lagi.' });
  }
};

export const requireRole = (allowedRoles: string[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.appUser) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!allowedRoles.includes(req.appUser.role)) {
      res.status(403).json({
        error: `Akses ditolak: tindakan ini khusus ${allowedRoles.includes('super_admin') && allowedRoles.length === 1 ? 'Super Admin' : allowedRoles.join(' atau ')}.`,
      });
      return;
    }
    next();
  };
};
