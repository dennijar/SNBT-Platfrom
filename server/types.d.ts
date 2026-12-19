import type { User } from '../shared/types';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        user: User;
        accessToken: string;
      };
    }
  }
}

export {};
