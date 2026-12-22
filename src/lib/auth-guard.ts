import { NextRequest } from "next/server";
import { getFreshSession } from "@/lib/auth-server";

export interface AuthenticatedRequest extends NextRequest {
  userId?: number;
  isAdmin?: boolean;
  username?: string;
}

export async function requireAuth(
  request: NextRequest,
  requireAdmin: boolean = false,
): Promise<AuthenticatedRequest | null> {
  const session = await getFreshSession();

  if (!session) {
    return null;
  }

  if (requireAdmin && !session.isAdmin) {
    return null;
  }

  (request as AuthenticatedRequest).userId = session.userId;
  (request as AuthenticatedRequest).isAdmin = session.isAdmin;
  (request as AuthenticatedRequest).username = session.username;

  return request as AuthenticatedRequest;
}
