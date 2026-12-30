import handler from '../../server/functions/game-plays.mjs';
import { netlifyHandler } from '../lib/handler.mjs';

export default netlifyHandler(handler);
