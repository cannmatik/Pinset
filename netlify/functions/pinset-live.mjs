import { protect } from './_lib/access.mjs'
import { heartbeat } from './_lib/stats.mjs'
import { checkSlot } from './_lib/analytics.mjs'
export default protect(['POST'],heartbeat,{probe:checkSlot})
