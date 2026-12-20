import { protect } from './_lib/access.mjs'
import { commentsHandler } from './_lib/comments.mjs'

export default protect(['GET', 'POST'], commentsHandler, { limit: 65536 })
