import { protect } from './_lib/access.mjs'
import { hubHandler } from './_lib/hub.mjs'

export default protect(['GET'], hubHandler)
