import { protect } from './_lib/access.mjs'
import { financeHandler } from './_lib/finance.mjs'

export default protect(['GET', 'POST'], financeHandler, { limit: 65536 })
