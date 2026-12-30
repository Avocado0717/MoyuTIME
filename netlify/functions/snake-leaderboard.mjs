import handler from '../../server/functions/snake-leaderboard.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
