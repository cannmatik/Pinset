import { protect } from './_lib/access.mjs'
import { handleMailAdmin } from './_lib/mail.mjs'

export default protect(['GET', 'POST'], handleMailAdmin, { limit: 256000 })
