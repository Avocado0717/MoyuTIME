import handler from '../../server/functions/bubble-leaderboard.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
