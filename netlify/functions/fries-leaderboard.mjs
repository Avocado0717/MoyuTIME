import handler from '../../server/functions/fries-leaderboard.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
