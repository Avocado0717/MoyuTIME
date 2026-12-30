import handler from '../../server/functions/daily-leaderboard.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
