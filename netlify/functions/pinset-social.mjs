import { protect } from './_lib/access.mjs'
import { social } from './_lib/social.mjs'

export default protect(['GET', 'POST'], social, { limit: 512000 })
