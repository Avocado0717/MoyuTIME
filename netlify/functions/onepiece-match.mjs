import handler from '../../server/functions/onepiece-match.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
