import { jsonResponse } from '../../_lib/http';
import type { PagesContext } from '../../_lib/types';

export const onRequestGet = async (_context: PagesContext): Promise<Response> => {
  return jsonResponse({ success: true, usage: [] });
};
