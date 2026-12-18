import { protect } from './_lib/access.mjs'
import { panel } from './_lib/stats.mjs'
export default protect(['GET','POST','DELETE'],panel)
