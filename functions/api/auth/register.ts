import { handleAuthRoutes } from '../../_lib/routes/auth';
import { errorResponse } from '../../_lib/http';
import type { PagesContext } from '../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const res = await handleAuthRoutes(context.request, context.env, ['auth', 'register']);
  return res || errorResponse('Not found', 404);
};
