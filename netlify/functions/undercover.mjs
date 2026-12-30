import handler from '../../server/functions/undercover.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
