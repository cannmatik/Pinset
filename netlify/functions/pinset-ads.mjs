import { protect } from './_lib/access.mjs'
import { adsHandler } from './_lib/ads.mjs'

export default protect(['GET', 'POST'], adsHandler, { limit: 65536 })
