import handler from '../../server/functions/paper-leaderboard.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
